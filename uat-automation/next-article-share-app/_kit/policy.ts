import type { BrowserContext, Route } from '@playwright/test';
import type { EnvName } from './env';

/**
 * 操作の制限（design.md 3 章「本番の操作制限」、uat/docs/guideline.md 7 章）。
 *
 * このアプリには組織（テナント）も管理画面も無いので、「操作してよい組織」をホストに読み替える。
 * - どの環境でも: 接続先のホスト以外への画面の移動（document）を止める。画像・フォントなどの読み込みは止めない
 * - 本番: 書き込みのメソッド（POST / PUT / PATCH / DELETE）を止める。ログイン操作の間（withWrites）だけ許す
 *   （本番では書き込まない。AGENTS.md の「本番に向けて書き込み系テストを流さない」）
 * - 止めたら記録し、テストの後片付けでテストを失敗にする（actor.ts）
 */

export interface Violation {
  at: string;
  method: string;
  /** クエリを除いた URL */
  url: string;
  reason: string;
}

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function stripQuery(raw: string): string {
  try {
    const u = new URL(raw);
    return u.origin + u.pathname;
  } catch {
    return raw.split(/[?#]/)[0];
  }
}

export class Policy {
  readonly violations: Violation[] = [];
  private writesAllowed = false;

  constructor(
    readonly env: EnvName,
    /** 画面の移動を許すホスト（接続先のホストを必ず含める） */
    readonly allowedHosts: string[],
  ) {}

  static for(env: EnvName, baseURL: string, extraHosts: string[] = []): Policy {
    return new Policy(env, [new URL(baseURL).hostname, ...extraHosts]);
  }

  /** 止めるなら理由を、通すなら null を返す */
  judge(method: string, rawUrl: string, isNavigation: boolean): string | null {
    let url: URL;
    try {
      url = new URL(rawUrl);
    } catch {
      return isNavigation ? '解釈できない URL への移動' : null;
    }
    if (url.protocol === 'data:' || url.protocol === 'blob:' || url.protocol === 'about:') return null;
    if (isNavigation && !this.allowedHosts.includes(url.hostname)) return `許可していないホストへの移動（${url.hostname}）`;
    if (this.env === 'prod' && WRITE_METHODS.has(method.toUpperCase()) && !this.writesAllowed) return `本番での書き込み（${method}）`;
    return null;
  }

  /** ログイン操作の間だけ、本番でも書き込みを許す */
  async withWrites<T>(fn: () => Promise<T>): Promise<T> {
    this.writesAllowed = true;
    try {
      return await fn();
    } finally {
      this.writesAllowed = false;
    }
  }

  /**
   * コンテキストに制限を付ける。fallback は止めなかった通信の扱い（自己テストの偽のサイト用）。
   * 省略すると route.continue() する
   */
  async install(context: BrowserContext, fallback?: (route: Route) => Promise<void>) {
    await context.route('**/*', async (route, request) => {
      const isNavigation = request.isNavigationRequest() && request.frame().parentFrame() === null;
      const reason = this.judge(request.method(), request.url(), isNavigation);
      if (reason) {
        this.violations.push({ at: new Date().toISOString(), method: request.method(), url: stripQuery(request.url()), reason });
        await route.abort('blockedbyclient');
        return;
      }
      if (fallback) await fallback(route);
      else await route.continue();
    });
  }
}
