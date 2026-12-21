import { BrowserContext, Page } from '@playwright/test';
import type { ExploreConfig } from '../explore.config';
import { BlockedRequest, Guard } from './guard';

/**
 * 巡回。画面ごとのコードは書かず、開く → 押せるものを探す → 押す → 辿り着いた画面を記録する、を繰り返す。
 * （exploratory/docs/guideline.md 1・2・5 章）
 */

export type Severity = 'high' | 'medium' | 'low';

export interface Finding {
  severity: Severity;
  kind: string;
  template: string;
  url: string;
  message: string;
  /** 安全装置が止めたせいで出たもの。本物の不具合と分けて表示する */
  guardCaused: boolean;
}

export interface ScreenRecord {
  template: string;
  url: string;
  visited: boolean;
  foundFrom: string[];
  finalUrl?: string;
  title?: string;
  status?: number;
  loadMs?: number;
}

export interface Edge {
  from: string;
  to: string;
  via: 'link' | 'button' | 'redirect';
  label: string;
}

export interface ButtonRecord {
  template: string;
  label: string;
  result:
    'navigated' | 'no-navigation' | 'dialog' | 'skipped-danger' | 'skipped-submit' | 'skipped-unlabeled' | 'error';
}

export interface CrawlResult {
  role: string;
  baseURL: string;
  startedAt: string;
  durationMs: number;
  /** 持ち時間・画面数の上限で打ち切ったか。打ち切ったロールは「導線が無い」と言い切れない */
  truncated: boolean;
  screens: ScreenRecord[];
  edges: Edge[];
  buttons: ButtonRecord[];
  externalLinks: string[];
  findings: Finding[];
  blocked: BlockedRequest[];
  dialogs: string[];
}

export interface CrawlOptions {
  baseURL: string;
  role: string;
  startPaths: string[];
  config: ExploreConfig;
}

/** 遮断から例外が出るまでの猶予。fetch は遮断した直後に失敗するので短くてよい */
const GUARD_WINDOW_MS = 300;

const CLICKABLE = 'button, [role="button"], [role="tab"], [role="menuitem"], summary';

/** ID らしいパスの区切りを :id に置き換え、同じ種類の画面（テンプレート）にまとめる */
export function templateOf(rawUrl: string | URL): string {
  const url = typeof rawUrl === 'string' ? new URL(rawUrl) : rawUrl;
  const isId = (s: string) =>
    /^\d+$/.test(s) ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s) ||
    (/^[A-Za-z0-9_-]{20,}$/.test(s) && /\d/.test(s));
  const path = url.pathname
    .split('/')
    .map((s) => (isId(s) ? ':id' : s))
    .join('/');
  return path === '' ? '/' : path;
}

/**
 * エラー文言・読み込み中の判定に使う部分だけを読む。
 * headings: タイトル・h1〜h3・[role=alert]（article / li の中は投稿などの中身なので除く）
 * status: [role=status] など。busy: aria-busy や progressbar が出ている
 */
async function readSignals(page: Page): Promise<{ headings: string; status: string; busy: boolean }> {
  return page
    .evaluate(() => {
      const visible = (e: Element) => e.tagName === 'TITLE' || (e as HTMLElement).getClientRects().length > 0;
      const pick = (sel: string) =>
        [...document.querySelectorAll(sel)]
          .filter((e) => visible(e) && !e.closest('article, li'))
          .map((e) => (e.textContent ?? '').trim())
          .join('\n');
      return {
        headings: pick('title, h1, h2, h3, [role="alert"]'),
        status: pick('[role="status"], [role="progressbar"], [aria-busy="true"]'),
        busy: [...document.querySelectorAll('[aria-busy="true"], [role="progressbar"]')].some(visible),
      };
    })
    .catch(() => ({ headings: '', status: '', busy: false }));
}

