# Methodology

Code: `src/analytics.ts`. The benchmarks are our own assumptions, not industry statistics.

- **Sample:** the recent public videos the provider returns. Fewer than 5, or no views at all, gives "insufficient data" and nothing is charged.
- **Engagement by views:** (likes + comments + shares) / views. **By followers:** average of the same actions / followers.
- **Pace:** median days between posts. **Regularity:** 100 minus the median deviation from that pace, as a percentage of it.
- **Trend:** median views of the newer half against the older half; needs 8 videos.
- **Best time:** the six-hour UTC block with the best median views; needs 12 videos and at least 3 in each of two blocks. It describes the sample and proves no cause.

## VITO Score

| Part | Weight | 0 points | 100 points |
|---|---|---|---|
| Engagement by views | 30% | 0% | 10% |
| Follower growth per 30 days | 25% | 0% | 10% |
| Median views / followers | 20% | 0% | 30% |
| Consistency (60% pace, 40% regularity) | 15% | every 21 days | every 2 days |
| Audience quality | 10% | no data source | no data source |

Values in between are linear. Missing parts are left out and the rest re-weighted. Below 60% coverage no score is shown. Without monitoring the coverage is 65%.

## Marketing value

Median views / 1,000 × assumed CPM ($3 / $8 / $15) × engagement factor (engagement / 5%, limited to 0.6-1.6). Change the CPM with `/set cpm.mid 10`.
