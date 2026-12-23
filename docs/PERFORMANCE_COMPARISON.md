# Local performance comparison

[Baseline](volume-before.json) and [optimized run](volume-comparison.json) used disposable MongoDB replica sets, a Next QA build and Chrome on the same Windows host. The synthetic fixture includes 1,000 SKUs, 1,000 customers, 100 suppliers and 20,000 vouchers split evenly between purchases and sales. The benchmark checks inventory count and gross profit.

| Local timing in milliseconds | Before | After |
| --- | ---: | ---: |
| Home visible median | 501 | 159 |
| Dashboard visible median | 1419 | 568 |
| Serial dashboard API median | 492 | 52 |
| Serial reports API median | 255 | 36 |
| Serial inventory API median | 52 | 35 |
| Serial public products API median | 26 | 25 |
| Mixed reads p50 / p95 | 301 / 1553 | 146 / 243 |
| Dashboard p50 / p95 | 1313 / 1616 | 168 / 252 |
| Reports p50 / p95 | 769 / 1071 | 141 / 222 |
| Inventory p50 / p95 | 153 / 239 | 163 / 255 |
| Public products p50 / p95 | 103 / 214 | 99 / 151 |
| Identity p50 / p95 | 73 / 170 | 108 / 133 |

Seven navigations per page include the first visit. Timings use visible content, image readiness and the dashboard chart where applicable. Five serial reads per endpoint precede a burst of 12 readers sharing a browser context, ten requests each. All 120 reads succeeded in both runs. Elapsed time fell from 6.87 to 1.53 seconds, about 17.5 to 78.5 requests per second. Inventory p95 increased 16 ms and identity median increased 35 ms. Repeat with concurrent writes and multiple accounts on staging before sizing infrastructure.

The first baseline image request took 947 ms. A cold image transformation, repeated full-ledger aggregation and rendering many cards can dominate smaller transfers. These samples cannot establish a single cause for the earlier slowdown. The store renders six home cards and progressively reveals catalog items in groups of twelve within the existing API limit. Backend changes include lean reads, parallel dashboard lookups, targeted indexes and reuse of unfiltered aggregate work for up to 30 seconds. Each reuse checks the primary voucher count against the append-only ledger. Filtered reports bypass reuse. Restart workers after any out-of-band repair or restore that might preserve counts.

Run ATH_VOLUME=1 with npx playwright test performance.spec.js in frontend after the QA build. Preserve the comparison files before benchmarking again. Local short bursts do not establish peak production capacity, network latency, failover behavior or sustained write throughput.

A [repeat run](volume-after.json) also passed the six-to-eighteen product expansion check and 120 reads in 1.254 seconds. Home and dashboard medians were 409 and 612 ms. Mixed p95 was 178 ms and inventory p95 was 188 ms. The spread between runs warrants repeated staging measurements.

## Mixed staff workload

The [release load test](../backend/tests/release-load.test.js) uses a fresh disposable replica set. It starts with 20,000 vouchers and authenticates two salespeople, two managers and two accountants. In each of ten rounds, two sales and two purchases target one SKU while the accountants read the dashboard and reports. All 60 requests succeeded in the standalone benchmark. Response time p95 was 714 ms, including application and local database time. Login and fixture creation are excluded. An overlapping build and test run measured 758 ms.

All 40 writes produced matching vouchers, movements and due records. The SKU finished with 10 units worth Rs. 10,000, unchanged after equal purchases and sales. Both reports reconciled to gross profit of Rs. 10,010,000 with a zero trial-balance difference. This short local test does not establish sustained capacity, external network performance or production concurrency limits.
