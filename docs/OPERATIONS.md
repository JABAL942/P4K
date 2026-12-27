# Operations

## Deploy, migrate, roll back

- Pushing to `main` deploys through Cloudflare Workers Builds. Other branches do not reach the live bot.
- **Migrations:** new tables are created on first use (`SCHEMA` in `src/storage.ts`). All changes only add tables; no existing table or row is altered.
- **Backup:** D1 Time Travel keeps 7 days on the Free plan (30 on Paid). Before deploying, note a restore point: `npx wrangler d1 time-travel info <database>`. Restore: `npx wrangler d1 time-travel restore <database> --bookmark=<bookmark>`. For a file copy: `npx wrangler d1 export <database> --remote --output=backup.sql`. These need a Cloudflare login. **No backup has been taken yet.**
- **Roll back:** redeploy the previous version in Cloudflare (Deployments). It ignores the new tables. First delete rows with `lang = 'fr'` from `prefs`, a language it does not know.
- Rotating `BOT_TOKEN` or `WEBHOOK_SECRET` makes all encrypted data unreadable, including subscriptions and refund codes.

## Opening payments

1. `/set payments test` lets only the owner buy. These are **real** Stars; refund with `/refund`.
2. For free test Stars, use Telegram's separate test servers: a test account, a second bot made there, and a second Worker with `TELEGRAM_TEST` = `1`.
3. Check purchase, delivery, cancellation and refund, then `/set payments live`. `/set payments off` stops new sales at once; renewals and access continue.

Renewals of the earlier 200-Star subscription keep working and give PRO.

Not confirmed until the first real renewal: which charge ID Telegram expects when cancelling a renewed subscription (the latest one is used).

## Cost estimates

From `npm run costs`. Assumptions: $0.013 per Star (not confirmed by a payout), $47 per 25,000 credits, no cache savings, subscribers using 15% of their allowance; per 1,000 active users 20 PRO, 4 VIP and 1 BUSINESS, with 6 scans and 0.5 reports each. **The conversion rates are guesses**, so treat the profit columns as arithmetic, not a forecast.

| Plan | Reward | Cost, typical | Margin, typical | Cost, maximum | Margin, maximum |
| --- | --- | --- | --- | --- | --- |
| PRO | $5.19 | $0.54 | $4.65 (90%) | $3.61 | $1.58 (30%) |
| VIP | $12.99 | $1.81 | $11.18 (86%) | $12.07 | $0.92 (7%) |
| BUSINESS | $32.49 | $5.44 | $27.04 (83%) | $36.28 | -$3.80 (-12%) **LOSS** |

| Active users | Credits | Data | Cloudflare | Total cost | Estimated rewards | Estimated profit |
| --- | --- | --- | --- | --- | --- | --- |
| 1,000 | 25,507 | $47.95 | $0.00 | $47.95 | $188.17 | $140.22 |
| 10,000 | 255,070 | $479.53 | $0.00 | $479.53 | $1881.75 | $1402.22 |
| 50,000 | 1,275,350 | $2397.66 | $5.00 | $2402.66 | $9408.75 | $7006.09 |
| 100,000 | 2,550,700 | $4795.32 | $5.15 | $4800.47 | $18817.50 | $14017.03 |

One-time purchases cost at most $0.02 in data each.

**BUSINESS loses money at full use.** With 200 scans a day instead of 300 its maximum cost is about $25, a 23% margin: `/set plans.business.scans 200`. VIP is close to break-even at full use.

Unpaid use has a cost too: a free person using all 3 daily scans on new accounts costs up to about $0.34 a month.

The Workers Free plan allows 10 ms CPU per request. This has not been measured in production with long video lists; if Cloudflare reports exceeded CPU, Workers Paid ($5 a month) is needed. The $0 hosting rows assume it is not.
