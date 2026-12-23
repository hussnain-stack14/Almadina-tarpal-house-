# Almadina Tarpal House — Full-Stack Development Master Prompt

## 1. Role and objective

Act as a senior full-stack software engineer, software architect, requirements engineer, UI/UX designer, database architect, accounting system developer, security engineer and QA engineer.

Design and develop a complete, production-ready business management platform named **Almadina Tarpal House**, a wholesale and retail business that sells tarpaulins (tarpals).

The application must combine:

- Professional public-facing business website.
- Product catalog and e-commerce functionality.
- Enterprise-grade admin dashboard.
- Point of Sale (POS).
- Inventory management.
- Customer relationship management.
- Supplier management.
- Purchase and sales management.
- Cash collection and outstanding balance management.
- Financial accounting and expense management.
- Material sent and received tracking.
- Custom tarpaulin order management.
- Business reports and analytics.

Do not create only a frontend prototype. Build a fully functional application with real APIs, database persistence, authentication, validations and interconnected business logic.

## 2. Technology stack

Use the following technologies:

### Frontend

- Next.js with App Router.
- React.js.
- JavaScript (ES6+).
- Tailwind CSS.
- shadcn/ui components.
- Lucide React icons.
- TanStack Query.
- React Hook Form.
- Zod validation.
- Recharts for analytics.
- Framer Motion for subtle animations.
- Sonner for toast notifications.

### Backend

- Node.js.
- Express.js.
- RESTful APIs.
- MongoDB.
- Mongoose ODM.
- JWT authentication.
- Secure HTTP-only cookies.
- bcrypt password hashing.
- Multer for file handling where required.
- Cloudinary for product image storage.
- Helmet.
- Express Rate Limit.
- Centralized error handling.

### Additional tools

- PDFKit or equivalent server-side PDF generation.
- ExcelJS for spreadsheet exports.
- Vitest for unit testing.
- Supertest for backend integration testing.
- Playwright for end-to-end testing.
- GitHub Actions for CI/CD.

Use stable, compatible package versions. Do not install unnecessary dependencies.

## 3. Project architecture

Use a monorepo-style structure with independent frontend and backend applications.

```text
almadina-tarpal-house/
├── frontend/
│   ├── app/
│   │   ├── (website)/
│   │   ├── (auth)/
│   │   ├── account/
│   │   ├── admin/
│   │   ├── layout.js
│   │   └── globals.css
│   ├── components/
│   │   ├── ui/
│   │   ├── website/
│   │   ├── admin/
│   │   ├── layout/
│   │   ├── forms/
│   │   ├── charts/
│   │   └── shared/
│   ├── features/
│   ├── hooks/
│   ├── lib/
│   ├── services/
│   ├── providers/
│   ├── constants/
│   ├── utils/
│   └── public/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── middleware/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── jobs/
│   │   ├── seeds/
│   │   ├── app.js
│   │   └── server.js
│   └── tests/
├── docs/
├── .github/workflows/
├── .gitignore
└── README.md
```

Keep the code simple, readable, maintainable and naturally human-written.

Use meaningful component names, reusable business logic and clear separation of responsibilities. Avoid unnecessary abstractions, oversized components, duplicated code and overengineering.

## 4. Premium UI/UX design system

Create a modern, premium, professional design suitable for a real industrial wholesale and retail business.

Do not create a generic AI-generated website or a basic Bootstrap-style dashboard.

### Brand identity

Brand name: Almadina Tarpal House.

Design personality:

- Professional.
- Trustworthy.
- Industrial.
- Modern.
- Reliable.
- Premium.
- Business-focused.

### Color palette

- Primary navy: #14283F
- Primary blue: #2563EB
- Accent amber: #F59E0B
- Background: #F8FAFC
- Surface: #FFFFFF
- Primary text: #0F172A
- Secondary text: #64748B
- Border: #E2E8F0
- Success: #16A34A
- Warning: #D97706
- Error: #DC2626

Implement semantic design tokens using CSS variables. Do not hardcode colors throughout components.

### Typography

Use Geist or Inter for the interface.

Maintain consistent typography, readable font sizes, professional headings and clear visual hierarchy.

### Design principles