export async function crawl(context: BrowserContext, guard: Guard, opts: CrawlOptions): Promise<CrawlResult> {
  const { config: cfg } = opts;
  const origin = new URL(opts.baseURL).origin;
  const started = Date.now();
  const screens = new Map<string, ScreenRecord>();
  const edges = new Map<string, Edge>();
  const findings = new Map<string, Finding>();
  const buttons: ButtonRecord[] = [];
  const externalLinks = new Set<string>();
  const clickedChrome = new Set<string>();
  const queue: string[] = [];
  let current = '(開始前)';
  let currentUrl = '';
  let truncated = false;
  /** 例外の説明に使い済みの遮断。1 件の遮断で説明できる例外は 1 件だけにする */
  const explained = new Set<BlockedRequest>();

  const addFinding = (f: Omit<Finding, 'template' | 'url'> & Partial<Pick<Finding, 'template' | 'url'>>) => {
    const full: Finding = { template: current, url: currentUrl, ...f };
    const key = `${full.kind}|${full.template}|${full.message}|${full.guardCaused}`;
    if (!findings.has(key)) findings.set(key, full);
  };
  const addEdge = (from: string, to: string, via: Edge['via'], label: string) => {
    const key = `${from}|${to}|${via}`;
    if (!edges.has(key)) edges.set(key, { from, to, via, label });
  };
  const isDangerousGet = (u: URL) => cfg.dangerousGetPaths.some((re) => re.test(u.pathname));
  const enqueue = (rawUrl: string, from: string | null) => {
    const u = new URL(rawUrl, origin);
    u.hash = '';
    if (u.origin !== origin || isDangerousGet(u)) return;
    const t = templateOf(u);
    let s = screens.get(t);
    if (!s) {
      s = { template: t, url: u.href, visited: false, foundFrom: [] };
      screens.set(t, s);
      queue.push(t);
    }
    if (from && !s.foundFrom.includes(from)) s.foundFrom.push(from);
  };

  const page = await context.newPage();
  /**
   * 遮断した通信の失敗から出た例外かどうか。
   * 通信失敗の文言で、かつ直前（GUARD_WINDOW_MS 以内）にまだ説明に使っていない fetch / xhr の遮断があるときだけ true。
   * 遮断があった操作の中で起きた本物の通信失敗まで、安全装置起因に入れないため
   */
  const causedByGuard = (message: string) => {
    if (!/Failed to fetch|NetworkError|Load failed|ERR_BLOCKED_BY_CLIENT/i.test(message)) return false;
    const now = Date.now();
    const hit = guard.blocked.find(
      (b) =>
        !explained.has(b) && (b.resourceType === 'fetch' || b.resourceType === 'xhr') && now - b.at <= GUARD_WINDOW_MS,
    );
    if (!hit) return false;
    explained.add(hit);
    return true;
  };
  page.on('pageerror', (e) => {
    addFinding({
      severity: 'high',
      kind: 'js-exception',
      message: e.message.slice(0, 300),
      guardCaused: causedByGuard(e.message),
    });
  });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    addFinding({
      severity: 'medium',
      kind: 'console-error',
      message: text.slice(0, 300),
      guardCaused: /ERR_BLOCKED_BY_CLIENT/.test(text),
    });
  });
  page.on('response', (r) => {
    const status = r.status();
    if (status < 400 || status === 429) return;
    const req = r.request();
    addFinding({
      severity: status >= 500 ? 'high' : 'medium',
      kind: req.resourceType() === 'document' ? 'http-error-page' : 'http-error-resource',
      message: `${status} ${req.method()} ${new URL(r.url()).pathname}`,
      guardCaused: false,
    });
  });
  page.on('requestfailed', (req) => {
    const err = req.failure()?.errorText ?? '';
    // BLOCKED_BY_CLIENT は安全装置、ABORTED は遷移で取り消された先読みなので数えない
    if (/ERR_BLOCKED_BY_CLIENT|ERR_ABORTED/.test(err)) return;
    addFinding({
      severity: 'medium',
      kind: 'request-failed',
      message: `${err} ${req.method()} ${req.url()}`.slice(0, 300),
      guardCaused: false,
    });
  });

  const settle = async (ms = 5_000) => {
    await page.waitForLoadState('networkidle', { timeout: ms }).catch(() => {});
  };

  const isLoading = async () => {
    const s = await readSignals(page);
    return s.busy || cfg.loadingTextPattern.test(`${s.headings}\n${s.status}`);
  };

  const inspectContent = async (when: string) => {
    const text = (
      await page
        .locator('body')
        .innerText({ timeout: 5_000 })
        .catch(() => '')
    ).trim();
    if (!text) {
      addFinding({ severity: 'high', kind: 'blank', message: `真っ白な画面（${when}）`, guardCaused: false });
      return;
    }
    // 本文全体ではなく、タイトル・見出し・alert だけを見る（投稿本文の「404」などで誤検知しないため）
    const { headings } = await readSignals(page);
    for (const re of cfg.errorTextPatterns) {
      const m = headings.match(re);
      if (m)
        addFinding({
          severity: 'high',
          kind: 'error-text',
          message: `エラー文言「${m[0].trim()}」（${when}）`,
          guardCaused: false,
        });
    }
    if (await isLoading()) {
      await page.waitForTimeout(cfg.loadingWaitMs);
      if (await isLoading()) {
        addFinding({
          severity: 'medium',
          kind: 'loading-stuck',
          message: `${cfg.loadingWaitMs}ms 後も読み込み中の表示（${when}）`,
          guardCaused: false,
        });
      }
    }
  };

  const open = async (url: string) => {
    await guard.waitIfThrottled();
    return page.goto(url, { waitUntil: 'load', timeout: cfg.hangMs });
  };

  const collectLinks = async (t: string) => {
    const links = await page.$$eval('a[href]', (as) =>
      as.map((a) => ({
        href: (a as HTMLAnchorElement).href,
        text: (a.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40),
      })),
    );
    for (const { href, text } of links) {
      let u: URL;
      try {
        u = new URL(href);
      } catch {
        continue;
      }
      if (!/^https?:$/.test(u.protocol)) continue;
      if (u.origin !== origin) {
        externalLinks.add(u.origin + u.pathname);
        continue;
      }
      if (isDangerousGet(u)) continue;
      enqueue(u.href, t);
      addEdge(t, templateOf(u), 'link', text);
    }
  };

  const clickButtons = async (t: string, pageUrl: string) => {
    const infos = await page.$$eval(CLICKABLE, (els) =>
      els.map((el, index) => {
        const e = el as HTMLElement;
        const type = (e.getAttribute('type') ?? '').toLowerCase();
        return {
          index,
          label: (e.getAttribute('aria-label') || e.textContent || e.getAttribute('title') || '')
            .trim()
            .replace(/\s+/g, ' ')
            .slice(0, 40),
          isSubmit:
            type === 'submit' ||
            (e.tagName === 'BUTTON' && !!e.closest('form') && type !== 'button' && type !== 'reset'),
          isLink: e.tagName === 'A' && e.hasAttribute('href'),
          inChrome: !!e.closest('header, nav, footer, [role="banner"], [role="navigation"]'),
          visible: e.getClientRects().length > 0,
          disabled: (e as HTMLButtonElement).disabled === true || e.getAttribute('aria-disabled') === 'true',
        };
      }),
    );
    let clicked = 0;
    for (const info of infos) {
      if (clicked >= cfg.maxButtonsPerPage) break;
      if (!info.visible || info.disabled || info.isLink) continue;
      // ヘッダーなどどの画面にもある部品は、一度押したら他の画面では押さない
      if (info.inChrome && clickedChrome.has(info.label)) continue;
      // 文言の無いボタン（アイコンだけのゴミ箱など）は危ないかを判定できないので押さない
      if (!info.label) {
        buttons.push({ template: t, label: '(ラベルなし)', result: 'skipped-unlabeled' });
        continue;
      }
      if (info.isSubmit) {
        buttons.push({ template: t, label: info.label, result: 'skipped-submit' });
        continue;
      }
      const lower = info.label.toLowerCase();
      if (cfg.dangerousWords.some((w) => lower.includes(w))) {
        buttons.push({ template: t, label: info.label, result: 'skipped-danger' });
        continue;
      }
      if (info.inChrome) clickedChrome.add(info.label);
      clicked++;

      try {
        if (page.url() !== pageUrl) {
          await open(pageUrl);
          await settle();
        }
        const loc = page.locator(CLICKABLE).nth(info.index);
        const label = (
          (await loc.getAttribute('aria-label', { timeout: 2_000 })) ||
          (await loc.textContent({ timeout: 2_000 })) ||
          (await loc.getAttribute('title', { timeout: 2_000 })) ||
          ''
        )
          .trim()
          .replace(/\s+/g, ' ')
          .slice(0, 40);
        if (label !== info.label) continue; // 画面の状態が変わって別の要素になった
        await guard.waitIfThrottled();
        await loc.click({ timeout: 3_000 });
        await page.waitForTimeout(800);
        await settle();
        const after = page.url();
        if (after !== pageUrl) {
          buttons.push({ template: t, label: info.label, result: 'navigated' });
          enqueue(after, t);
          addEdge(t, templateOf(after), 'button', info.label);
          continue;
        }
        const dialogOpen = await page
          .locator('[role="dialog"], dialog[open]')
          .first()
          .isVisible()
          .catch(() => false);
        buttons.push({ template: t, label: info.label, result: dialogOpen ? 'dialog' : 'no-navigation' });
        await inspectContent(`「${info.label}」を押した後`);
        if (dialogOpen) {
          await page.keyboard.press('Escape');
          await open(pageUrl);
          await settle();
        }
      } catch {
        buttons.push({ template: t, label: info.label, result: 'error' });
      }
    }
  };

  const visit = async (t: string) => {
    const s = screens.get(t)!;
    s.visited = true;
    current = t;
    currentUrl = s.url;
    const start = Date.now();
    let response;
    try {
      response = await open(s.url);
    } catch (e) {
      const msg = e instanceof Error ? e.message.split('\n')[0] : String(e);
      const hang = /Timeout/i.test(msg);
      addFinding({
        severity: 'high',
        kind: hang ? 'hang' : 'navigation-error',
        message: hang ? `${cfg.hangMs}ms で表示が終わらない` : msg,
        guardCaused: /ERR_BLOCKED_BY_CLIENT/.test(msg),
      });
      return;
    }
    // 表示にかかった時間は load まで。networkidle の待ち（常時通信する画面では最大 5 秒）は含めない
    s.loadMs = Date.now() - start;
    await settle();
    s.status = response?.status();
    s.finalUrl = page.url();
    s.title = await page.title().catch(() => '');
    if (s.loadMs > cfg.slowMs)
      addFinding({ severity: 'low', kind: 'slow', message: `表示に ${cfg.slowMs}ms 以上かかった`, guardCaused: false });

    const finalT = templateOf(page.url());
    await inspectContent('表示直後');
    if (finalT !== t) {
      addEdge(t, finalT, 'redirect', '');
      enqueue(page.url(), t);
      const dest = screens.get(finalT);
      // 転送先がもう調べた画面なら、同じ画面を二度調べない。まだならここで調べて予定から外す
      if (!dest || dest.visited) return;
      dest.visited = true;
      const i = queue.indexOf(finalT);
      if (i >= 0) queue.splice(i, 1);
      current = finalT;
      currentUrl = page.url();
    }
    await collectLinks(finalT);
    await clickButtons(finalT, page.url());
  };

  for (const p of opts.startPaths) enqueue(new URL(p, origin).href, null);
  let visitedCount = 0;
  while (queue.length) {
    if (Date.now() - started > cfg.budgetMs || visitedCount >= cfg.maxPages) {
      truncated = true;
      break;
    }
    await visit(queue.shift()!);
    visitedCount++;
  }
  await page.close();

  const order: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
  return {
    role: opts.role,
    baseURL: opts.baseURL,
    startedAt: new Date(started).toISOString(),
    durationMs: Date.now() - started,
    truncated,
    screens: [...screens.values()].sort((a, b) => a.template.localeCompare(b.template)),
    edges: [...edges.values()].sort((a, b) => `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`)),
    buttons,
    externalLinks: [...externalLinks].sort(),
    findings: [...findings.values()].sort((a, b) => order[a.severity] - order[b.severity]),
    blocked: guard.blocked.slice(),
    dialogs: guard.dialogs.slice(),
  };
}
