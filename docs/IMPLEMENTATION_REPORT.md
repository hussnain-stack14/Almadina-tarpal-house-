# Almadina Tarpal House implementation report

Development build. No production deployment. The source brief is preserved in REQUIREMENTS.md. This checklist groups requirements by section. A checked item represents a working subset. Unchecked items are release gaps.

## Traceability

- [x] §§1–4, 24–26. Independent Next and Express processes, MongoDB schemas, shared UI, versioned APIs, responsive layouts and validation.
- [ ] Full component library, separate models for all requested entities, standardized pagination and complete OpenAPI payload schemas.
- [x] §§5–8. Public catalog, inquiry, cart, account, checkout, cancellation requests, staff access and live dashboard. Staff can promote existing registered users and revoke access.
- [ ] Verify identity independently before promotion. Email verification, self-service password recovery, wishlist, dedicated content and policy pages, technical SEO, gallery, genuine testimonials, advanced catalog filters and verified product images remain. The homepage illustration is generated.
- [x] §§9–17. Basic master records, opening quantities, stock changes, direct purchase receipt, POS, partial invoice payments, weighted costing, returns, supplier custody and invoice PDF.
- [ ] Multi-item POS, invoices for web orders, reservations, fractional units, roll tracking, transfers, separate purchase orders, multi-invoice allocation, advances, party statements, damaged returns, job conversions and processing charges remain.
- [x] §§18–22. Immutable journal posting through APIs, trial balance, cashbook, expenses, transfers, pricing, quote status, PDF and Excel trial balance exports.
- [ ] Period close, bank reconciliation, full account management, recurring expenses, dated reports, balance sheet, quote PDFs and conversion remain. Returns currently assume immediate settlement of any refund. Operators must verify actual funds before posting.
- [x] §§23–29. Limited shop settings, role checks, session revocation, origin checks, prepared database transactions and audit events.
- [ ] CMS, file uploads, Cloudinary, full audit coverage, backup restore testing, notifications, configurable business identity and production hardening remain.
- [x] §§30–35. Automated integration and browser suites, CI definition, screenshots, setup instructions and progress notes.
- [ ] Full acceptance suite, independent financial review, concurrency/load testing, security review and production provisioning remain.

## Operational constraints

A SKU identifies a single size and color. Stock quantities are integers. Pricing uses integer paisa and quotation dimensions use whole centimeters or inches. The catalog endpoint returns up to 100 public records. Selectors generally use the first 50 records. Some activity views show the latest 100 or 200 entries. Online orders capture requests and remain separate from financial posting. Staff must independently verify payment, available stock and fulfillment. No gateway is enabled.

The test seed and browser fixtures use disposable data. Test users do not exist in the deployment database. The current backend audit reports five moderate dependency findings related to ExcelJS transitive dependencies. No spreadsheet import or extraction endpoint is exposed. Review dependencies again before release.

## Evidence

See [progress](PROGRESS.md), [route list](openapi.json), [screenshots](screenshots/) and [setup](../README.md). The CI definition has not been run on GitHub.
