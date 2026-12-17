# Solar marketplace

- Listings are public-read, seller-owned rows; buyer messages (marketplace_inquiries) are readable only by that buyer and that seller, with seller_id set by trigger — contact details never appear on the public page.
- Photos live in a private bucket (workspace blocks public buckets). Direct storage reads are owner-only; marketplace-photo-links issues short-lived links only for photos attached to visible listings or the verified seller's own uploads. Uploads are redrawn to JPEG in the browser, which drops phone location data.
- The seller's email is never sent to the browser: marketplace-notify-seller looks it up server-side after the buyer's own message row exists, and sends once (notified_at).
- Install help is a flag on the buyer's message, always labelled as a separate service, provider and cost (INSTALL_NOTICE) — the sale never includes installation. Only install-help requests also email the site owner a copy for installer coordination; the form discloses that sharing.
- Browse filters, search and sort run in the database with paged loads; rules live in tested model.ts.
