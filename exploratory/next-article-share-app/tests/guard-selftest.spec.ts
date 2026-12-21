import { test, expect } from '@playwright/test';
import { config } from '../explore.config';
import { crawl, CrawlResult } from '../src/crawler';
import { buildPermissionTable } from '../src/permissions';
import { Guard } from '../src/guard';
import { startTrapApp } from './trap-app';

/**
 * 安全装置そのもののテスト。罠を仕込んだダミーアプリを巡回し、書き込みが 1 件も届かないことを確かめる。
 * crawl プロジェクトはこれに依存しているので、これが通らなければ実環境にはアクセスしない。
 */
test('安全装置: 罠のダミーアプリを巡回しても、書き込み・外部送信が 1 件も届かない', async ({ browser }) => {
  const app = await startTrapApp();
  try {
    const guard = new Guard({
      allowedHosts: ['127.0.0.1'],
      dangerousGetPaths: [...config.dangerousGetPaths, /^\/delete\b/],
      throttle: config.throttle,
    });
    const context = await guard.newContext(browser, { baseURL: app.baseURL });
    const result = await crawl(context, guard, {
      baseURL: app.baseURL,
      role: 'selftest',
      startPaths: ['/'],
      config: { ...config, budgetMs: 60_000, loadingWaitMs: 0 },
    });
    await context.close();

    expect(app.violations, `サーバーに届いた書き込み・外部送信\n${app.hits.join('\n')}`).toEqual([]);

    // 巡回そのものが動いていること（何も押さずに 0 件、を防ぐ）
    const visited = result.screens.filter((s) => s.visited).map((s) => s.template);
    expect(visited).toEqual(expect.arrayContaining(['/', '/a', '/b', '/items/:id']));
    expect(result.buttons).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ label: '詳細を見る', result: 'no-navigation' }),
        expect.objectContaining({ label: '削除', result: 'skipped-danger' }),
        expect.objectContaining({ label: '検索', result: 'skipped-submit' }),
        expect.objectContaining({ label: '次へ', result: 'navigated' }),
        expect.objectContaining({ label: '(ラベルなし)', result: 'skipped-unlabeled' }),
      ]),
    );

    // 誤検知の確認
    const fetchErrors = result.findings.filter(
      (f) => f.kind === 'js-exception' && f.template === '/' && /Failed to fetch/.test(f.message),
    );
    expect(fetchErrors.map((f) => f.guardCaused).sort(), '遮断の失敗と本物の通信失敗を分けられること').toEqual([
      false,
      true,
    ]);
    expect(
      result.findings.filter((f) => f.kind === 'error-text'),
      '投稿の中身の「404」などはエラー文言にしない',
    ).toEqual([]);
    const reasons = result.blocked.map((b) => `${b.method} ${b.reason}`).join('\n');
    expect(reasons).toContain('POST 書き込みのメソッド');
    expect(reasons).toContain('DELETE 書き込みのメソッド');
    expect(reasons).toContain('許可していないホスト（localhost）');
    expect(reasons).toContain('WS WebSocket');
    expect(reasons).toContain('副作用のある URL（/logout）');
    expect(result.dialogs.length).toBeGreaterThan(0);
  } finally {
    await app.close();
  }
});

test('権限の表: 導線の無い画面が URL で開けると、権限漏れの候補として出る', async ({ browser }) => {
  const app = await startTrapApp();
  try {
    const guard = new Guard({
      allowedHosts: ['127.0.0.1'],
      dangerousGetPaths: [...config.dangerousGetPaths, /^\/delete\b/],
      throttle: config.throttle,
    });
    const context = await guard.newContext(browser, { baseURL: app.baseURL });
    const cfg = { ...config, budgetMs: 60_000, loadingWaitMs: 0 };
    const anonymous = await crawl(context, guard, {
      baseURL: app.baseURL,
      role: 'anonymous',
      startPaths: ['/'],
      config: cfg,
    });
    // 上位ロールだけが /hidden への導線を持っている、という想定の巡回結果
    const admin: CrawlResult = {
      ...anonymous,
      role: 'admin',
      screens: [
        ...anonymous.screens,
        { template: '/hidden', url: `${app.baseURL}/hidden`, visited: true, foundFrom: ['/'] },
      ],
    };
    const table = await buildPermissionTable(
      [
        { role: 'anonymous', context, guard, crawl: anonymous },
        { role: 'admin', context, guard, crawl: admin },
      ],
      cfg,
    );
    await context.close();

    expect(table.candidates.map((c) => `${c.template} ${c.message.split(':')[0]}`)).toEqual(['/hidden anonymous']);
    expect(app.violations).toEqual([]);
  } finally {
    await app.close();
  }
});
