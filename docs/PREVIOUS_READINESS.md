# Almadina Tarpal House production readiness

**Classification — Not ready.** The application can be exercised with isolated data. Do not open it to real customers or staff until the credential incident and operational gates below are closed. No external deployment, account changes or production record writes were performed.

## Decision and scores

The previous [audit](FINAL_AUDIT_REPORT.md) described a supervised pilot. This review found credential material in the example environment file. Removing those values protects future copies. It does not revoke prior copies. Readiness is a judgment about release risk, not an average of feature scores. Scores use the prior audit's task, reliability and verification criteria.

| Area | Prior | Now | Evidence and limits |
| --- | ---: | ---: | --- |
| UI and UX | 8 | 8 | Reviewed mobile and desktop captures, removed repeated stock identifiers, improved print hierarchy. Dense dialogs remain. |
| Usability | 8 | 8 | Optional expense and material notes, reset inventory filters, direct receipt downloads. Real shopkeeper observation is pending. |
| Functionality | 8 | 8.5 | Two-user conflicts, restoration, financial checks and multipage documents passed. Damaged goods use stock adjustments and online orders remain requests. |
| Responsiveness | 8 | 8 | Seven widths with Chrome. No physical device or assistive technology certification. |
| Security | 7 | 5 | Access matrix, expiry and origin checks passed. Prior secret exposure is unresolved until rotation and investigation. |
| Code quality | 7 | 7.5 | Separate print and chart components, new tests and generated source inventory. Some trade and catalog components remain large. |
| Production readiness | 6 | 6 | New concurrency, recovery and release evidence is offset by the credential incident and unverified live operations. |

## Release blockers

1. **Critical — credentials.** The former backend example contained database credentials, a signing secret and an admin password. The template now uses local and blank values. A regression test rejects populated credential fields. A targeted workspace check found no further exact copies of the sampled values in inspected project text files. Ignored local configuration, historical commits, shared artifacts and external systems were not cleared or certified. Invalidate all affected credentials and sessions, review access logs and inspect historical copies before release. Their validity was not tested against any external service.
2. **High — recovery and monitoring.** A disposable restore succeeded. Managed backup coverage, separate key custody, off-site retention, automatic execution, alert delivery and recovery time at production volume remain unverified.
3. **High — deployment.** Validate the actual TLS proxy, origin, cookie behavior, IP attribution, database networking, role provisioning, rate limits and rollback in staging. The local test database is a single-node replica set.
4. **Medium — scale and hardware.** Check thermal hardware and long multilingual text, realistic data volumes, history limits, shared rate limiting and multi-terminal latency. Profile production traffic before setting capacity limits.

## Verification summary

| Check | Observed result |
| --- | --- |
| Backend ESLint and Vitest | Passed. 21 tests across five files in the final 22.46 second run |
| Browser workflow from an empty database | Passed. One separate Playwright scenario in 33.3 seconds |
| Main Chrome suite | 11 passed in 54.8 seconds, including the performance probe |
| Frontend ESLint, QA and production builds | Passed. 17 generated static pages and dynamic product detail compiled. Express runs directly under Node. |
| Dependency maintenance | npm audit with development dependencies omitted returned zero advisories for both production trees at check time. The PDF parser is a test-only dependency. |
| Responsive and accessibility checks | 320, 375, 390, 768, 1024, 1440 and 1920 pixels. Page and selected dialog overflow, visible control labels, language, named dialogs, Escape and navigation checked. |
| Print | Six invoice, receipt and voucher combinations parsed. Both 40-line stress documents retained all items and final totals. Four browser print previews captured. |
| Recovery | 57 documents in 15 collections restored and compared to source, with active sessions excluded. Wrong-key rejection passed. |
| CI | Updated workflow includes the isolated shop scenario. No remote CI execution claimed. |

The [inventory](CONTROL_INVENTORY.md) was generated from 16 application routes, 74 versioned API operations, two health probes and 290 JSX control or handler definitions. Repeated and conditional controls are represented by their generating code. The inventory is broader than the executed browser coverage. Individual combinations of every control, role, row, status and failure state were not exhaustively tested.

## Page and action review

All existing page routes were opened in Chrome. Admin areas share /admin. The following distinguishes actions from visual inspection.