- Mobile-first responsive design.
- Consistent spacing system.
- Clean and balanced layouts.
- Professional cards with subtle borders.
- Consistent icon sizes.
- Minimal and purposeful shadows.
- Subtle hover and transition effects.
- Accessible focus states.
- High-contrast text.
- Reusable components.
- Compact and efficient business workflows.
- Professional charts and data tables.
- Skeleton loading states.
- Empty states with useful actions.
- Error states with retry options.
- Confirmation dialogs for destructive actions.
- No excessive gradients, oversized cards or unnecessary animations.

Support mobile widths from 320px, tablets, laptops and large desktop screens.

## 5. Public website

Develop a complete, SEO-friendly public website.

### Required pages

| Page | Route |
|---|---|
| Home | / |
| All Products | /products |
| Product Details | /products/[slug] |
| Categories | /categories |
| Category Details | /categories/[slug] |
| About Us | /about |
| Contact Us | /contact |
| Services | /services |
| Custom Tarpal Orders | /custom-order |
| Wholesale Orders | /wholesale |
| Request Quotation | /quotation |
| Product Gallery | /gallery |
| Search | /search |
| Cart | /cart |
| Checkout | /checkout |
| Order Confirmation | /order-confirmation |
| Track Order | /track-order |
| Login | /login |
| Register | /register |
| Forgot Password | /forgot-password |
| Reset Password | /reset-password |
| Customer Account | /account |
| Order History | /account/orders |
| Order Details | /account/orders/[id] |
| Customer Statement | /account/statement |
| Saved Products | /account/wishlist |
| Account Settings | /account/settings |
| FAQs | /faq |
| Blog | /blog |
| Blog Details | /blog/[slug] |
| Privacy Policy | /privacy-policy |
| Terms and Conditions | /terms |
| Return Policy | /return-policy |
| Shipping Policy | /shipping-policy |

Implement custom not-found, loading and error pages.

### Homepage design

Build a premium industrial e-commerce homepage containing:

1. Announcement bar.
2. Professional responsive navigation.
3. Product search.
4. Industrial hero section with tarpaulin imagery.
5. Primary CTA: Explore Products.
6. Secondary CTA: Request a Quote.
7. Product category grid.
8. Featured products.
9. Best-selling products.
10. Custom-size tarpaulin service.
11. Wholesale and bulk order section.
12. Industries and applications.
13. Product quality and durability highlights.
14. About the business.
15. Product gallery.
16. Genuine customer testimonials.
17. FAQs.
18. Contact and quotation CTA.
19. WhatsApp contact button.
20. Comprehensive footer.

Use relevant product photography. Do not use unrelated technology or office stock images.

### Product catalog

Support:

- Product search.
- Category filtering.
- Material filtering.
- Size filtering.
- Color filtering.
- Price range filtering.
- GSM filtering.
- Availability filtering.
- Sorting.
- Pagination.
- Responsive product cards.
- Grid and list views.
- Wishlist.
- Related products.

### Product details

Display:

- Product image gallery.
- Product name and SKU.
- Product category.
- Material.
- Available colors.
- Length and width.
- GSM.
- Thickness.
- Waterproof information.
- UV resistance.
- Selling unit.
- Retail price.
- Wholesale price where appropriate.
- Availability.
- Quantity selector.
- Product variations.
- Custom-size options.
- Product description.
- Product specifications.
- Related products.
- Add to cart.
- Request quotation.
- WhatsApp inquiry.

Never expose internal purchase costs, supplier details or profit margins through public APIs.

### Product categories

Create editable sample categories:

- PE Tarpaulin.
- PVC Tarpaulin.
- Canvas Tarpal.
- Waterproof Tarpal.
- Truck Covers.
- Agricultural Covers.
- Industrial Covers.
- Construction Covers.
- Tent Covers.
- Plastic Sheets.
- Tarpaulin Rolls.
- Custom Tarpals.
- Accessories.

All categories must be manageable from the admin panel.

### E-commerce

Implement:

- Shopping cart.
- Quantity updates.
- Product variation selection.
- Checkout.
- Customer addresses.
- Delivery charges.
- Cash on delivery.
- Manual bank transfer instructions.
- Order confirmation.
- Order tracking.
- Customer order history.
- Order cancellation requests.

Online ordering must be configurable from admin settings.

Do not simulate successful online payment transactions. Only enable actual payment gateways when valid integration credentials are provided.

## 6. Authentication and authorization

Implement secure authentication for administrators, employees and customers.

Roles:

- Super Admin.
- Manager.
- Salesperson.
- Accountant.
- Inventory Manager.
- Customer.

Support:

- Login and registration.
- Logout.
- Password reset.
- Secure session management.
- Access and refresh tokens.
- HTTP-only cookies.
- Protected frontend routes.
- Backend authorization middleware.
- Role-based permissions.
- Employee activation and deactivation.
- Login rate limiting.
- Session expiration.
- Password change.
- Audit logging.

Never allow public registration to create administrator accounts.

Enforce permissions on the backend, not only by hiding frontend buttons.

## 7. Admin panel design

Create a premium light-mode ERP dashboard inspired by modern professional accounting and inventory SaaS applications.

### Desktop layout

- Collapsible left sidebar.
- Compact top navigation.
- Breadcrumbs.
- Global search.
- Notification dropdown.
- Quick-create button.
- Profile dropdown.
- Responsive main content area.
- Sticky table headers where appropriate.

### Mobile layout

- Slide-out navigation drawer.
- Compact header.
- Responsive financial cards.
- Touch-friendly controls.
- Mobile-friendly forms.
- Responsive tables or card-based records.
- No page-level horizontal overflow.

### Admin navigation

Overview:
- Dashboard.

Sales:
- Point of Sale.
- Sales.
- Invoices.
- Online Orders.
- Quotations.
- Sales Returns.

Products and Inventory:
- Products.
- Categories.
- Product Variants.
- Units.
- Inventory.
- Stock Movements.
- Stock Adjustments.
- Warehouses.
- Custom Orders.

Customers and Suppliers:
- Customers.
- Customer Ledgers.
- Suppliers.
- Supplier Ledgers.
- Job Work.

Purchases:
- Purchases.
- Purchase Orders.
- Goods Receiving.
- Purchase Returns.

Finance:
- Cashbook.
- Payment Received.
- Payment Paid.
- Expenses.
- Expense Categories.
- Bank Accounts.
- Account Transfers.
- Chart of Accounts.
- General Ledger.

Reports:
- Sales Reports.
- Purchase Reports.
- Inventory Reports.
- Customer Reports.
- Supplier Reports.
- Profit and Loss.
- Cash Flow.
- Trial Balance.
- Balance Sheet.

Website Management:
- Homepage Banners.
- Featured Products.
- Gallery.
- Blog.
- FAQs.
- Testimonials.
- Customer Inquiries.
- Website Pages.
- SEO Settings.

System:
- Employees.
- Roles and Permissions.
- Activity Logs.
- Notifications.
- Backup and Restore.
- Settings.

Group navigation items using collapsible sections to avoid an excessively long sidebar.

## 8. Admin dashboard

Display actual database-driven metrics:

- Today's sales.
- Total sales.
- Cash received.
- Customer receivables.
- Supplier payables.
- Total purchases.
- Total expenses.
- Gross profit.
- Net profit.
- Cash in hand.
- Bank balance.
- Inventory valuation.
- Total products.
- Low-stock products.
- Pending orders.
- Pending custom orders.
- Pending supplier material.

Include:

- Sales vs purchases chart.
- Revenue and profit trends.
- Cash inflow and outflow chart.
- Top-selling products.
- Recent sales.
- Recent payments.
- Outstanding customer balances.
- Supplier payment reminders.
- Low-stock alerts.
- Recent activity.
- Quick action buttons.

Provide date-range filters and appropriate comparisons.

Never hardcode dashboard statistics in production.

## 9. Product management

Implement complete CRUD operations.

Product fields:

- Product ID.
- Product name.
- Slug.
- SKU.
- Barcode.
- Category.
- Subcategory.
- Material.
- Color.
- Length.
- Width.
- Measurement unit.
- GSM.
- Thickness.
- Weight.
- Purchase price.
- Retail price.
- Wholesale price.
- Minimum selling price.
- Opening stock.
- Low-stock threshold.
- Product variants.
- Associated suppliers.
- Product images.
- Description.
- Specifications.
- Featured status.
- Public visibility.
- Active or inactive status.

Support search, sorting, filtering, pagination, bulk actions, CSV/Excel import and export.

Prevent duplicate SKUs.

Products referenced by financial transactions must be archived rather than permanently deleted.

## 10. Tarpaulin measurement and pricing

Implement a reusable measurement and pricing engine.

Support selling by:

- Piece.
- Roll.
- Running foot.
- Running meter.
- Square foot.
- Square meter.
- Kilogram.

Support custom dimensions.

Calculate area-based pricing:

Area = Length × Width.

Total area = Area × Quantity.

