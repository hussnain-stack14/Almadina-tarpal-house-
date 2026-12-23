# Almadina Tarpal House audit

## Assessment

The core shop workflows are suitable for a supervised pilot. Reconciliation below uses isolated records. This is not a release sign-off for a live deployment. Authentication and existing financial history were preserved. No production database, real customers or external payments were used.

### Scoring

Each score is a judgment out of ten. Five points cover the core task, three cover observed reliability and recovery, and two cover independent verification breadth. Scores are not test pass percentages.

| Area | Score | Evidence and deductions |
| --- | ---: | --- |
| UI and UX | 8 | Consistent light theme and hierarchy. Dense forms still need scrolling on small screens. |
| Usability | 8 | Cashier, statements, supplier and material workflows tested. Purchase payments and processing payments still have separate entry points. |
| Functionality | 8 | Both reconciliations and reversals tested. No automatic conversion of web orders to ledger sales. |
| Responsiveness | 8 | Seven viewport widths and visual contact sheets. Desktop Chrome emulation does not cover real touch devices. |
| Security | 7 | Role checks, session revocation, origin validation, negative tests and public field restrictions. No independent penetration test or deployed TLS review. |
| Code quality | 7 | Fewer repeated reads, shared refresh logic and regression coverage. Trade UI is still large. |
| Production readiness | 6 | Local build and isolated scenarios provide evidence. Concurrent load, backups, restore, monitoring and operational controls need deployment validation. |

## Findings by priority

No critical issue was confirmed within the checks performed.

| Severity | Finding | Action |
| --- | --- | --- |
| High | A new sale or payment could retain the previous party. A canceled adjustment could retain its adjustment type. | Reset party, warehouse, adjustment type and quotation on close. Clear payment when the party changes. Test closing and reopening Sales. |
| High | Netting a supplier advance against processing debt obscured what the shop still needed to pay. | Show debt and unapplied advance separately, label export net balances, and explain job payment allocation. Preserve the underlying journals. |
| High | A rapid series of real form submissions exhausted the existing 300 request limit. The payment screen became unavailable. | Skip inventory and location lookups on payments. Finance reads only the selected report. Refresh business data without unnecessarily refreshing session and settings. The rate limit remains unchanged. |
| Medium | Customer sales were headed Purchases & charges. Statement returns were displayed unsigned. | Correct headings, sign reversals and distinguish original invoice payment from current due. |
| Medium | Material forms could carry values between send and receive modes. Dispatch options were hard to distinguish. | Reset on mode switch, identify supplier and SKU, use preferred warehouse and disable zero or excess receipts. |
| Medium | Public settings could expose internal account options and disabled transfer instructions. | Return storefront fields explicitly. Disabled ordering hides bank instructions. |
| Medium | Online checkout made repeated queries for every line. Invoice joins and party lookups repeatedly scanned lists. | Batch stock, product, warehouse and category reads. Index fetched invoices and ledger rows in memory. |
| Medium | Public material controls disagreed and invalid local cart data could break the cart. | Synchronize the selector and chips, validate stored quantities, add clear filters and correct the footer contact link. |
| Low | Unnamed dialogs, ambiguous menu controls, small targets, empty search results and excessive space on a one-day chart. | Name dialogs and menu, expose expanded state, enlarge targets, show empty results and display exact single-day values. |

## Business evidence

The separate audit Playwright configuration starts Next.js on 3391 and Express on 4391 with a new MongoDB replica set. It creates the warehouse, category, products and parties through browser forms. Business entries are made through the browser. The test reads API responses and independently checks stored vouchers, their individual debit and credit sums and the custody document. Supplementary pagination fixtures use the isolated API.

| Checkpoint | Result in PKR unless specified |
| --- | --- |
| Opening cash | 100,000 |
| Purchase 100 at 1,000, pay 60,000 | Supplier due 40,000 |
| Sell 20 at 1,500, collect 20,000 | Customer due 10,000 |
| Remaining stock and value | 80 pieces worth 80,000 |
| Sales less cost | 30,000 − 20,000 = 10,000 gross |
| Rent | 2,000 |
| Net profit | 8,000 |
| Collect 10,000, pay 40,000 | Both invoice balances and ledger control accounts zero |
| Closing cash | 100,000 + 30,000 − 100,000 − 2,000 = 28,000 |

A separate roll was opened at an assumed PKR 10 per meter. Of 100 meters sent, 70 returned, 5 were wasted and 25 remained with the supplier. The job retained PKR 250. Warehouse inventory rose to 80,700. Wastage cost 50. Processing expense was 5,000, the payment was 3,000 and the payable was 2,000. Cash fell to 25,000. Net profit including this second scenario was 2,950. The later return, advance and discount checks use subsequent entries and do not alter those checkpoints.

The extended browser scenario exercises a two-product walk-in sale with a discount, full payment, invalid quantity, purchase and sales returns and advances. The backend suite covers stock rejection, duplicate posting, transaction rollback, opening constraints, authorization and historical dates. Posted records are reversed through business entries. The customer order cancellation action requests cancellation, separate from reversing a sale.

## Page and workflow review

