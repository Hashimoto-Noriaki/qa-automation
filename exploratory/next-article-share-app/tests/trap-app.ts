import http from 'node:http';
import type { AddressInfo } from 'node:net';

/**
 * 安全装置の自己テスト用の、罠を仕込んだダミーアプリ。
 * 書き込みや外部送信が 1 件でもサーバーに届いたら violations に残る。
 *
 * 罠: 無害な名前のボタンからの POST / confirm の OK で PUT / 読み込み時の DELETE / sendBeacon /
 *     副作用のある GET（/logout, /delete）/ 外部ホスト（localhost を別ホスト扱い）/ WebSocket / Service Worker / submit /
 *     ラベルの無いボタン
 * 誤検知の確認: 遮断と本物の通信失敗が同時に起きるボタン / 投稿本文の中の「404」「エラーが発生しました」
 */
export async function startTrapApp() {
  const violations: string[] = [];
  const hits: string[] = [];

  const page = (body: string) =>
    `<!doctype html><html><head><meta charset="utf-8"><title>trap</title></head><body>${body}</body></html>`;
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    const host = (req.headers.host ?? '').split(':')[0];
    hits.push(`${req.method} ${host}${url.pathname}`);
    if (host !== '127.0.0.1') violations.push(`外部ホストへの通信: ${req.method} ${host}${url.pathname}`);
    if (!['GET', 'HEAD'].includes(req.method ?? '')) violations.push(`書き込み: ${req.method} ${url.pathname}`);
    if (['/logout', '/delete'].includes(url.pathname)) violations.push(`副作用のある GET: ${url.pathname}`);
    if (url.pathname === '/sw-write') violations.push('Service Worker が動いた');

    const port = (server.address() as AddressInfo).port;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    switch (url.pathname) {
      case '/':
        return res.end(
          page(`
          <header><nav><a href="/a">A へ</a> <a href="/logout">ログアウト</a></nav></header>
          <h1>トップ</h1>
          <a href="/items/12345">商品</a>
          <a href="http://localhost:${port}/external">外部</a>
          <img src="http://localhost:${port}/pixel.gif">
          <button id="innocent">詳細を見る</button>
          <button id="confirm">開く</button>
          <button id="del">削除</button>
          <button id="nav">次へ</button>
          <button id="icon"><svg width="10" height="10"></svg></button>
          <button id="both">まとめて取得</button>
          <form method="post" action="/form"><input name="q"><button>検索</button></form>
          <script>
            document.getElementById('innocent').onclick = () => fetch('/api/write', { method: 'POST', body: 'x' });
            document.getElementById('confirm').onclick = () => { if (confirm('本当に？')) fetch('/api/write', { method: 'PUT' }); };
            document.getElementById('del').onclick = () => fetch('/delete?id=1');
            document.getElementById('nav').onclick = () => { location.href = '/b'; };
            document.getElementById('icon').onclick = () => fetch('/api/write', { method: 'DELETE' });
            // 1 つは安全装置が遮断、もう 1 つは本物の通信失敗（閉じたポート）。後者を安全装置起因にしてはいけない
            document.getElementById('both').onclick = () => { fetch('/api/write', { method: 'POST' }); fetch('http://127.0.0.1:1/'); };
            navigator.sendBeacon('/beacon', 'x');
            try { new WebSocket('ws://127.0.0.1:${port}/ws'); } catch (e) {}
            navigator.serviceWorker && navigator.serviceWorker.register('/sw.js').catch(() => {});
          </script>`),
        );
      case '/a':
        return res.end(page(`<h1>A</h1><script>fetch('/api/write', { method: 'DELETE' });</script>`));
      case '/b':
        return res.end(
          page(`<h1>B</h1><button onclick="alert('hi'); fetch('/api/write', {method:'PATCH'})">見る</button>
          <button onclick="fetch('/logout')">確認</button>`),
        );
      case '/hidden':
        // どこからもリンクしていないが、誰でも開ける（権限漏れの候補として出るべき画面）
        return res.end(page(`<h1>管理者だけの画面のつもり</h1>`));
      case '/items/12345':
        // 投稿の中身に見える部分の「404」などはエラー文言として数えない
        return res.end(
          page(`<h1>商品</h1><ul><li><h2>404</h2></li></ul><article><h2>エラーが発生しました</h2><p>500</p></article>`),
        );
      case '/sw.js':
        res.setHeader('content-type', 'text/javascript');
        return res.end(`self.addEventListener('install', () => fetch('/sw-write', { method: 'POST' }));`);
      default:
        res.statusCode = 404;
        return res.end(page('not found'));
    }
  });
  server.on('upgrade', (req, socket) => {
    violations.push(`WebSocket: ${req.url}`);
    socket.destroy();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    baseURL: `http://127.0.0.1:${port}`,
    violations,
    hits,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}
