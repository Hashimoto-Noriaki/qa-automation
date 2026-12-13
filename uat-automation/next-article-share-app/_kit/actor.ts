import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect, type Browser, type BrowserContext, type Locator, type Page, type Route, type TestInfo } from '@playwright/test';
import { baseURL as envBaseURL, envName, runId, storageStatePath, where, type EnvName } from './env';
import { Policy, stripQuery } from './policy';
import { firstLine, judge, marksOf } from './verdict';

/**
 * 録画つきの操作者（design.md 3 章）。すべての操作をこれを通して行い、証跡の品質を揃える。
 *
 * - 画面の右下に情報パネル（チケットと TC・環境・アカウント・URL（クエリなし）・サーバー基準の時刻）
 * - 赤い丸のカーソルと、ゆっくりした操作
 * - 字幕（caption）と待ち時間の表示（waitUntil）
 * - 画像（shot）、動画（タブごと）、通信の記録（方法と応答コード）、使った URL の一覧
 * - 操作の制限（policy.ts）。止めたらテストを失敗にする
 * - 後片付けで判定案を出し、証跡を TC ごとのフォルダに振り分ける（design.md 6 章）
 */

export interface Account {
  /** 役割（「記事の投稿者」など） */
  role: string;
  /** 画面に出すユーザー ID（メールアドレスは出さない） */
  userId?: string;
}

export interface NetworkEntry {
  at: string;
  method: string;
  status: number | null;
  /** クエリを除いた URL */
  url: string;
  type: string;
  failure?: string;
}

interface Options {
  /** 操作の間の待ち（ms）。証跡を見やすくする */
  slowMs: number;
  /** ログイン状態を使うか。false なら未ログインで始める */
  useLogin: boolean;
  /** 自己テスト用。止めなかった通信を偽のサイトで返す */
  fakeSite: { handle: (route: Route) => Promise<void> } | undefined;
  /** 証跡のルートを差し替える（自己テスト用） */
  evidenceRoot: string | undefined;
}

const OVERLAY = (info: { ticket: string; tc: string; env: string }) => `(() => {
  if (window.top !== window) return;
  const info = ${JSON.stringify(info)};
  const css = 'position:fixed;z-index:2147483647;pointer-events:none;font:12px/1.5 system-ui,sans-serif;';
  function mount() {
    if (document.getElementById('__uat_panel') || !document.body) return;
    const panel = document.createElement('div');
    panel.id = '__uat_panel';
    panel.style.cssText = css + 'right:8px;bottom:8px;max-width:420px;background:rgba(20,20,20,.82);color:#fff;padding:6px 10px;border-radius:6px;white-space:pre-wrap;word-break:break-all;';
    const dot = document.createElement('div');
    dot.id = '__uat_cursor';
    dot.style.cssText = css + 'left:-40px;top:-40px;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(230,30,30,.55);border:2px solid #e11;transition:transform .1s;';
    const cap = document.createElement('div');
    cap.id = '__uat_caption';
    cap.hidden = true;
    cap.style.cssText = css + 'left:50%;bottom:72px;transform:translateX(-50%);max-width:80%;background:rgba(0,0,0,.85);color:#fff;padding:8px 14px;border-radius:6px;font-size:16px;text-align:center;';
    document.body.append(panel, dot, cap);
    window.addEventListener('mousemove', (e) => { dot.style.left = e.clientX + 'px'; dot.style.top = e.clientY + 'px'; }, true);
    window.addEventListener('mousedown', () => { dot.style.transform = 'scale(.6)'; }, true);
    window.addEventListener('mouseup', () => { dot.style.transform = ''; }, true);
    const pad = (n) => String(n).padStart(2, '0');
    async function tick() {
      let s = {};
      try { s = await window.__uatState(); } catch {}
      const t = new Date(Date.now() + (s.offsetMs || 0));
      const time = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()) + ' ' + pad(t.getHours()) + ':' + pad(t.getMinutes()) + ':' + pad(t.getSeconds());
      panel.textContent = [
        info.ticket + ' / ' + info.tc,
        '環境: ' + info.env,
        'アカウント: ' + (s.account || '未ログイン'),
        'URL: ' + location.origin + location.pathname,
        '時刻: ' + time + (s.serverTime ? '（サーバー基準）' : '（端末の時計）'),
      ].join('\\n');
    }
    tick();
    setInterval(tick, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();`;

