# Local release checks

The tests use disposable MongoDB replica sets and synthetic identities. No production connection or financial record was used.

| Check | Result |
| --- | --- |
| Backend ESLint and Vitest | Passed, 29 tests in eight files with two workers, 39.34 seconds |
| Frontend ESLint, route inventory, QA build, production webpack build | Passed |
| Shopkeeper Chrome audit | 1 passed in 35.2 seconds |
| Main Chrome suite | 17 passed in 1.7 minutes |
| Isolated volume benchmark | Baseline and optimized runs passed, [measurements](PERFORMANCE_COMPARISON.md) |
| TLS | Temporary trusted localhost certificate, secure login and authenticated read, rejected foreign origin, live and ready checks including unavailable database |
| Security | [Six roles](SECURITY_AUDIT.md), expiry, owner isolation, malformed input, request throttling and synthetic history regression passed. Actual Git history unavailable |
| Backup | Encrypted replica verified and restored into a fresh database, 57 documents across 15 collections, session exclusion, wrong-key rejection, retention selection, archive age, mocked alerts and unit configuration checks passed |
| Operational infrastructure | Linux units, actual webhook delivery, external uptime, proxy deployment and production-sized disaster recovery unverified |

## Release rerun

- A combined run timed out during offline configuration process startup. The final check allows 60 seconds total, imposes a 10-second limit per invocation and verifies malformed origin handling without revealing its value. All checks passed. The local production preflight uses synthetic configuration only.
- The first browser run filled the name on the outgoing quotation page during navigation. The test now waits for the Contact heading and verifies the submission confirmation. A local proxy connection reset appeared during the passing rerun. Its origin was not established. Repeat network monitoring on hosted staging.
- New controls include independent inquiry throttling, origin validation before body parsing and restricted browser connections. Both runtime package audits reported zero known vulnerabilities. The strict Git scanner deliberately failed because this workspace lacks repository metadata.
- The six-person mixed load test and the existing shopkeeper workflow use separate disposable datasets. [Mixed load results](PERFORMANCE_COMPARISON.md) and dashboard evidence after [purchase](screenshots/audit/dashboard-purchase.png), [sale](screenshots/audit/dashboard-sale.png) and [settlement](screenshots/audit/dashboard-settled.png) are available.
- Linux services and proxy rules were reviewed as templates. No hosted server, physical printer, external alert receiver or off-site storage was tested.

## Business results in rupees

Opening cash 100,000. Purchasing 100 at 1,000 and paying 60,000 left 40,000 due. Selling 20 at 1,500 and collecting 20,000 left 10,000 due. Stock was 80 valued at 80,000. Gross profit was 10,000 and the 2,000 expense left 8,000. After settlement both balances were zero. Cashbook and trial balance cash were 28,000. The reconciliation suite also exercised PDF and spreadsheet exports.

Material sent 100 m less 70 m returned and 5 m wasted left 25 m in custody valued at 250. Charges of 5,000 less payment of 3,000 left 2,000 payable. Combined cash was 25,000, inventory 80,700 and profit 2,950 after processing and waste.

Other passing cases include product uniqueness and archiving, basket discounts, advances, returns, allocations, duplicate rejection, insufficient stock, forced transaction failure and rollback. Two staff contending for limited stock produced one success and one conflict. The suite also exercised concurrent settlement and material handling. The injected 500 and simulated alert messages are expected test events.

## Browser evidence

Public widths were 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels. See the [desktop catalog](screenshots/verified/catalog-1440.png), [mobile catalog](screenshots/verified/catalog-375.png), [tablet network failure](screenshots/audit/catalog-retry-tablet.png), [refreshed dashboard](screenshots/audit/refreshed-tablet.png), [shop audit](screenshots/audit/) and [page captures](screenshots/verified/). Chrome exercised retry after one failed request, invalid login input, access-cookie loss and refresh, then loss of both cookies. Database session expiry was tested separately by API. Coverage varies by page and role.

## Generated documents

PDF inspection included text bounds and final totals. A4 width was 595.28 points and thermal width was 226.77 points.

| Document | A4 | 80 mm | Amount |
| --- | --- | --- | --- |
| Invoice | [1 page](samples/sale-a4.pdf) | [1 page](samples/sale-80mm.pdf) | 10,500 |
| Collection | [1 page](samples/collection-a4.pdf) | [1 page](samples/collection-80mm.pdf) | 5,500 |
| Supplier payment | [1 page](samples/payment-a4.pdf) | [1 page](samples/payment-80mm.pdf) | 5,000 |
| 40 long item names | [4 pages](samples/long-a4.pdf) | [6 pages](samples/long-80mm.pdf) | 4,000 total, 3,000 paid, 1,000 balance |

Print at actual size on shop hardware before sign-off. Verify driver margins, wrapping, page breaks, legibility and thermal cutting. No physical printer was tested.
