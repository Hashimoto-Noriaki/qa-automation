import { Browser, BrowserContext, BrowserContextOptions } from '@playwright/test';

/**
 * 安全装置。ブラウザから出る通信を全部ここで判定する（exploratory/docs/guideline.md 3 章）。
 *
 * - POST / PUT / PATCH / DELETE は遮断（allowWrites の間だけ例外。ログイン操作用）
 * - 許可したホスト以外への通信は遮断
 * - 副作用のある URL は GET でも遮断
 * - WebSocket は接続させない。Service Worker はコンテキストの設定で無効にする
 * - confirm / alert は常にキャンセル
 * - 429 を受けたら、このコンテキストの全ページで待つ
 */

export interface BlockedRequest {
  method: string;
  url: string;
  reason: string;
  /** fetch / xhr / document / image など。安全装置起因の判定に使う */
  resourceType: string;
  /** 遮断した時刻（ms） */
  at: number;
}

export interface GuardOptions {
  /** 通信を許すホスト（接続先のホストを含める） */
  allowedHosts: string[];
  dangerousGetPaths: RegExp[];
  throttle: { defaultWaitMs: number; maxWaitMs: number };
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export class Guard {
  /** ログイン操作の間だけ true にする */
  allowWrites = false;
  readonly blocked: BlockedRequest[] = [];
  readonly dialogs: string[] = [];
  private pauseUntil = 0;

  constructor(private readonly opts: GuardOptions) {}

  /** 遮断するなら理由を、通すなら null を返す */
  judge(method: string, rawUrl: string): string | null {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return '解釈できない URL';
    }
    if (url.protocol === 'data:' || url.protocol === 'blob:') return null;
    if (!this.opts.allowedHosts.includes(url.hostname)) return `許可していないホスト（${url.hostname}）`;
    if (WRITE_METHODS.has(method.toUpperCase()) && !this.allowWrites) return `書き込みのメソッド（${method}）`;
    if (this.opts.dangerousGetPaths.some((re) => re.test(url.pathname))) return `副作用のある URL（${url.pathname}）`;
    return null;
  }

  /** 安全装置を付けたコンテキストを作る。ページは必ずこのコンテキストから作る */
  async newContext(browser: Browser, options: BrowserContextOptions = {}): Promise<BrowserContext> {
    const context = await browser.newContext({ ...options, serviceWorkers: 'block' });
    await this.install(context);
    return context;
  }

  private async install(context: BrowserContext) {
    await context.route('**/*', async (route, request) => {
      const reason = this.judge(request.method(), request.url());
      if (reason) {
        this.blocked.push({
          method: request.method(),
          url: request.url(),
          reason,
          resourceType: request.resourceType(),
          at: Date.now(),
        });
        await route.abort('blockedbyclient');
        return;
      }
      await route.continue();
    });
    await context.routeWebSocket(/.*/, (ws) => {
      this.blocked.push({
        method: 'WS',
        url: ws.url(),
        reason: 'WebSocket',
        resourceType: 'websocket',
        at: Date.now(),
      });
      ws.close().catch(() => {});
    });
    context.on('page', (page) => {
      page.on('dialog', (dialog) => {
        this.dialogs.push(`${dialog.type()}: ${dialog.message()}`);
        dialog.dismiss().catch(() => {});
      });
    });
    context.on('response', (response) => {
      if (response.status() !== 429) return;
      const header = Number(response.headers()['retry-after']);
      const wait = Number.isFinite(header) && header > 0 ? header * 1000 : this.opts.throttle.defaultWaitMs;
      this.pauseUntil = Math.max(this.pauseUntil, Date.now() + Math.min(wait, this.opts.throttle.maxWaitMs));
    });
  }

  /** 429 を受けていたら、指定の時間まで待つ。巡回は各操作の前にこれを呼ぶ */
  async waitIfThrottled() {
    const wait = this.pauseUntil - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }

  /** 書き込みを一時的に許して fn を実行する（ログイン操作用） */
  async withWrites<T>(fn: () => Promise<T>): Promise<T> {
    this.allowWrites = true;
    try {
      return await fn();
    } finally {
      this.allowWrites = false;
    }
  }
}
