# Capability matrix

Profiles are read free from TikTok's public account page (`/@username`), with ScrapeCreators, a third-party paid API for public data, as the fallback and as the source of everything else. The page is undocumented, so TikTok can change or block it at any time: `/admin` counts successes and failures. TikTok's robots.txt disallows `/embed/@` and `/search/user`, so those are not used, and free video lists and name search are not offered. TikTok's own Display API only covers accounts that sign in, so it cannot serve arbitrary usernames. ScrapeCreators' terms were checked through a search summary only: read https://scrapecreators.com/terms yourself before going live. It is a third party, so TikTok can break or contest this source at any time.

Cost: 1 credit is about $0.0019 ($47 for 25,000). Results are reused for 6 hours, regions for 30 days.

| Feature | Required data | Source | Authorization | Cost | Status | Limitations |
|---|---|---|---|---|---|---|
| Scan, account region | Public profile, region | TikTok page; ScrapeCreators for the region | API key for the region | 0-1 credit (2 if the page fails) | Built, tested | Region is the provider's value; not location or nationality |
| Advanced and engagement analysis | Recent public videos | ScrapeCreators | API key | 1-2 credits | Built, tested | One page of recent videos; at least 5 |
| VITO Score | Videos, own snapshots | ScrapeCreators | API key | 1-2 credits | Built, tested | Growth needs 7 monitored days; audience part always unavailable |
| Comparison | Two profiles and video lists | ScrapeCreators | API key | 2-4 credits | Built, tested | Growth only for accounts the user monitors |
| Marketing value | Median views, engagement | Own formula | None | 1-2 credits | Built, tested | Assumed CPM, not market data; no content category |
| Watchlist, growth | Daily public profile | TikTok page, then ScrapeCreators | None | Free (1 credit a day if the page fails) | Built, tested | 1,000+ followers and public only; a rename shows as "gone", without the new name |
| Video, photo and music download, post stats | One public post | ScrapeCreators | API key | 1 credit | Built, tested with fakes | Telegram loads files up to 20 MB; larger ones become a temporary link. Photo posts and short links not yet seen live |
| Search by name | Public user search | ScrapeCreators | API key | 1 credit | Built, tested | 8 results; never by phone or email |
| Followers and following lists | First public page | ScrapeCreators | API key | 1-2 credits | Built, tested | 15 entries; public accounts with 1,000+ followers only |
| Stories, account level | - | None verified | - | - | Not built | Not sold |
| Stars payments, plans, purchases, refunds | Telegram payments | Bot API | Bot token | None | Built, tested with a fake Telegram | **No real or test-server payment made yet.** Off by default |
| Referrals, owner dashboard, alerts, CSV export | Own database | D1 | Owner ID | None | Built, tested | Lives inside Telegram, not on a website |
| Identity protection | Two profiles | User's own review | None | As a scan | Guide, comparison and report helper | No automatic search for look-alikes; not sold |
| Audience quality | Follower sample or creator analytics | None licensed | Creator consent | - | Off | Not sold |
| AI advisor | AI model | None connected | API key, spending approval | Per request | Not built | Not sold |
| PDF reports, image cards | Renderer with Arabic shaping | None connected | Paid hosting or a service | Per file | Not built | Expected to exceed the Free plan's 10 ms CPU |
| TikTok LIVE analytics, LIVE alerts | LIVE data | None verified | Creator export | - | Not built | Not sold |

Also not built: promotional codes (change prices with `/set` instead), an in-bot ticket system (support goes to a Telegram username), priority processing for VIP and BUSINESS, and custom logos. The plan pages do not promise any of these.
