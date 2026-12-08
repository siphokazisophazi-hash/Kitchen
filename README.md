# Mnyovu's Kitchen demo

A private, front-end-only restaurant demo built with plain HTML, CSS and JavaScript. Menu data is in `data/menu.js`; orders and demo records stay in the current browser's local storage.

## Run locally

From the project directory, start a static server:

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

Open <http://127.0.0.1:8765/>. A local server is required for service workers; they also require HTTPS when hosted outside localhost.

## Demo features

- Browse the weekly menu, add items, select pickup or delivery, and complete simulated payment.
- Track orders, submit a rating after delivery, and open a complaint.
- Use the **Driver demo** page to claim ready deliveries, verify customer delivery codes, and report delivery issues.
- Use the **Owner demo** page to update order statuses, review customer feedback, change menu availability/prices and specials, manage retention, search the archive, and import/export browser data.
- Select **Add sample records** on the owner page to populate demo orders and feedback. Reset demo data from that page when finished.

## Progressive web app

The web app manifest and service worker provide an installable app shell and offline access to pages and static files after the first successful online visit. Install availability depends on the browser and secure-context requirements. Browser storage is not synchronized between devices.

## Brand assets

- Browser icon: `favicon.ico`.
- Transparent logos: `assets/logo/logo.png` and `assets/logo/logo-dark.png`.
- Browser and install icons: `assets/icons/favicon-32.png`, `favicon-192.png`, `icon-192.png`, `icon-512.png`, `icon-512-maskable.png` and `apple-touch-icon.png`.
- Branded skyline: `assets/brand/design-hero.jpg`.
- Kitchen photos: `assets/kitchen/counter.jpg`, `storefront.jpg`, `delivery-bikes.jpg` and `owner-at-table.jpg`.
- Decorative food photos: `assets/food/plates.jpg`, `plate-full.jpg` and `platter.jpg`.

Photos showing people, including `owner-at-table.jpg`, need the owner's permission before the site goes public.

## Important limitations

This is a demo, not a production ordering system. It has no backend, real account authentication, live payments, or delivery integrations. Driver and owner names are demo labels, not access controls. Do not enter real customer, payment, or other sensitive information. The provided records and business details are sample data and should be confirmed before any real use.