Material price = Total area × Rate per area unit.

Final price = Material price + Additional charges − Discount + Applicable tax.

Additional charges may include:

- Stitching.
- Cutting.
- Eyelets.
- Labor.
- Transportation.
- Packaging.

Validate unit conversions and dimensions.

Maintain a consistent base inventory unit for each product. Do not subtract pieces directly from meter-based inventory without a defined conversion.

Preserve roll dimensions, remaining lengths and material wastage where applicable.

## 11. Point of Sale and sales management

Create a fast, professional POS interface optimized for shopkeepers.

Desktop POS layout:

- Customer selection and quick customer creation.
- Searchable product catalog.
- Product categories.
- Selected items table.
- Quantity and measurement controls.
- Editable authorized selling rates.
- Discount controls.
- Order summary.
- Payment panel.
- Complete sale button.

Support:

- Cash sales.
- Credit sales.
- Partial payments.
- Wholesale sales.
- Retail sales.
- Walk-in customers.
- Multiple payment methods.
- Draft invoices.
- Custom-size products.
- Invoice printing.
- PDF invoice downloads.
- Invoice sharing.
- Sales returns.
- Authorized invoice cancellation.

Invoice fields:

- Invoice number.
- Customer.
- Sale date.
- Products.
- Quantities.
- Units.
- Measurements.
- Selling rates.
- Discounts.
- Additional charges.
- Total amount.
- Received amount.
- Remaining balance.
- Previous customer balance.
- Updated customer balance.
- Payment method.
- Due date.
- Notes.
- Created by.

When confirming a sale, atomically:

1. Validate stock.
2. Create the invoice.
3. Deduct inventory.
4. Record stock movements.
5. Update customer receivables.
6. Record payments.
7. Update financial accounts.
8. Create accounting journal entries.
9. Record audit history.

Prevent duplicate submissions and incomplete transactions.

## 12. Customer management

Implement complete customer CRUD operations.

Customer fields:

- Customer ID.
- Name.
- Business name.
- Phone.
- WhatsApp.
- Email.
- Address.
- Customer type.
- Opening balance.
- Credit limit.
- Payment terms.
- Notes.
- Status.

Customer profile must contain:

- Total purchases.
- Total payments.
- Current outstanding balance.
- Advance balance.
- Overdue amount.
- Last purchase.
- Last payment.
- Sales history.
- Payment history.
- Returns.
- Complete ledger.
- Downloadable statement.

Support recording customer payments independently of creating new sales.

Example:

Previous balance: Rs. 10,000.

New sale: Rs. 50,000.

Payment received: Rs. 30,000.

Updated outstanding balance: Rs. 30,000.

Maintain accurate invoice-level payment allocation and customer-level balances.

## 13. Supplier management

Implement complete supplier CRUD operations.

Supplier fields:

- Supplier ID.
- Supplier name.
- Business name.
- Contact person.
- Phone.
- WhatsApp.
- Email.
- Address.
- Supplied products.
- Opening balance.
- Payment terms.
- Notes.
- Status.

Supplier profile must display:

- Total purchases.
- Total payments.
- Total purchase returns.
- Current payable balance.
- Advance payments.
- Material received.
- Material sent.
- Material pending.
- Purchase history.
- Payment history.
- Complete financial ledger.
- Complete material movement history.

Support:

- Receiving tarpals.
- Purchasing on cash or credit.
- Partial supplier payments.
- Paying previous balances.
- Supplier advances.
- Returning goods.
- Receiving replacement goods.
- Sending material for processing.
- Receiving processed material.
- Supplier statement PDF and Excel exports.

Maintain financial balances separately from physical material quantities.

## 14. Purchase management

Implement:

- Purchase orders.
- Direct purchases.
- Supplier invoice recording.
- Goods receiving.
- Partial goods receiving.
- Cash purchases.
- Credit purchases.
- Partial payments.
- Purchase returns.
- Supplier invoice attachments.

Purchase fields:

- Purchase number.
- Supplier.
- Supplier invoice number.
- Purchase date.
- Products.
- Quantity.
- Unit.
- Purchase rate.
- Discount.
- Transportation charges.
- Total amount.
- Paid amount.
- Remaining balance.
- Payment method.
- Due date.
- Notes.
- Attachments.

When goods are received and the purchase is posted, update inventory, stock movements, supplier balances, payments and accounting records atomically.

Ensure goods receiving and purchase posting do not increase inventory twice.

