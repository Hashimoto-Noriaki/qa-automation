// qa-decision の判定（window.qdFindings と verdict）のテスト（#111）。
//
// リポジトリのルートで: node --test dashboards/tests/
// ページの HTML（Artifact の控え）から <script> を取り出し、dash を差し替えて Node で読む。
// ページを分けずに控えをそのまま読むので、Artifact を直して控えを直し忘れると、ここで古い計算を見ることになる
// （README の「Artifact のページを直したら、控えも同じ PR で直す」）。
// 別の HTML を確かめるときは QD_HTML=<パス> を付ける（直す前のコードで落ちることの確認など）。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const htmlPath = process.env.QD_HTML || resolve(here, '../next-article-share-app/qa-decision/index.html');

function loadPage(path) {
  const html = readFileSync(path, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 1, 'ページの <script> は 1 つのはず');
  const calcs = {};
  const dash = {
    calc: (name, def) => {
      calcs[name] = def;
    },
    draw: () => {},
    onData: () => {},
    data: () => ({ status: 'loading' }),
  };
  const ctx = { window: {}, dash };
  vm.runInNewContext(scripts[0], ctx, { filename: path });
  assert.equal(typeof ctx.window.qdFindings, 'function', 'window.qdFindings が無い');
  assert.ok(calcs.findings && calcs.verdict, 'dash.calc の findings・verdict が無い');
  return calcs;
}

const calcs = loadPage(htmlPath);
// vm の中で作った配列・オブジェクトは別の realm なので、比べる前に普通の値にする
const plain = (v) => JSON.parse(JSON.stringify(v));
const findings = (cases, stg = [], blockers = []) => plain(calcs.findings.fn(cases, stg, blockers));
const verdict = (cases, stg = [], blockers = []) => plain(calcs.verdict.fn(cases, stg, blockers))[0];
const kinds = (fs) => fs.map((f) => `${f.kind}:${f.ref}`);

// 入力の例。cases は regression-result.json の rows、Issue は staging-issues.json の rows と同じ形
const c = (id, priority, result, extra = {}) => ({
  id, title: id, priority, risk: '', result, env: 'stg', run_at: '2026-12-20T01:00:00Z', ...extra,
});
const issue = (number, extra = {}) => ({
  number, title: `Issue ${number}`, state: 'open', priority: '', risk: '', blocker: false,
  url: `https://github.com/example/app/issues/${number}`, ...extra,
});
const allPassed = [c('AUTH-001', 'P1', 'passed'), c('AUTH-002', 'P2', 'passed'), c('AUTH-003', 'P3', 'passed')];

test('全件 passed・Issue なし → Go（案）', () => {
  const v = verdict(allPassed);
  assert.equal(v.verdict, 'Go（案）');
  assert.deepEqual([v.blocker, v.judge, v.unconfirmed, v.note], [0, 0, 0, 0]);
  assert.deepEqual(findings(allPassed), []);
});

test('P1 の failed → No-Go（ブロッカー）', () => {
  const cases = [...allPassed, c('AUTH-009', 'P1', 'failed')];
  assert.equal(verdict(cases).verdict, 'No-Go');
  assert.deepEqual(kinds(findings(cases)), ['blocker:AUTH-009']);
});

for (const result of ['not_run', 'skipped', 'manual']) {
  test(`P1 の ${result} → 判断待ち（未確認）`, () => {
    const cases = [...allPassed, c('AUTH-009', 'P1', result)];
    assert.equal(verdict(cases).verdict, '判断待ち');
    assert.deepEqual(kinds(findings(cases)), ['unconfirmed:AUTH-009']);
  });
}

test('P2・P3 の not_run・manual は判定に効かない', () => {
  const cases = [...allPassed, c('AUTH-010', 'P2', 'manual'), c('AUTH-011', 'P3', 'not_run')];
  assert.equal(verdict(cases).verdict, 'Go（案）');
});

// #98 の穴 1: 結果が 0 件だと何も数えずに Go になっていた
test('#98 の穴 1: 結果が 0 件 → 判断待ち（未確認）', () => {
  const v = verdict([]);
  assert.equal(v.verdict, '判断待ち');
  assert.deepEqual(kinds(findings([])), ['unconfirmed:結果']);
});

test('結果が 0 件でも、blocker の Issue が開いていれば No-Go', () => {
  assert.equal(verdict([], [], [issue(1, { blocker: true })]).verdict, 'No-Go');
});

test('ステージング以外の結果が混ざる → 判断待ち（未確認）', () => {
  const mixed = [...allPassed, c('AUTH-004', 'P2', 'passed', { env: 'local' })];
  assert.equal(verdict(mixed).verdict, '判断待ち');
  assert.deepEqual(kinds(findings(mixed)), ['unconfirmed:結果の環境']);
  const prod = allPassed.map((x) => ({ ...x, env: 'prod' }));
  assert.equal(verdict(prod).verdict, '判断待ち');
  const noEnv = allPassed.map((x) => ({ ...x, env: '' }));
  assert.equal(verdict(noEnv).verdict, '判断待ち');
});

