# 情報源（セキュリティ）

`scripts/fetch-security-news.py` はこのファイルの表・キーワード・パッケージを読んで、ニュースを取ってくる（[#126](https://github.com/Hashimoto-Noriaki/qa-automation/issues/126)）。情報源を足す・止めるときは、スクリプトではなくこのファイルを直す。

- 形式: `rdf`（RSS 1.0）/ `rss`（RSS 2.0）/ `atom` / `kev`（CISA の KEV の JSON）/ `ghsa`（GitHub Advisory Database の API。`フィード` の列に ecosystem を書く）/ `手で`（スクリプトでは取らない。月ごとのまとめのときに開く）
- 絞り込み: `すべて`（全件を下書きに載せる。件数が少なく、どれも読む価値があるもの）/ `キーワード`（下の「キーワード」に当たるものだけ載せる）/ `パッケージ`（`ghsa` だけ。下の「パッケージ」に当たる勧告だけ載せる）/ `URL: <文字列>`（記事の URL にその文字列を含むものだけ載せる）
- 状態: `使う` / `休止`（見なくなったら行を残して休止にする。スクリプトは `使う` の行だけを読む）
- 確認: フィードを開いて確かめた日（`YYYY-MM-DD` / `URL 変更` / `更新が止まっている`）

## 日本

| 情報源 | URL | フィード | 形式 | 絞り込み | なぜ見るか | 状態 | 確認 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| IPA 重要なセキュリティ情報 | <https://www.ipa.go.jp/security/security-alert/> | <https://www.ipa.go.jp/security/rss/alert.rdf> | rdf | すべて | 国内で広く使われる製品の緊急の対策情報・注意喚起 | 使う | 2026-12-27 |
| JPCERT/CC 注意喚起・Weekly Report | <https://www.jpcert.or.jp/> | <https://www.jpcert.or.jp/rss/jpcert.rdf> | rdf | すべて | 注意喚起と週ごとのまとめ。国内で実際に悪用されている脆弱性が分かる | 使う | 2026-12-27 |
| JVN（新着・更新） | <https://jvn.jp/> | <https://jvn.jp/rss/jvn.rdf> | rdf | キーワード | 国内の脆弱性の公表。件数が多いのでキーワードで絞る | 使う | 2026-12-27 |

## 海外

| 情報源 | URL | フィード | 形式 | 絞り込み | なぜ見るか | 状態 | 確認 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| GitHub Advisory Database（npm） | <https://github.com/advisories?query=ecosystem%3Anpm> | npm | ghsa | パッケージ | アプリと e2e が使う npm のパッケージの勧告。当たったら lock のバージョンと突き合わせて `next-article-share-app/security.md` に書く | 使う | 2026-12-27 |
| GitHub Advisory Database（GitHub Actions） | <https://github.com/advisories?query=ecosystem%3Aactions> | actions | ghsa | パッケージ | このリポジトリとアプリのワークフローが使う Action の勧告 | 使う | 2026-12-27 |
| CISA KEV（悪用が確認された脆弱性） | <https://www.cisa.gov/known-exploited-vulnerabilities-catalog> | <https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json> | kev | キーワード | 実際に悪用されている脆弱性。優先度を上げる根拠になる | 使う | 2026-12-27 |
| Node.js の脆弱性の報告 | <https://nodejs.org/en/blog/vulnerability> | <https://nodejs.org/en/feed/vulnerability.xml> | rss | すべて | アプリ・e2e・CI が動く Node.js のセキュリティリリース | 使う | 2026-12-27 |
| Next.js のブログ | <https://nextjs.org/blog> | <https://nextjs.org/feed.xml> | rss | すべて | セキュリティリリースの解説はここに出る（月に数件なので全件見る） | 使う | 2026-12-27 |
| GitHub Blog（Security） | <https://github.blog/security/> | <https://blog.github.com/feed/> | rss | URL: `/security/` | npm・GitHub Actions のサプライチェーンの対策の変更・GitHub のセキュリティの事故の報告。Security のフィード（`github.blog/security/feed/`）は全記事のフィードに転送されるので、全記事のフィードを URL で絞る | 使う | 2026-12-27 |
| The Hacker News | <https://thehackernews.com/> | <https://feeds.feedburner.com/TheHackersNews> | rss | キーワード | セキュリティのニュース全般。件数が多いのでキーワードで絞る | 使う | 2026-12-27 |
| BleepingComputer | <https://www.bleepingcomputer.com/> | <https://www.bleepingcomputer.com/feed/> | rss | キーワード | 同上 | 使う | 2026-12-27 |
| Vercel のセキュリティの告知 | <https://vercel.com/changelog> | - | 手で | - | ホスティングの勧告。changelog のフィードは件数が多くセキュリティ以外が大半なので、月ごとのまとめのときに開く | 使う | 未確認 |

## キーワード

`キーワード` で絞る情報源で、タイトル・要約（KEV はベンダー・製品の名前）にこれが含まれるものを下書きに載せる。大文字と小文字は区別しない。アプリ・このリポジトリが使う技術（`next-article-share-app/README.md` の表）が変わったら直す。

- `Next.js`
- `nextjs`
- `React`
- `Node.js`
- `npm`
- `Prisma`
- `Auth.js`
- `next-auth`
- `NextAuth`
- `Zod`
- `Vercel`
- `Neon`
- `PostgreSQL`
- `Cloudinary`
- `Playwright`
- `Chrome`
- `Chromium`
- `GitHub Actions`
- `Docker`
- `サプライチェーン`
- `supply chain`

## パッケージ

`ghsa` の情報源で、勧告の対象のパッケージの名前がこれと一致するものを下書きに載せる（前方一致ではなく完全一致）。npm はアプリの `package-lock.json` の主なパッケージと、このリポジトリの Playwright、Actions はこのリポジトリとアプリのワークフローが使う Action。

- `next`
- `react`
- `react-dom`
- `next-auth`
- `@auth/core`
- `@auth/prisma-adapter`
- `prisma`
- `@prisma/client`
- `@prisma/adapter-pg`
- `zod`
- `cloudinary`
- `react-markdown`
- `cookies-next`
- `playwright`
- `@playwright/test`
- `eslint`
- `prettier`
- `typescript-eslint`
- `actions/checkout`
- `actions/setup-node`
- `actions/upload-artifact`
- `anthropics/claude-code-action`
