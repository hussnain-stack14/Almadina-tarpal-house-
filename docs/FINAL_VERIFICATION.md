# Almadina Tarpal House verification

## Scope and isolation

Local verification used disposable MongoDB replica sets for API and browser tests. The browser suite uses a separate Next.js QA build and test API. No production records were used, changed or deleted. No deployment was performed. Restart the existing services with their original environment to use the updated code.

## Implemented workflows

- PDF and XLSX exports for sales, purchases, customer and supplier statements, inventory, cashbook, expenses and profit. Statements include opening and closing balances. Date filters use inclusive Karachi business days. Inventory is a current snapshot. The full statement PDF avoids pagination in the on-screen table.
- Opening cash can be posted once by a super admin. Earlier business dates are available to accountants and super admins. Future dates, dates before 2000, cash activity before opening, and conflicting later party or stock history are rejected. Posting time remains separate from the business date.
- Materials track dispatch, expected receipt, returns, waste, pending quantities and supplier processing, cutting, stitching and labor charges. A charge debits expense and credits payables. A job payment clears the payable without charging expense again. Purchase settlements and job settlements are separate.
- Settings cover business name, HTTPS logo, contact details, invoice prefix and footer, default warehouse, currency and enabled payment accounts. Currency changes are restricted after setup.
- Create, read, update, archive and restore were exercised for products, categories, customers, suppliers and warehouses. Archive guards protect referenced records. Posted journals remain immutable.
- Existing basket sales, invoice payments, returns and advances were regression tested. Optional date, report and configuration controls are collapsible.

## Reconciliation in PKR

| Trading checkpoint | Observed |
| --- | ---: |
| Opening cash | 100,000 |
| Bought 100 at 1,000 each | 100,000 |
| Supplier due after paying 60,000 | 40,000 |
| Sold 20 at 1,500 each | 30,000 |
| Customer due after receiving 20,000 | 10,000 |
| Remaining stock | 80 pieces |
| Inventory value | 80,000 |
| Cost of sales | 20,000 |
| Gross profit | 10,000 |
| Rent expense | 2,000 |
| Net profit | 8,000 |
| Customer and supplier due after final settlements | 0 each |
| Closing cash | 28,000 |

Cash reconciled as 100,000 + 30,000 − 100,000 − 2,000. Invoice balances, party ledgers, cash journal, inventory and trial balance agreed. Total debits less total credits equaled zero.

## Material follow-up

The same isolated ledger then received a separate opening SKU of 100 meters at an assumed PKR 10 per meter. Sending 100, receiving 70 and wasting 5 left 25 meters with the supplier. Warehouse material was worth 700, external material 250 and wastage 50. The original 80 pieces plus returned material gave warehouse inventory of 80,700.

A stitching charge of 5,000 and payment of 3,000 left 2,000 payable. Overpayment was rejected. Cash was 25,000. Cumulative net profit was 2,950 after the service charge and wastage. The trial balance remained balanced.

## Checks

- Backend ESLint passed. Vitest passed 15 tests in four files with MongoDB 7.0.14. Coverage includes duplicate submissions, insufficient stock, rollback, returns, advances, permissions, date guards, settings, CRUD and job payments.
- PDF signatures and XLSX parsing were checked across all eight report types. Workbook assertions cover profit, opening and closing cash, and settled statements.
- Frontend ESLint, the Next.js QA build and production build passed. All 10 Playwright tests passed in Chrome in 55.3 seconds. Playwright is the configured frontend suite. There is no separate frontend unit test script.
- Chrome and Edge initially returned empty responses for forced PDF attachments. PDF endpoints now serve application/pdf and the links supply download filenames. Chrome verified cashbook PDF, Excel and invoice PDF downloads after the change. Edge was not retested.

## Responsive evidence

The [capture directory](screenshots/verified/) contains 375 and 1440 pixel views for 15 public and account routes and 18 admin sections, plus four settings panels. Six desktop views include open dialogs. Layout assertions cover seven widths from 320 to 1920 for core public and admin flows. Additional account, order and catalog routes use two widths.

[Desktop 1](screenshots/verified/review-0.png) · [Desktop 2](screenshots/verified/review-1.png) · [Desktop 3](screenshots/verified/review-2.png) · [Mixed](screenshots/verified/review-3.png) · [Mobile 1](screenshots/verified/review-4.png) · [Mobile 2](screenshots/verified/review-5.png)

[Desktop sale](screenshots/verified/Sales-1440.png) · [Mobile material tracking](<screenshots/verified/Material Sent & Received-375.png>) · [Mobile catalog](screenshots/verified/catalog-375.png)

## Changed files

- Backend source under backend/src includes app.js, catalog.js, exports.js, finance.js, posting.js, shop.js, trade.js and work.js. Added backend/tests/reconcile.test.js.
- Frontend includes app/globals.css and components/business.js, dashboard.js, desk.js, finance.js, shell.js, site.js, store.js, system.js, transactions.js and work.js.
- Browser evidence comes from frontend/tests/business.spec.js, layout.spec.js, pages.spec.js, workspace.spec.js and frontend/scripts/review.mjs.
- Documentation includes docs/openapi.json, UI_REPORT.md, FINAL_VERIFICATION.md and screenshots/.

## Remaining limits

- Historical posting does not replay later transactions or close accounting periods. Operators must verify available cash and bank funds. No bank reconciliation or payment gateway was introduced.
- Quantities are whole units. Material returns use the original SKU. Processing is expensed immediately. Damaged returns, product conversion and cost capitalization are outside these workflows.
- The logo is a hosted image. Invoice PDF branding uses text. No upload manager or template editor was added.
- Final browser coverage uses Chrome with disposable fixtures. The full suite seeds products in the business test before later page checks. No physical printer, production infrastructure, high-volume load, every possible role combination or full PDF typography review was tested. Direct downloads require a valid session.