export class Actor {
  readonly network: NetworkEntry[] = [];
  readonly shots: string[] = [];
  private offsetMs = 0;
  private serverTime = false;
  private account: Account | undefined;
  private shotCount = 0;
  private current: Page | undefined;

  constructor(
    readonly context: BrowserContext,
    readonly policy: Policy,
    readonly env: EnvName,
    private readonly workDir: string,
    private readonly slowMs: number,
  ) {
    context.on('response', (res) => {
      if (res.request().resourceType() !== 'document') return;
      const date = res.headers()['date'];
      const t = date ? Date.parse(date) : NaN;
      if (Number.isFinite(t)) {
        this.offsetMs = t - Date.now();
        this.serverTime = true;
      }
    });
    const record = (req: import('@playwright/test').Request, status: number | null, failure?: string) => {
      const type = req.resourceType();
      if (!['document', 'fetch', 'xhr'].includes(type)) return;
      this.network.push({ at: new Date().toISOString(), method: req.method(), status, url: stripQuery(req.url()), type, ...(failure ? { failure } : {}) });
    };
    context.on('requestfinished', async (req) => record(req, (await req.response())?.status() ?? null));
    context.on('requestfailed', (req) => record(req, null, req.failure()?.errorText));
  }

  /** 最初のタブ。タブを増やしたら newTab で開く（動画はタブごとに分かれる） */
  async page(): Promise<Page> {
    this.current ??= await this.context.newPage();
    return this.current;
  }

  async newTab(): Promise<Page> {
    this.current = await this.context.newPage();
    return this.current;
  }

  /** 情報パネルに出すアカウント。メールアドレスは出さない */
  setAccount(account: Account | undefined) {
    this.account = account;
  }

  accountLabel(): string {
    return this.account ? this.account.role + (this.account.userId ? `（${this.account.userId}）` : '') : '未ログイン';
  }

  /** サーバー基準の今の時刻（document の応答の Date ヘッダーから。まだ無ければ端末の時計） */
  now(): Date {
    return new Date(Date.now() + this.offsetMs);
  }

  state() {
    return { account: this.account ? this.accountLabel() : '', offsetMs: this.offsetMs, serverTime: this.serverTime };
  }

  async goto(url: string) {
    const page = await this.page();
    await page.goto(url);
    await this.pause();
  }

  /** カーソルを要素までゆっくり動かしてからクリックする */
  async click(target: Locator) {
    const page = await this.page();
    await this.moveTo(page, target);
    await target.click();
    await this.pause();
  }

  /** 入力する。パスワードはここで入れない（ログインは login.setup.ts。動画に映るため） */
  async fill(target: Locator, value: string) {
    const page = await this.page();
    await this.moveTo(page, target);
    await target.click();
    await target.pressSequentially(value, { delay: Math.min(60, this.slowMs / 10) });
    await this.pause();
  }

  /** 見る人が知らない用語や設定を、その画面で説明する */
  async caption(text: string, ms = 2500) {
    const page = await this.page();
    await page.evaluate((t) => {
      const el = document.getElementById('__uat_caption');
      if (!el) return;
      el.textContent = t;
      el.hidden = false;
    }, text);
    await page.waitForTimeout(ms);
    await page.evaluate(() => {
      const el = document.getElementById('__uat_caption');
      if (el) el.hidden = true;
    });
  }