## 15. Inventory management

Implement a complete inventory system supporting:

- Opening stock.
- Current stock.
- Available stock.
- Reserved stock.
- Damaged stock.
- Raw materials.
- Finished products.
- Roll balances.
- Low-stock thresholds.
- Stock valuation.
- Stock transfers.
- Stock adjustments.
- Physical stock counting.
- Warehouse management.
- Stock movement history.

Stock movement types:

- Purchase received.
- Sale completed.
- Sales return.
- Purchase return.
- Damage.
- Adjustment.
- Warehouse transfer.
- Material sent for processing.
- Material received from processing.
- Material consumed.
- Finished product created.

Every stock movement must contain:

- Product or variant.
- Quantity.
- Unit.
- Movement type.
- Previous quantity.
- Updated quantity.
- Transaction reference.
- Warehouse or location.
- Date.
- Responsible employee.
- Reason or notes.

Prevent negative stock by default.

Use weighted-average inventory costing initially, with clearly documented return and adjustment rules.

## 16. Supplier job work and material tracking

Build a dedicated job work module for external cutting, stitching, manufacturing and processing.

Support:

- Creating job work orders.
- Sending raw materials to workers or suppliers.
- Partial material dispatch.
- Partial material receiving.
- Finished goods receiving.
- Wastage recording.
- Damaged material recording.
- Pending material calculation.
- Processing charges.
- Labor payments.
- Outstanding labor balances.
- Expected completion dates.
- Job completion.
- Job cancellation.

Example:

Material sent: 100 meters.

Material received back: 70 meters equivalent.

Wastage: 5 meters.

Pending material: 25 meters.

Do not assume finished product quantities are directly comparable to raw material quantities. Define explicit material consumption and conversion rules.

Track external material custody separately from warehouse stock.

## 17. Payment management

Create separate payment received and payment paid modules.

Payment received:

- Customer invoice payment.
- Previous customer balance payment.
- Customer advance.
- Supplier refund.
- Other income.

Payment paid:

- Supplier invoice payment.
- Previous supplier balance payment.
- Supplier advance.
- Customer refund.
- Business expense.

Payment methods:

- Cash.
- Bank transfer.
- JazzCash.
- Easypaisa.
- Cheque.
- Other configured methods.

Every payment must have:

- Unique voucher number.
- Party.
- Amount.
- Payment method.
- Financial account.
- Date.
- Invoice allocation.
- Transaction reference.
- Notes.
- Created by.

Support allocating one payment to multiple invoices and recording unapplied advances.

Never count payment collection as additional sales revenue.

## 18. Finance and accounting

Implement an underlying double-entry accounting system with a simple shopkeeper-friendly interface.

Modules:

- Cashbook.
- Chart of accounts.
- General ledger.
- Cash accounts.
- Bank accounts.
- Digital wallet accounts.
- Accounts receivable.
- Accounts payable.
- Opening balances.
- Journal entries.
- Account transfers.
- Owner capital.
- Owner drawings.
- Daily cash closing.
- Bank reconciliation.
- Trial balance.
- Profit and loss.
- Balance sheet.

Accounting rules:

- Every posted journal must balance.
- Total debits must equal total credits.
- Customer advances are liabilities until applied.
- Supplier advances are assets until applied.
- Account transfers must not create revenue or expenses.
- Owner withdrawals must not be classified as business expenses.
- Profit must use cost of goods sold rather than total purchases.
- Inventory purchases must not automatically be treated as operating expenses.
- Posted transactions must be corrected using reversals or adjustment entries.

Use integer minor units or another exact decimal representation for financial calculations. Avoid floating-point money errors.

## 19. Expense management

Implement complete expense management.

Fields:

- Expense number.
- Expense category.
- Amount.
- Date.
- Payment account.
- Payment method.
- Description.
- Receipt attachment.
- Created by.

Default categories:

- Shop rent.
- Electricity.
- Salaries.
- Transportation.
- Stitching.
- Cutting.
- Packaging.
- Maintenance.
- Marketing.
- Miscellaneous.

Support expense reports, recurring expense configuration, search, filters and PDF/Excel exports.

Prevent duplicate financial entries when processing charges are already included in inventory costs.

## 20. Quotations and custom orders

Implement quotation creation, editing, PDF generation and conversion into sales.

Quotation statuses:

- Draft.
- Sent.
- Accepted.
- Rejected.
- Expired.
- Converted.

Custom order workflow:

- Customer inquiry.
- Measurement confirmation.
- Quotation approval.
- Advance payment.
- Material reservation.
- Processing.
- Quality inspection.
- Ready for delivery.
- Delivered.
- Completed.

Support custom dimensions, material selection, colors, manufacturing instructions, labor charges, estimated completion date and remaining payments.

Do not duplicate invoices or inventory deductions when converting quotations and orders into sales.

## 21. Returns and refunds

Implement:

- Full sales returns.
- Partial sales returns.
- Purchase returns.
- Product replacement.
- Damaged product returns.
- Cash refunds.
- Credit adjustments.

Validate original invoice quantities and previously returned quantities.

Automatically update inventory and financial records according to the return condition.

Damaged returns must not automatically become sellable stock.

## 22. Reports and analytics

Implement database-driven reports for:

- Daily sales.
- Monthly sales.
- Yearly sales.
- Product-wise sales.
- Category-wise sales.
- Customer-wise sales.
- Supplier-wise purchases.
- Purchase reports.
- Customer balances.
- Supplier balances.
- Receivable aging.
- Payable aging.
- Customer ledgers.
- Supplier ledgers.
- Stock valuation.
- Stock movements.
- Low-stock products.
- Inventory profitability.
- Gross profit.
- Net profit.
- Expenses.
- Cashbook.
- Cash flow.
- Trial balance.
- Balance sheet.
- Job work.
- Custom orders.
- Sales and purchase returns.
- Employee activity.

All applicable reports must support:

- Date ranges.
- Search.
- Filters.
- Pagination.
- Sorting.
- PDF export.
- Excel export.
- Print-friendly layouts.

Reports must reconcile with underlying transaction and accounting records.

## 23. Website content management

Allow administrators to manage public website content without editing source code.

Implement CRUD for:

- Homepage banners.
- Featured products.
- Product categories.
- Gallery images.
- About content.
- Services.
- FAQs.
- Testimonials.
- Blog posts.
- Contact details.
- WhatsApp number.
- Business address.
- Policies.
- SEO metadata.

Manage customer inquiries and quotation requests with statuses and internal notes.

Do not publish fabricated testimonials or business claims.

## 24. Database models

Design properly validated Mongoose schemas for:

- User.
- Role.
- Permission.
- Session.
- Category.
- Product.
- ProductVariant.
- Unit.
- Warehouse.
- Inventory.
- StockMovement.
- StockAdjustment.
- Customer.
- Supplier.
- Sale.
- SaleItem.
- SalesReturn.
- Purchase.
- PurchaseItem.
- PurchaseOrder.
- GoodsReceipt.
- PurchaseReturn.
- Payment.
- PaymentAllocation.
- Account.
- JournalEntry.
- JournalLine.
- Expense.
- ExpenseCategory.
- Quotation.
- Order.
- OrderItem.
- CustomOrder.
- JobWorkOrder.
- MaterialMovement.
- Notification.
- Banner.
- Gallery.
- Blog.
- FAQ.
- Testimonial.
- Inquiry.
- WebsitePage.
- AuditLog.
- Settings.
- BackupRecord.

Add appropriate unique constraints, indexes, timestamps, references and validation rules.

Use MongoDB transactions for multi-document financial and inventory operations. Configure MongoDB Atlas or a compatible replica-set environment.

Define the source of truth for each financial and inventory balance. Any cached or materialized balance must be transactionally maintained and reconcilable.

## 25. Backend API architecture

Use versioned REST APIs under /api/v1.

Required API groups:

```text
/api/v1/auth
/api/v1/users
/api/v1/roles
/api/v1/products
/api/v1/categories
/api/v1/units
/api/v1/inventory
/api/v1/warehouses
/api/v1/customers
/api/v1/suppliers
/api/v1/sales
/api/v1/purchases
/api/v1/purchase-orders
/api/v1/goods-receipts
/api/v1/payments
/api/v1/accounts
/api/v1/accounting
/api/v1/expenses
/api/v1/quotations
/api/v1/orders
/api/v1/custom-orders
/api/v1/job-work
/api/v1/returns
/api/v1/reports
/api/v1/dashboard
/api/v1/notifications
/api/v1/website
/api/v1/uploads
/api/v1/settings
/api/v1/audit-logs
```

Use consistent response structures, HTTP status codes, validation errors, pagination metadata and centralized error handling.

Separate public and protected data access.

Document APIs using OpenAPI or a Postman collection.