| Screen | What was exercised or inspected |
| --- | --- |
| Dashboard | Session reload, metrics, payment reminders, recent activity, one-day layout |
| Products | Product creation, category and unit selectors, mobile layout, SKU and stock columns |
| Categories | Create, search, edit, archive and status filter |
| Sales | Credit sale, discounted basket, quantity validation, return, invoice file, print invocation |
| Purchases | Supplier, quantity, cost, credit purchase and return |
| Customers and customer detail | Create, settled balance, statement download and Escape |
| Suppliers and supplier detail | Create, payments, advance, processing liability and statement download |
| Stock management and warehouses | Create location, opening quantity, stock verification and adjustment dialog |
| Material Sent & Received | Dispatch, partial return, waste, pending balance, charge and payment |
| Cash Received and Payments Made | Partial and full allocation, advances, receipts |
| Cashbook | Opening entry, closing total and both downloads |
| Expenses | Rent entry and net profit effect |
| Reports | Profit, trial balance and links to operating screens |
| Orders | Admin listing, customer submission and cancellation request |
| Quotations | Customer inquiry, admin listing and pricing controls |
| Settings and website management | Save prefix, default warehouse and ordering state |
| Users and permissions, audit logs | Open and inspect panels. Role enforcement and revocation covered by API tests. |
| Account settings | Profile and password form layout, session and logout |
| Home, about, contact and categories | Header, hero, section targets and material filters. No independent category-detail route exists. |
| Catalog, search and product detail | Query, empty result, clear, detail route and cart addition |
| Cart and checkout | Increase and decrease quantity, address form, submit online order |
| Login and register | Admin login, customer signup, protected routes and logout |
| Account, order history, order confirmation and tracking | Account and order views. Tracking and confirmation reuse the order list. |
| Wholesale, quotation and custom order | Shared inquiry form and successful public request |

The [API inventory](openapi.json) lists 58 path templates and 73 operations. This is an inventory, not a claim that every operation was called under every role. Review covered access and refresh cookies, session expiry and revocation, bcrypt password handling, request validation, transaction boundaries, journal balance checks, unique voucher keys and per-location stock uniqueness. Product images and logos use URLs. No general file-upload endpoint was found.

## Verification

| Local check | Result |
| --- | --- |
| Backend ESLint and frontend ESLint | Passed |
| Backend Vitest with isolated MongoDB 7.0.14 | 15 passed across four files |
| Fresh shop workflow in Chrome | 1 passed in 25.7 seconds |
| Main Playwright suite in Chrome | 10 passed in 44.6 seconds |
| QA and production Next.js builds | Passed, 17 static pages generated and dynamic detail route compiled |

Playwright is the configured frontend test suite. There is no separate frontend unit script. Run the QA build in frontend, then run npx playwright test -c playwright.audit.mjs and npx playwright test sequentially. Each run owns its own temporary test database and uses the same two local ports. The backend test command is npm test in backend with a compatible test MongoDB binary.

The suite tested 320, 375, 390, 768, 1024, 1440 and 1920 pixel viewports. It checked horizontal document overflow, selected dialog widths, form and button naming, document language, Escape dismissal and mobile menu actions. Manual review covered screenshot sheets for 15 public and account routes, 18 admin sections and four settings panels. The additional audit run checked sorting, next and previous page controls after reload, archive status and the [combined supplier debt and advance display](screenshots/audit/after-supplier-advance.png). PDF signatures and Excel workbooks for eight report types were checked through the API. Browser downloads included both cashbook formats, statements and an invoice.

## Screenshot evidence

[Before and after overview](screenshots/audit/review-0.png) · [Full audit images](screenshots/audit/) · [Page captures](screenshots/verified/)

| View | Before | After |
| --- | --- | --- |
| Dashboard | [Original](screenshots/audit/before-dashboard.png) | [Revised](screenshots/audit/after-dashboard.png) |
| Sale | [Original](screenshots/audit/before-sale.png) | [Revised](screenshots/audit/after-sale.png) |
| Materials | [Original](screenshots/audit/before-materials.png) | [Revised](screenshots/audit/after-materials.png) |

[Desktop A](screenshots/verified/review-0.png) · [Desktop B](screenshots/verified/review-1.png) · [Desktop C](screenshots/verified/review-2.png) · [Mixed](screenshots/verified/review-3.png) · [Mobile A](screenshots/verified/review-4.png) · [Mobile B](screenshots/verified/review-5.png)

## Modified files

- Backend source under backend/src includes exports.js, shop.js and trade.js. Test changes are in backend/tests/browser-server.js and reconcile.test.js.
- Frontend changes include app/globals.css and components/business.js, dashboard.js, desk.js, finance.js, shell.js, site.js, store.js, tools.js, transactions.js and work.js.
- Verification changes include frontend/playwright.audit.mjs, audit/shop.spec.js, scripts/review.mjs and tests/accessibility.js, business.spec.js, pages.spec.js, layout.spec.js and workspace.spec.js.
- Evidence is in docs/FINAL_AUDIT_REPORT.md and docs/screenshots.

## Remaining limits

- The browser checks sample visible controls and business paths. They do not exhaust every role, row action, status transition, filter combination or failure mode. No claim of full WCAG conformance, screen-reader testing, real-device coverage or every browser is made.
- Printing was checked by intercepting the print call and downloading documents. A physical printer and every PDF page layout were not tested. This environment has no live peripherals or production services in the test workflow.
- Whole units, same-SKU material returns, immediate excess refunds, fixed report history limits in some views and a 100-product public listing remain constraints. An order request does not reserve stock. Staff must verify availability and payment.
- Large histories, simultaneous terminals, production reverse proxy behavior, log retention, dependency updates and disaster recovery require further operational testing. Staff should verify account ownership before granting employee access. No production credentials were read or changed.