  /**
   * 時刻か条件を待ち、待っている様子を映す。until は時刻（サーバー基準で比べる）か、真になるまで繰り返す関数
   */
  async waitUntil(until: Date | (() => Promise<boolean>), message: string, opts: { timeoutMs?: number; pollMs?: number } = {}) {
    const page = await this.page();
    const timeoutMs = opts.timeoutMs ?? 5 * 60_000;
    const pollMs = opts.pollMs ?? 2_000;
    const start = Date.now();
    for (;;) {
      const done = until instanceof Date ? this.now() >= until : await until();
      if (done) break;
      if (Date.now() - start > timeoutMs) throw new Error(`待ち切れなかった: ${message}`);
      const left = until instanceof Date ? `あと ${Math.max(0, Math.ceil((until.getTime() - this.now().getTime()) / 1000))} 秒` : `${Math.round((Date.now() - start) / 1000)} 秒経過`;
      await page.evaluate((t) => {
        const el = document.getElementById('__uat_caption');
        if (!el) return;
        el.textContent = t;
        el.hidden = false;
      }, `${message}（${left}）`);
      await page.waitForTimeout(pollMs);
    }
    await page.evaluate(() => {
      const el = document.getElementById('__uat_caption');
      if (el) el.hidden = true;
    });
  }

  /** 画像を撮る。名前は「手順N_…」「期待結果_…」 */
  async shot(name: string) {
    const page = await this.page();
    this.shotCount += 1;
    const file = `${String(this.shotCount).padStart(2, '0')}_${name.replace(/[\\/:*?"<>|\s]+/g, '_')}.png`;
    await page.screenshot({ path: path.join(this.workDir, file) });
    this.shots.push(file);
  }

  /**
   * 最初に、ログイン中のアカウントを数秒映して画像も撮る（design.md 3 章「動画の決まり」）。
   * open はプロフィールのメニューやアカウントの画面を開く操作（ui/ の部品）
   */
  async showAccount(open: (page: Page) => Promise<void>, ms = 3000) {
    const page = await this.page();
    await open(page);
    await page.waitForTimeout(ms);
    await this.shot('ログイン中のアカウント');
  }

  private async moveTo(page: Page, target: Locator) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 });
    await page.waitForTimeout(this.slowMs / 2);
  }

  private async pause() {
    const page = await this.page();
    await page.waitForTimeout(this.slowMs);
  }
}

/** 証跡のルート。<チケット>/evidence/<環境>/ */
function evidenceRootFor(ticketDir: string, env: EnvName, override?: string) {
  return path.join(override ?? path.join(ticketDir, 'evidence'), env);
}

/** 期待結果まで通った実行は TC の直下、それ以外は TC/NG/<実行 ID>-<判定>/ に置く。前の正しい証跡は TC/old/<実行 ID>/ に退ける */
function placeEvidence(root: string, tc: string, id: string, verdict: string, reachedExpected: boolean, workDir: string): string {
  const tcDir = path.join(root, tc);
  fs.mkdirSync(tcDir, { recursive: true });
  let dest: string;
  if (reachedExpected) {
    const prev = path.join(tcDir, 'verdict.json');
    if (fs.existsSync(prev)) {
      const prevId = JSON.parse(fs.readFileSync(prev, 'utf8')).runId ?? 'unknown';
      const old = path.join(tcDir, 'old', prevId);
      fs.mkdirSync(old, { recursive: true });
      for (const f of fs.readdirSync(tcDir)) {
        if (f === 'NG' || f === 'old') continue;
        fs.renameSync(path.join(tcDir, f), path.join(old, f));
      }
    }
    dest = tcDir;
  } else {
    dest = path.join(tcDir, 'NG', `${id}-${verdict.replace(/[（）]/g, '_')}`);
    fs.mkdirSync(dest, { recursive: true });
  }
  for (const f of fs.readdirSync(workDir)) fs.renameSync(path.join(workDir, f), path.join(dest, f));
  fs.rmSync(workDir, { recursive: true, force: true });
  return dest;
}

