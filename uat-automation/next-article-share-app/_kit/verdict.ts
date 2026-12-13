import { test } from '@playwright/test';

/**
 * 判定の印（design.md 5 章）。spec の中で判定に効く事実を残し、実行後に判定案を作る（judge）。
 * 印はテストの annotation に `uat:<種類>` として積む。
 *
 * 判定の区分は uat/docs/guideline.md 4 章。
 */

export type Verdict =
  | 'PASS'
  | 'FAIL'
  | '要確認'
  | '未実施（準備待ち）'
  | '未実施（外部連携待ち）'
  | '未実施（管理操作待ち）'
  | '実行不能'
  | '未実施';

export type MarkType =
  | 'needsConfirmation'
  | 'waitingAdmin'
  | 'waitingExternal'
  | 'notExecutable'
  | 'noteUnchecked'
  | 'noteToggle'
  | 'noteObserved'
  | 'prepared'
  | 'preparationBroken'
  | 'policyViolation';

export interface Mark {
  type: MarkType;
  [key: string]: string;
}

const PREFIX = 'uat:';

function add(mark: Mark) {
  const { type, ...rest } = mark;
  test.info().annotations.push({ type: PREFIX + type, description: JSON.stringify(rest) });
}

export function marksOf(annotations: { type: string; description?: string }[]): Mark[] {
  return annotations
    .filter((a) => a.type.startsWith(PREFIX))
    .map((a) => ({ type: a.type.slice(PREFIX.length) as MarkType, ...(a.description ? JSON.parse(a.description) : {}) }));
}

function required(name: string, value: string) {
  if (!value || !value.trim()) throw new Error(`${name} は必須`);
}

/** 要確認。聞くことと、回答によって判定がどう変わるか。テストは続ける */
export function needsConfirmation(question: string, impact: string) {
  required('聞くこと', question);
  required('判定への影響', impact);
  add({ type: 'needsConfirmation', question, impact });
}

/** 管理画面での操作待ち。ここでテストを止める（未実施） */
export function waitingAdmin(operation: string, target: string) {
  required('操作', operation);
  add({ type: 'waitingAdmin', operation, target });
  test.skip(true, `管理操作待ち: ${operation}（${target}）`);
}

/** 外部連携待ち。ここでテストを止める（未実施） */
export function waitingExternal(service: string, request: string) {
  required('連携先', service);
  add({ type: 'waitingExternal', service, request });
  test.skip(true, `外部連携待ち: ${service}（${request}）`);
}

/** 実行不能。理由と根拠（画面の文言・URL・設定・依頼票の記載・日時）の両方が必須。ここでテストを止める */
export function notExecutable(reason: string, basis: string) {
  required('実行不能の理由', reason);
  required('実行不能の根拠', basis);
  add({ type: 'notExecutable', reason, basis });
  test.skip(true, `実行不能: ${reason}`);
}

/** 確認していない範囲（「対象外」の項目など） */
export function noteUnchecked(scope: string) {
  required('範囲', scope);
  add({ type: 'noteUnchecked', scope });
}

/** 前提の設定（機能の ON/OFF）。このアプリには今は無い */
export function noteToggle(name: string, state: 'ON' | 'OFF', owner: string) {
  add({ type: 'noteToggle', name, state, owner });
}

/** 判定に影響しない気づき（所見） */
export function noteObserved(text: string) {
  required('内容', text);
  add({ type: 'noteObserved', text });
}

/**
 * 準備が効いているかを確かめる。check が失敗したら FAIL ではなく「未実施（準備待ち）」にする。
 * 例: 「権限が無いので削除できない」の前に、「権限があれば削除できる」を確かめる
 */
export async function prepared(description: string, check: () => Promise<unknown>) {
  required('準備の説明', description);
  try {
    await check();
  } catch (e) {
    add({ type: 'preparationBroken', description, error: firstLine(e) });
    test.skip(true, `準備待ち: ${description}`);
  }
  add({ type: 'prepared', description });
}

export function firstLine(e: unknown): string {
  const s = e instanceof Error ? e.message : String(e);
  return s.replace(/\u001b\[[0-9;]*m/g, '').split('\n')[0].slice(0, 300);
}

export interface Judged {
  verdict: Verdict;
  /** 期待結果まで通ったか。true の証跡だけを TC の直下に置く */
  reachedExpected: boolean;
}

/** テストの結果と印から判定案を出す */
export function judge(status: string, marks: Mark[]): Judged {
  const has = (t: MarkType) => marks.some((m) => m.type === t);
  if (has('policyViolation')) return { verdict: '要確認', reachedExpected: false };
  if (has('preparationBroken')) return { verdict: '未実施（準備待ち）', reachedExpected: false };
  if (has('notExecutable')) return { verdict: '実行不能', reachedExpected: false };
  if (has('waitingExternal')) return { verdict: '未実施（外部連携待ち）', reachedExpected: false };
  if (has('waitingAdmin')) return { verdict: '未実施（管理操作待ち）', reachedExpected: false };
  if (status === 'failed' || status === 'timedOut' || status === 'interrupted') return { verdict: 'FAIL', reachedExpected: false };
  if (status === 'passed') return { verdict: has('needsConfirmation') ? '要確認' : 'PASS', reachedExpected: true };
  return { verdict: '未実施', reachedExpected: false };
}