| Surface | Evidence |
| --- | --- |
| Home, About, Contact, category section | Hero, navigation, catalog and responsive layout reviewed. Category buttons filter materials. There is no separate category-details route. |
| Products, search and product detail | Search, zero-result recovery, detail view, cart addition and responsive states. |
| Login and registration | Admin authentication, persistence after reload, logout, customer signup and staff denial. |
| Cart and checkout | Quantity changes, totals, address entry and successful order submission. |
| Account, order history, tracking and confirmation | Profile, password form and shared order list rendered. Customer cancellation request exercised. No external shipping integration tested. |
| Custom order, wholesale and quotation | Shared form reviewed and public inquiry submitted. |
| Dashboard | Reload, balances, summaries and single-day presentation. The multi-day chart now loads on demand. Multi-day production history was not profiled. |
| Products and categories | Create product, choose unit and category, edit and archive category, filter, sort, advance and reverse pages after refresh. |
| Customers and suppliers | Create both, display and download statements, verify settled amounts and separate advance from processing debt. |
| Sales | Credit invoice, discounted multi-item walk-in sale, invalid quantity, close and reopen, return, invoice download, A4 preview and thermal file. |
| Purchases | Quantity and unit cost, credit purchase, supplier payment, purchase return and print preview. |
| Cash Received and Payments Made | Partial, final and advance postings. Browser downloads for customer receipts and supplier vouchers. |
| Stock and warehouses | Create warehouse, open inventory, inspect movements and stock dialogs. Tab changes now clear unrelated filters. |
| Material Sent & Received | Dispatch, partial return, wastage, service fee and part payment. Notes are optional with a default description. |
| Expenses and cashbook | Rent, opening cash, closing balance and both export formats. Transfer tested through API. |
| Reports | Gross and net figures, trial balance and report navigation. API tests checked PDF signatures and Excel workbooks across all eight export types. |
| Orders and quotations | Admin listings, incoming requests and cancellation status. Not every staff transition was clicked. |
| Settings and Website Management | Invoice prefix, default warehouse and ordering saved. |
| Users, permissions and audit | Panels opened. Role and session enforcement tested through the API. |

[Desktop 1](screenshots/verified/review-0.png) · [Desktop 2](screenshots/verified/review-1.png) · [Desktop 3](screenshots/verified/review-2.png) · [Mixed](screenshots/verified/review-3.png) · [Mobile 1](screenshots/verified/review-4.png) · [Mobile 2](screenshots/verified/review-5.png) · [Workflow and print screenshots](screenshots/audit/review-0.png)

## Concurrent accounting

Two separate authenticated employees issued parallel requests to Express against one disposable replica set. All checks below used actual transactions.

| Race | Observed outcome |
| --- | --- |
| Two sales of seven units from ten | One created, one conflict. No oversell. |
| Duplicate one-unit basket using the same key | One created, one conflict. |
| Two customer collections of PKR 5,500 | Both committed. The remaining PKR 1,000 was collected once despite a duplicate request. |
| Two supplier payments of PKR 5,000 | Both committed. All invoice dues were zero. |
| Two increases of four units each | Both committed. No lost movement. |
| Two attempts to receive six and waste one against eight | One committed, one conflict. One unit remained pending. |

The unique voucher key rejects replays with HTTP 409. The client must retain the same key when retrying an uncertain request. A new key represents a new instruction. These tests exercised simultaneous API calls, not a sustained load test or network failover.

The race ledger finished with seven units worth PKR 7,000, external material 1,000, wastage 1,000, bank 500 and cash 101,500. Movements matched inventory quantity and value. The count adjustment included one damaged unit. Gross profit was 4,000. The net positive stock variance of 7,000 and wastage of 1,000 produced reported profit of 10,000 in this synthetic stress ledger. Dashboard and report values matched, and debits equaled credits.

The independent shop workflow again reconciled 100 bought at 1,000 and 20 sold at 1,500. Partial balances were 40,000 payable and 10,000 receivable. Settlements left both zero, closing cash 28,000 and 80 pieces worth 80,000. Gross profit was 10,000 and profit after rent was 8,000. A separate roll sent for processing reconciled 100 sent, 70 returned, 5 wasted and 25 pending. A 5,000 charge less 3,000 paid left 2,000 due. Subsequent tests checked separate supplier advances, both returns, discounts, historical restrictions, opening entries, rounding and forced transaction rollback. Damaged stock is a documented count decrease. No damaged-return resale workflow is implied.

## Permissions and security evidence

Eight protected GET endpoints were tested per role. Each row lists permitted reads. Other tested reads returned 403. Settings read access does not grant write access.

