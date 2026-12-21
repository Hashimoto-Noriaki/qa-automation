import environments from './environments.json';

/**
 * 探索的テストの設定。巡回のルールと安全装置の判定はすべてここの値で決まる。
 * 方針は exploratory/docs/guideline.md。
 */
export interface ExploreConfig {
  /** 接続先以外に通信を許すホスト（表示に必要な CDN など）。遮断した通信の一覧を見て、確かめてから足す */
  extraAllowedHosts: string[];
  /** GET でも副作用があるので遮断する URL のパス（正規表現） */
  dangerousGetPaths: RegExp[];
  /** この文言を含むボタンは押さない（小文字で比較） */
  dangerousWords: string[];
  /**
   * 画面に出ていたらエラーとみなす文言。
   * 本文全体ではなく、タイトル・h1〜h3・[role=alert] だけに当てる（article / li の中は投稿などの中身なので除く）
   */
  errorTextPatterns: RegExp[];
  /** 読み込み中の表示。errorTextPatterns と同じ範囲と [role=status] に当てる（aria-busy / progressbar は文言に関係なく読み込み中とみなす） */
  loadingTextPattern: RegExp;
  /** 1 ロールあたりの持ち時間 */
  budgetMs: number;
  /** 1 ロールあたりの最大訪問画面数 */
  maxPages: number;
  /** 1 画面あたりに押すボタンの最大数 */
  maxButtonsPerPage: number;
  /** これを超えたら「遅い」（低） */
  slowMs: number;
  /** これを超えたら「終わらない」（高）。サーバーレスのコールドスタートを見込んで長め */
  hangMs: number;
  /** 読み込み中の表示がこの時間後も残っていたら「読み込み中のまま」（中） */
  loadingWaitMs: number;
  /** 429 のとき、Retry-After が無ければ待つ時間と、待つ最長 */
  throttle: { defaultWaitMs: number; maxWaitMs: number };
}

export const config: ExploreConfig = {
  extraAllowedHosts: [],
  dangerousGetPaths: [/^\/logout\b/, /^\/api\/auth\/signout\b/],
  dangerousWords: [
    '削除',
    '退会',
    'ログアウト',
    '送信',
    '保存',
    '公開',
    '投稿',
    '更新',
    '登録',
    '変更',
    '下書き',
    'いいね',
    'フォロー',
    'delete',
    'remove',
    'logout',
    'log out',
    'sign out',
    'submit',
    'save',
    'publish',
    'update',
    'like',
    'follow',
  ],
  errorTextPatterns: [
    /Application error/i,
    /Internal Server Error/i,
    /This page could not be found/i,
    /エラーが発生しました/,
    /問題が発生しました/,
    /^\s*(404|500)\s*$/m,
  ],
  loadingTextPattern: /読み込み中|Loading\.\.\./i,
  budgetMs: 5 * 60_000,
  maxPages: 100,
  maxButtonsPerPage: 15,
  slowMs: 3_000,
  hangMs: 30_000,
  loadingWaitMs: 10_000,
  throttle: { defaultWaitMs: 10_000, maxWaitMs: 60_000 },
};

/**
 * 書き込み（使い捨てユーザーの登録・退会）を許すホスト。e2e/ と同じく許可制。
 * 本番は environments.json にも、ここにも足さない。
 */
export const WRITABLE_HOSTS = ['127.0.0.1', ...Object.values(environments).map((url) => new URL(url).hostname)];

/** 結果とベースラインの置き場の名前（local / stg / それ以外はホスト名） */
export function envName(baseURL: string): string {
  const host = new URL(baseURL).hostname;
  const hit = Object.entries(environments).find(([, url]) => new URL(url).hostname === host);
  return hit ? hit[0] : host;
}