async function finish(actor: Actor, testInfo: TestInfo, workDir: string, ticket: string, ticketDir: string, tc: string, evidenceRoot?: string) {
  if (actor.policy.violations.length) {
    for (const v of actor.policy.violations) {
      testInfo.annotations.push({ type: 'uat:policyViolation', description: JSON.stringify({ method: v.method, url: v.url, reason: v.reason }) });
    }
  }
  const pages = actor.context.pages();
  await actor.context.close();
  let n = 0;
  for (const p of pages) {
    const v = p.video();
    if (!v) continue;
    n += 1;
    await v.saveAs(path.join(workDir, pages.length > 1 ? `video-tab${n}.webm` : 'video.webm'));
    await v.delete().catch(() => {});
  }
  fs.writeFileSync(path.join(workDir, 'network.json'), JSON.stringify(actor.network, null, 1));
  const urls = [...new Set(actor.network.map((e) => e.url))].sort();
  fs.writeFileSync(path.join(workDir, 'urls.txt'), urls.join('\n') + '\n');

  // テストの本体が通っても、操作の制限で止めた通信があれば失敗にする
  const status = actor.policy.violations.length && testInfo.status === 'passed' ? 'failed' : testInfo.status ?? 'unknown';
  const marks = marksOf(testInfo.annotations);
  const { verdict, reachedExpected } = judge(status, marks);
  const id = runId();
  const record = {
    runId: id,
    ticket,
    tc,
    title: testInfo.title,
    env: actor.env,
    account: actor.accountLabel(),
    verdict,
    status,
    error: testInfo.error ? firstLine(testInfo.error.message ?? testInfo.error.value) : '',
    marks,
    violations: actor.policy.violations,
    shots: actor.shots,
    startedAt: testInfo.annotations.find((a) => a.type === 'uat-started-at')?.description ?? '',
    finishedAt: new Date().toISOString(),
    durationMs: testInfo.duration,
  };
  fs.writeFileSync(path.join(workDir, 'verdict.json'), JSON.stringify(record, null, 1));
  const root = evidenceRootFor(ticketDir, actor.env, evidenceRoot);
  const dest = placeEvidence(root, tc, id, verdict, reachedExpected, workDir);
  // 実行ごとの一覧（summary.mjs が読む）
  fs.mkdirSync(path.join(root, 'runs'), { recursive: true });
  fs.appendFileSync(path.join(root, 'runs', `${id}.jsonl`), JSON.stringify({ ...record, evidence: path.relative(root, dest) }) + '\n');
  return actor.policy.violations;
}

export const test = base.extend<Options & { actor: Actor; policy: Policy }>({
  slowMs: [400, { option: true }],
  useLogin: [true, { option: true }],
  fakeSite: [undefined, { option: true }],
  evidenceRoot: [undefined, { option: true }],

  policy: async ({ baseURL }, use) => {
    await use(Policy.for(envName(), baseURL ?? envBaseURL()));
  },

  actor: async ({ browser, baseURL, policy, slowMs, useLogin, fakeSite, evidenceRoot }, use, testInfo) => {
    const env = envName();
    const { ticket, ticketDir, tc } = where(testInfo.file, testInfo.title);
    testInfo.annotations.push({ type: 'uat-started-at', description: new Date().toISOString() });
    const workDir = path.join(testInfo.outputDir, 'uat-evidence');
    fs.mkdirSync(workDir, { recursive: true });
    const state = storageStatePath(env);
    const context = await newContext(browser, {
      baseURL: baseURL ?? envBaseURL(env),
      storageState: useLogin && fs.existsSync(state) ? state : undefined,
      videoDir: path.join(testInfo.outputDir, 'uat-video'),
    });
    await policy.install(context, fakeSite?.handle);
    const actor = new Actor(context, policy, env, workDir, slowMs);
    await context.exposeFunction('__uatState', () => actor.state());
    await context.addInitScript({ content: OVERLAY({ ticket, tc, env }) });
    await use(actor);
    const violations = await finish(actor, testInfo, workDir, ticket, ticketDir, tc, evidenceRoot);
    expect(violations, '操作の制限で止めた通信がある（policy.ts）').toEqual([]);
  },
});

async function newContext(browser: Browser, o: { baseURL: string; storageState?: string; videoDir: string }) {
  return browser.newContext({
    baseURL: o.baseURL,
    storageState: o.storageState,
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: o.videoDir, size: { width: 1280, height: 800 } },
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    serviceWorkers: 'block',
  });
}

export { expect };