| Role | Permitted reads from users, reports, sales, purchases, inventory, job-work, admin/orders and settings |
| --- | --- |
| Super Admin | All eight |
| Manager | All except users |
| Accountant | Reports, sales, purchases, inventory, job-work and settings |
| Salesperson | Sales, inventory, admin/orders and settings |
| Inventory Manager | Inventory, job-work and settings |
| Customer | None |

The six roles also submitted a missing-field expense request. Authorized staff reached validation and other roles were denied. Expired database sessions failed both access and refresh. A customer could neither list nor cancel another customer's test order. CSRF origin rejection, no cross-origin allow header, invalid input types, hidden password hashes, role revocation and authentication throttling were checked. A separate process tested HTTPS-only production origin configuration and Secure, HttpOnly and SameSite cookie options. No live TLS session was tested.

Review covered bcrypt handling, typed request schemas, React text rendering, HTTPS image URL fields, Helmet, request size limits, no-store responses and sanitized configuration errors. There is no general upload endpoint. This review does not certify the absence of XSS or injection flaws. Production logs use request IDs and route templates. A forced rollback generated the expected 500 event. No third-party alert system was contacted.

## Backup and release preparation

The snapshot worker reads a consistent MongoDB snapshot, saves a compressed encrypted archive, validates it before publishing and restores only into a new randomly named database. Restored collection names, document contents and voucher key uniqueness were verified. Session records were excluded. The timer and service pairing, 02:00 UTC schedule, catch-up flag, command and private file mask passed static tests. The test invoked the backup functions locally. The Linux timer was not activated on Windows. The tool is bounded to 64 MiB of serialized application data. Managed recovery remains required for production-scale use.

Follow the [deployment and recovery runbook](DEPLOYMENT_AND_RECOVERY.md) for environment variables, Atlas isolation, HTTPS, logging, alert criteria, manual backup, restore, retention, escalation and rollback. New /health/live and /health/ready routes returned 200 against the isolated database. Readiness includes a database ping.

## Printing

The A4 and 80 mm PDFs include business identity, document references, dates, amounts and applicable allocations. Automated checks inspected page widths, text bounds, expected amounts and continuation totals. Chrome print emulation produced one-page examples for [sales](screenshots/audit/Sales-preview.pdf), [purchases](screenshots/audit/Purchases-preview.pdf), [customer receipts](<screenshots/audit/Cash Received-preview.pdf>) and [supplier payments](<screenshots/audit/Payments Made-preview.pdf>). Browser print and download actions are separate. Print a long invoice, both receipt types and both statements on the actual printer, checking paper width, margins, driver scaling, page feeds, legibility and totals. Physical printer hardware was unavailable.

## Performance evidence

Local Chrome QA build, one browser context, three navigations per surface and five API calls per endpoint. Empty database benchmark before and after. Readiness here is elapsed time until the expected UI and non-lazy images were available. These are small local samples, not production percentiles.

| Metric | Baseline | Final |
| --- | ---: | ---: |
| First home image encoded bytes | 3,077,550 | 70,500 |
| Home API requests | 3 | 2 |
| Initial dashboard script bytes | 358,119 | 229,528 |
| Median home readiness | 99 ms | 161 ms |
| Median dashboard readiness | 149 ms | 201 ms |
| Median products API | 10 ms | 18 ms |
| Median dashboard API | 18 ms | 35 ms |
| Median reports API | 11 ms | 18 ms |
| Median inventory API | 10 ms | 20 ms |

Responsive image delivery reduced first-image bytes by 97.7%. Sharing the public settings request removed one call. Deferring the multi-day chart reduced initial dashboard JS by 35.9%. Home JS increased and wall-clock medians worsened. The evidence supports a payload reduction only. Local sampling does not establish why timings varied. Investigate caching, server load and image decoding under a controlled production-like workload. The small invoice allocation query examined two index keys and two documents, reporting 0 ms at MongoDB timer resolution. Added indexes cover invoice allocation, party history, references and stock history. No production query plans were observed.

[Baseline](baseline.json) · [Final empty database](measured.json) · [Seeded suite](seeded-performance.json)

## Deployment checklist

- [ ] Rotate exposed credentials, invalidate old sessions and complete incident review.
- [ ] Configure least-privilege Atlas identities, TLS, origin and proxy behavior in staging.
- [ ] Validate managed backups, off-site storage, automated retention and a timed restore.
- [ ] Test logs and alert delivery, production data volume, physical printers and operator acceptance.
- [ ] Verify release and rollback against staging. Obtain explicit approval before changing infrastructure.
