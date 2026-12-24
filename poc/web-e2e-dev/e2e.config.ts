import type { E2EConfig } from 'e2e';
import { web } from '@e2e-dev/web';

export default {
  // サーバーレス（Vercel）のコールドスタートを考えて、Playwright 版（timeout 60 秒・expect 10 秒）にそろえる
  timeout: 60_000,
  assertionTimeout: 10_000,
  targets: [{
    engine: web(),
    app: {
      url: process.env.APP_URL ?? 'http://localhost:3000',
      // Or let the runner start the dev server:
      // command: { executable: 'npm', args: ['run', 'dev'] },
    },
  }],
} satisfies E2EConfig;
