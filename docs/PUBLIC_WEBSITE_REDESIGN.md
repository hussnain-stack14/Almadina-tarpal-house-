# Public website redesign

## What changed

The previous storefront split a single product image from its headline, repeated that image across cards and put primary navigation on a second row. The new storefront uses a forest green and warm white palette with industrial gold accents, local Manrope headings and Inter body text. A compact contact strip and sticky header keep product discovery and inquiries within reach. Mobile uses a native modal drawer and a separate composition for the cover photograph.

The [industry homepage](https://www.datatarpal.com/) and [contact page](https://www.datatarpal.com/contact.html) informed the grouping of company information, products and direct inquiries. The standalone reference product page was inaccessible. No supplier contact details, imagery or claims were copied.

- **Home and About** use locally stored editorial illustrations of reinforced fabric, rolls, measuring, transport and agriculture. Generated scenes illustrate applications. They do not document Almadina facilities, products or staff.
- **Categories, products and search** use published records, active category names, material filters, search, count, sorting, progressive product display and a mobile filter drawer. The public product response adds categoryName while retaining the existing category ID. No database migration is needed.
- **Product details** support thumbnail selection, hover magnification, a zoomable lightbox, quantity, specification table, matching variants, related items and product-specific inquiries. Merchant photos take priority. The current model supplies one product image. Additional views are marked as illustrations.
- **Contact, custom orders, quotation and wholesale** share an inquiry form. Product selection, company, measurements, material and quantity go into the existing quotation notes field. Successful submissions return a reference. The API limit is 1,500 characters for the combined notes.
- **Cart, checkout, authentication, account, order history, tracking and confirmation** retain their workflows. Public styles are scoped to the storefront and customer workspace. The admin dashboard and accounting logic were left intact. Added ordering and privacy information and a branded missing-page view.

## Motion and accessibility

CSS handles the headline entrance, gradual hero zoom, header transition, drawer, button feedback, image scaling and supported desktop scroll-driven parallax and image masks. IntersectionObserver loads Framer Motion for selected sections entering the viewport. Content remains visible without initialization. Reduced-motion styling disables transitions and animated effects. Dialogs support native keyboard dismissal. Transaction forms have no scroll effects.

## Screenshots

[Desktop preview](screenshots/verified/cover-1440.jpg) · [Mobile preview](screenshots/verified/cover-375.jpg)

| Surface | Desktop | Mobile |
| --- | --- | --- |
| Home before | [1440](screenshots/public-before/home-1440.png) | [375](screenshots/public-before/home-375.png) |
| Home after | [1440](screenshots/verified/home-1440.png) | [375](screenshots/verified/home-375.png) |
| Catalog before | [1440](screenshots/public-before/catalog-1440.png) | [375](screenshots/public-before/catalog-375.png) |
| Catalog after | [1440](screenshots/verified/catalog-1440.png) | [375](screenshots/verified/catalog-375.png) |
| Categories | [1440](screenshots/verified/directory-1440.png) | [375](screenshots/verified/directory-375.png) |
| Product | [1440](screenshots/verified/detail-1440.png) | [375](screenshots/verified/detail-375.png) |
| About | [1440](screenshots/verified/about-1440.png) | [375](screenshots/verified/about-375.png) |
| Contact | [1440](screenshots/verified/contact-1440.png) | [375](screenshots/verified/contact-375.png) |
| Checkout | [1440](screenshots/verified/checkout-1440.png) | [375](screenshots/verified/checkout-375.png) |

[All captures](screenshots/verified/) include synthetic data. The fixture has a single published product. Empty space to the right of a single card is intentional. No duplicate products or invented figures were used to fill the grid.

## Limits and publication checks

- The catalog still returns at most 100 published products. The directory reflects those products. Exact stock is private, so customers see that availability requires confirmation.
- The settings API provides contact and branding fields. Phone, email, address, logo and WhatsApp are conditional. No verified map destination, opening hours or social profiles were supplied. Verify these with the business before publishing them.
- There were no existing separate service, gallery, FAQ or blog routes. Services and imagery are covered in the main site. No placeholder blog or FAQ was added. Have the business review the ordering and privacy wording.
- The checks use desktop Chrome at simulated viewport widths. They do not establish physical-device performance, field Core Web Vitals or production release readiness. The [existing release gates](PRODUCTION_READINESS_REPORT.md) still apply.

## Performance comparison

Chrome ran three homepage navigations against each local QA build after a shop transaction fixture was created. The test waits for the Explore products link, catalog loading to finish and eager images to decode. Encoded resource sizes include cached entries. This is a small local comparison with a warm image optimizer, not a measurement of real-user network traffic or LCP.

| Median | Before | After |
| --- | ---: | ---: |
| Ready time in milliseconds | 83 | 167 |
| Encoded image bytes | 70500 | 204280 |
| Encoded JavaScript bytes | 174503 | 179871 |

[Before samples](redesign-before.json) 171, 83, 72 ms. [After samples](redesign-after.json) 272, 167, 128 ms. The full-width photograph and additional editorial images increase image cost. An intermediate run measured 236 ms median before responsive image tuning. The final version adds narrower source widths and uses quality 60 for priority photography. Below-fold imagery is lazy-loaded and the scroll animation library loads on demand.

## Verification

- Backend ESLint passed. Vitest passed 24 tests in six files on isolated replica sets.
- Frontend ESLint, QA build and production webpack build passed. Chrome passed a 390 px smoke run against the local Next development server.
- All 13 Chrome tests passed in 1.3 minutes. The shopkeeper audit passed separately in 27.1 seconds. The main Chrome suite covers the buyer journey, staff workflows, account access, retries, session refresh, invalid input, catalog search, keyboard menu dismissal, reduced motion, hover zoom, lightbox, quote selection, contact submission, filtering, checkout and cancellation. The separate shopkeeper test starts from an empty ledger.
- Tested 320, 375, 390, 768, 1024, 1440 and 1920 CSS pixels. Reviewed desktop and mobile screenshots. Adjusted the header overlay, dark-section text contrast, image sizing and control spacing. A rebuild interrupted one shop audit and a concurrent launch found an occupied test port. Final checks ran serially against an unchanged build.