## 26. Reusable frontend components

Create reusable components for:

- Button.
- Input.
- Select.
- Searchable select.
- Date picker.
- Date range picker.
- Currency input.
- Quantity input.
- Measurement input.
- Data table.
- Pagination.
- Filter bar.
- Status badge.
- Metric card.
- Chart card.
- Page header.
- Breadcrumbs.
- Sidebar.
- Navbar.
- Mobile drawer.
- Confirmation dialog.
- Form dialog.
- Empty state.
- Loading skeleton.
- Error state.
- Image uploader.
- Product card.
- Invoice preview.
- Payment form.
- Customer selector.
- Supplier selector.
- Export menu.

Use consistent component APIs and shared formatting utilities.

## 27. Security requirements

Implement:

- Password hashing.
- Secure cookie configuration.
- Input validation.
- Role-based authorization.
- CORS configuration.
- CSRF protection for cookie-authenticated mutations.
- Rate limiting.
- Secure HTTP headers.
- NoSQL injection prevention.
- XSS protection.
- File upload validation.
- Environment variable validation.
- Session revocation.
- Sensitive data filtering.
- Audit logs.
- Financial transaction idempotency.
- Server-side price calculations.
- Server-side inventory validation.

Never expose database credentials, JWT secrets, Cloudinary secrets or administrator credentials.

Provide .env.example files without actual secrets.

## 28. Localization and business settings

Default settings:

- Currency: PKR.
- Time zone: Asia/Karachi.
- Date format: DD MMM YYYY.
- Language: English.
- Optional Urdu support.

Configurable settings:

- Business name.
- Logo.
- Address.
- Phone.
- WhatsApp.
- Email.
- Invoice prefix.
- Purchase prefix.
- Receipt prefix.
- Tax configuration.
- Default selling unit.
- Low-stock thresholds.
- Payment methods.
- Delivery charges.
- Online ordering availability.
- Invoice footer.
- Business opening hours.

Do not invent real contact information, tax registration details or business addresses.

## 29. SEO and performance

Implement:

- Next.js metadata.
- Dynamic product metadata.
- Canonical URLs.
- Open Graph metadata.
- Sitemap.
- Robots.txt.
- Product structured data.
- Organization structured data using verified business information.
- Optimized images.
- Lazy loading.
- Server-rendered public pages where appropriate.
- Efficient database queries.
- Server-side pagination.
- Appropriate cache invalidation.

Prevent indexing of admin pages and private customer account pages.

## 30. Testing requirements

Write and execute meaningful tests.

### Unit tests

Test:

- Measurement calculations.
- Unit conversions.
- Discounts.
- Invoice totals.
- Outstanding balances.
- Inventory costing.
- Payment allocation.
- Accounting journal balance.
- Profit calculation.

### Integration tests

Test:

- Authentication.
- Role permissions.
- Product CRUD.
- Customer CRUD.
- Supplier CRUD.
- Purchase posting.
- Sale posting.
- Partial payments.
- Sales returns.
- Purchase returns.
- Stock adjustments.
- Job work.
- Transaction rollback.
- Duplicate payment prevention.

### End-to-end tests

Test complete workflows:

1. Administrator login.
2. Create category and product.
3. Create supplier.
4. Purchase stock on credit.
5. Make partial supplier payment.
6. Create customer.
7. Sell products with partial payment.
8. Verify inventory deduction.
9. Verify customer outstanding balance.
10. Collect remaining customer payment.
11. Verify cashbook.
12. Return a sold product.
13. Generate invoice PDF.
14. Verify accounting reports.
15. Submit a public quotation request.
16. Complete a public website order.
17. Verify unauthorized users cannot access admin APIs.

Test desktop and mobile layouts at 320px, 375px, 390px, 768px, 1024px, 1440px and 1920px.

Use actual browser screenshots to identify and fix UI problems.

Do not claim that tests passed unless they were actually executed successfully.

## 31. Development execution plan

Do not attempt to generate the entire system as one unverified code dump.

Implement the project in structured phases.

### Phase 1 — Foundation

- Inspect existing repository.
- Create project architecture.
- Initialize frontend and backend.
- Install dependencies.
- Configure environment variables.
- Configure MongoDB.
- Establish design tokens.
- Create reusable UI components.
- Implement public and admin layouts.
- Implement authentication and authorization.

### Phase 2 — Products and inventory

