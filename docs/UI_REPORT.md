# Shop workflow update

This report supersedes the earlier implementation snapshot for the areas below. No database migration or production deployment was performed.

## Workflow changes

Use the grouped navigation on /admin. The compact header opens a drawer on narrow screens. Warehouses are available from stock management and settings. Super admins can manage staff roles and audit history in settings.

The dashboard uses lifetime net sales and profit, current balances, and up to 14 trading days of journal activity. Reminders show the oldest open invoices. Low stock compares total quantity across locations to each SKU threshold.

Customers and suppliers now have statements. Individual payments settle the oldest invoice first. Excess money becomes a customer liability or supplier asset. The next invoice uses credit against its unpaid portion. The server serializes these postings by party. Returning a discounted line restores its original cost and prorated proceeds. Walk-in sales require full payment. Only managers and super admins may discount a basket.

A quotation can be converted once after approval. Select the customer and items in Sales. The backend requires a matching final price and atomically links the invoice. Prices and stock are checked again at posting.

## Files

- Admin shell and shared controls in frontend/components/shell.js, tools.js, access.js and frontend/app/globals.css.
- Dashboard, maintenance, trade, finance, custody and inquiry workflows in frontend/components/dashboard.js, desk.js, transactions.js, finance.js and work.js.
- Website changes in frontend/app/page.js and frontend/components/site.js, store.js and api.js.
- Backend changes in backend/src/catalog.js, posting.js, trade.js, work.js and finance.js. Route inventory in docs/openapi.json.
- Verification in backend/tests/api.test.js, browser-server.js and frontend/tests/business.spec.js, layout.spec.js and workspace.spec.js. Separate QA build in frontend/scripts/build-qa.mjs, next.config.mjs, package.json, playwright.config.mjs, .gitignore and .github/workflows/check.yml.

## Everyday workflows

- Enter opening cash in Cashbook once before trading. Authorized users can expand Business date for earlier entries. Enter stock and party history oldest first.
- Use Purchases and Sales for invoices, Cash Received and Payments Made for settlement. Open a customer or supplier to download the full printable statement, including activity beyond the current table page.
- Material Sent & Received tracks expected return, quantities, waste, service charges and payments. Use the job to settle service charges separately from purchases.
- Export PDF or Excel is available on sales, purchases, party statements, stock, cashbook, expenses and profit. Dates are optional except that inventory always shows current balances.
- Expand settings for business identity, logo URL, invoice prefix and footer, warehouse, currency and payment methods. Existing catalog or transaction data restricts changes to the currency.

## Responsive review

Playwright captures all public and account routes and 18 admin views, including six desktop dialogs. Mobile tables use labeled fields. The public catalog and admin product screen have distinct screenshot names on Windows. See [verification results and screenshot index](FINAL_VERIFICATION.md).

## Scope limits

Returns assume usable goods and immediate settlement of excess refunds. Material returns use the original SKU. There is no image upload manager, period close, or automatic payment gateway. Large datasets still need load testing. Some forms use native confirmations and lack draft recovery. The review covers tested roles and states, not every possible combination.