test('blocker の Issue が開いている → No-Go。閉じていれば効かない', () => {
  const b = issue(20, { blocker: true });
  assert.equal(verdict(allPassed, [], [b]).verdict, 'No-Go');
  assert.equal(verdict(allPassed, [], [{ ...b, state: 'closed' }]).verdict, 'Go（案）');
});

test('blocker の JSON と found-in-stg の両方にある Issue は 1 件と数える', () => {
  const b = issue(20, { blocker: true });
  const v = verdict(allPassed, [b], [b]);
  assert.equal(v.verdict, 'No-Go');
  assert.equal(v.blocker, 1);
  assert.equal(v.judge, 0);
});

// #98 の穴 2: stg_issues で blocker: true の Issue を飛ばしていたので、blockers の JSON に無いと数えなかった
for (const flag of [true, 'true']) {
  test(`#98 の穴 2: blocker の JSON に無くても stg_issues の blocker（${JSON.stringify(flag)}）が開いている → No-Go`, () => {
    const fs = findings(allPassed, [issue(30, { blocker: flag })], []);
    assert.deepEqual(kinds(fs), ['blocker:#30']);
    assert.equal(verdict(allPassed, [issue(30, { blocker: flag })], []).verdict, 'No-Go');
  });
}

test('found-in-stg の未解決で blocker の判定がまだ → 判断待ち（要判断）。閉じていれば効かない', () => {
  assert.equal(verdict(allPassed, [issue(31)]).verdict, '判断待ち');
  assert.deepEqual(kinds(findings(allPassed, [issue(31)])), ['judge:#31']);
  assert.equal(verdict(allPassed, [issue(31, { state: 'closed' })]).verdict, 'Go（案）');
});

test('flaky だけ → Go（案）（参考に残す）', () => {
  const cases = [c('AUTH-001', 'P1', 'flaky'), c('AUTH-002', 'P2', 'passed')];
  const v = verdict(cases);
  assert.equal(v.verdict, 'Go（案）');
  assert.equal(v.note, 1);
  assert.deepEqual(kinds(findings(cases)), ['note:AUTH-001']);
});

test('P2 の failed → 判断待ち（要判断）', () => {
  const cases = [...allPassed, c('AUTH-012', 'P2', 'failed')];
  assert.equal(verdict(cases).verdict, '判断待ち');
  assert.deepEqual(kinds(findings(cases)), ['judge:AUTH-012']);
});

test('P3 の failed は参考。ただし R1 なら要判断', () => {
  assert.equal(verdict([...allPassed, c('AUTH-013', 'P3', 'failed', { risk: 'R2' })]).verdict, 'Go（案）');
  const r1 = [...allPassed, c('AUTH-013', 'P3', 'failed', { risk: 'R1' })];
  assert.equal(verdict(r1).verdict, '判断待ち');
  assert.deepEqual(kinds(findings(r1)), ['judge:AUTH-013']);
});

// #98 の穴 3: 優先度が空（P1〜P3 以外）の NG を P3 扱いにして参考に落とし、未知の result は数えていなかった
for (const priority of ['', undefined, 'P0']) {
  test(`#98 の穴 3: 優先度が ${JSON.stringify(priority)} のケースの failed → 判断待ち（要判断）`, () => {
    const cases = [...allPassed, c('ART-999', priority, 'failed')];
    assert.equal(verdict(cases).verdict, '判断待ち');
    assert.deepEqual(kinds(findings(cases)), ['judge:ART-999']);
  });
}

test('#98 の穴 3: 結果が未知の値 → 判断待ち（未確認）', () => {
  for (const result of ['timedOut', '', undefined]) {
    const cases = [...allPassed, c('AUTH-014', 'P3', result)];
    assert.equal(verdict(cases).verdict, '判断待ち', String(result));
    assert.deepEqual(kinds(findings(cases)), ['unconfirmed:AUTH-014']);
  }
});

test('並びはブロッカー → 要判断 → 未確認 → 参考、同じ区分の中は対象の順', () => {
  const cases = [
    c('AUTH-005', 'P1', 'flaky'),
    c('AUTH-004', 'P1', 'not_run'),
    c('AUTH-003', 'P2', 'failed'),
    c('AUTH-002', 'P1', 'failed'),
    c('AUTH-001', 'P1', 'failed'),
  ];
  const fs = findings(cases, [issue(40)], [issue(41, { blocker: true })]);
  assert.deepEqual(kinds(fs), [
    'blocker:#41', 'blocker:AUTH-001', 'blocker:AUTH-002',
    'judge:#40', 'judge:AUTH-003',
    'unconfirmed:AUTH-004',
    'note:AUTH-005',
  ]);
  assert.deepEqual([...new Set(fs.map((f) => f.kind_label))], ['ブロッカー', '要判断', '未確認', '参考']);
});

test('verdict の件数: 自動テストの OK は manual を除いた中の passed', () => {
  const cases = [...allPassed, c('AUTH-010', 'P2', 'manual'), c('AUTH-011', 'P2', 'not_run'), c('AUTH-012', 'P3', 'failed')];
  const v = verdict(cases);
  assert.equal(v.auto_total, 5);
  assert.equal(v.auto_passed, 3);
  assert.equal(v.note, 1);
});