- Categories.
- Products.
- Product variants.
- Units.
- Warehouses.
- Inventory.
- Stock movements.

### Phase 3 — Suppliers and purchases

- Supplier management.
- Purchases.
- Goods receiving.
- Supplier payments.
- Supplier ledger.
- Purchase returns.

### Phase 4 — Customers and sales

- Customer management.
- POS.
- Sales.
- Invoices.
- Customer payments.
- Customer ledger.
- Sales returns.

### Phase 5 — Accounting

- Financial accounts.
- Double-entry journal services.
- Cashbook.
- Expenses.
- Account transfers.
- Financial reports.

Establish the core accounting posting service before confirming financial transactions in earlier phases.

### Phase 6 — Tarpal-specific modules

- Custom measurement pricing.
- Quotations.
- Custom orders.
- Job work.
- Material sent and received tracking.

### Phase 7 — Public website

- Homepage.
- Product catalog.
- Categories.
- Product details.
- About.
- Contact.
- Services.
- Cart and checkout.
- Customer accounts.
- Order tracking.

### Phase 8 — Administration

- Dashboard analytics.
- CMS.
- Notifications.
- Employee management.
- Audit logs.
- Backup configuration.
- Advanced reports.

### Phase 9 — Quality assurance

- Execute all tests.
- Fix discovered defects.
- Perform responsive browser testing.
- Verify accounting consistency.
- Verify inventory consistency.
- Verify security.
- Run production builds.
- Prepare deployment documentation.

## 32. Autonomous execution instructions

Before writing code:

1. Inspect the repository and existing files.
2. Identify existing dependencies and functionality.
3. Create docs/REQUIREMENTS.md.
4. Create docs/ARCHITECTURE.md.
5. Create docs/DATABASE.md.
6. Create docs/IMPLEMENTATION_PLAN.md.
7. Create docs/PROGRESS.md.
8. Create docs/ACCOUNTING_RULES.md.
9. Document assumptions and unresolved business decisions.

Then begin implementation immediately.

After completing each phase:

- Run relevant tests.
- Run lint checks.
- Run production builds where applicable.
- Inspect errors.
- Fix issues before continuing.
- Update the progress document.
- Record completed and remaining requirements.

Continue autonomously where decisions are reversible and safe.

Ask for clarification only when a missing business decision, credential or external dependency genuinely blocks progress.

Never overwrite existing user data, delete unrelated files, expose secrets or deploy to production without authorization.

## 33. Strict implementation rules

- No non-functional buttons.
- No fake dashboard statistics.
- No placeholder pages presented as complete.
- No simulated successful API responses.
- No frontend-only financial calculations.
- No duplicate transaction posting.
- No direct editing of calculated financial balances.
- No permanent deletion of posted financial transactions.
- No inconsistent inventory updates.
- No unnecessary dependencies.
- No excessive animations.
- No broken navigation.
- No hardcoded administrator credentials.
- No misleading payment confirmations.
- No unfinished functionality hidden behind a success message.

Every visible action must work or be explicitly disabled with a meaningful explanation.

Use development-only seed data for demonstration and keep it separate from production data.

## 34. Final acceptance criteria

The application is complete when:

- All required public pages work.
- Admin authentication and permissions work.
- All required master-data CRUD operations work.
- Sales and purchases persist in MongoDB.
- Customer and supplier balances calculate correctly.
- Cash received and cash paid update financial accounts.
- Inventory movements reconcile with stock balances.
- Material sent and received records calculate pending quantities correctly.
- Financial journal entries balance.
- PDF invoices and reports generate successfully.
- Website products synchronize with admin-managed catalog data.
- Reports use real database records.
- Responsive layouts work without overflow.
- Loading, error and empty states are implemented.
- Automated tests pass.
- Production builds succeed.
- Setup and deployment instructions are documented.

## 35. Final deliverables

Provide:

- Complete Next.js frontend.
- Complete Express.js backend.
- MongoDB database schemas.
- API documentation.
- Development seed script.
- Environment variable examples.
- Test suites.
- Test execution report.
- Responsive UI screenshots.
- README with installation instructions.
- Deployment instructions.
- Requirements traceability checklist.
- Final implementation report.
- Clearly documented limitations and unresolved requirements.

Start by inspecting the project repository, creating the implementation plan and implementing Phase 1. Continue through the remaining phases in order, validating each module before moving forward.

The final result must look and function like a professional commercial ERP and e-commerce platform built for a real tarpaulin business.