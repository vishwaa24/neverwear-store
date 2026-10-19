# NEVER WEAR: storefront + admin

Next.js 15 (App Router) · TypeScript · PostgreSQL (Prisma) · Redis/BullMQ · Razorpay · Shiprocket · Resend email · WhatsApp Cloud API.
The storefront is a faithful port of your **never-wear-v3.html** design (its CSS is used unchanged).

## Run it locally
```bash
npm install
cp .env.example .env            # fill in values (see below)
docker compose up -d            # local Postgres + Redis
npx prisma migrate dev --name init
npm run db:seed                 # 14 demo products from the v3 design + coupon NW10
# Windows PowerShell:  $env:ADMIN_PASSWORD="a-long-passphrase"   (Mac/Linux: export ADMIN_PASSWORD='a-long-passphrase')
npm run admin:create -- you@yourdomain.com "Your Name" OWNER
                                # prints a 2FA secret: add it to Google Authenticator
npm run dev                     # http://localhost:3000   sign in: /login   admin: /admin
npm run worker                  # in a 2nd terminal: sends emails/WhatsApp, creates shipments, expires unpaid orders
npm test                        # pure-logic tests (no DB needed)
```
Generate `ADMIN_ENC_KEY` with `openssl rand -hex 32`. Use Razorpay **test** keys first. Webhooks need a public URL (use `ngrok`): 
- Razorpay → Webhooks → `https://YOUR-URL/api/webhooks/razorpay`, events `payment.captured` + `order.paid`, set the secret in `RAZORPAY_WEBHOOK_SECRET`.
- Shiprocket → Settings → API → Webhooks → `https://YOUR-URL/api/webhooks/shiprocket`, token header `x-api-key` = `SHIPROCKET_WEBHOOK_TOKEN`.
- WhatsApp: create templates named exactly `order_confirmed`, `order_shipped`, `order_delivered` in Meta (body variables: {{1}} first name, {{2}} order no., {{3}} total / courier, {{4}} tracking link) and get them approved.

## What is built
**Storefront:** home, collection pages (filter by colour/price, sort), product page (colour, size, sold-out sizes, PIN check, size chart), wishlist, bag drawer + bag page, account-required checkout with Razorpay, customer sign-up/sign-in, order confirmation page, order tracking (order no. + phone), policy pages, search, newsletter with consent, SEO (sitemap, robots, product structured data).
**Admin (/admin):** shared sign-in at `/login`, with password + authenticator-code verification for admins, roles (OWNER / STAFF / SUPPORT), dashboard, products (create/edit, variants, stock, prices, local image uploads), discount code management (percentage and fixed-amount codes), homepage content editor, orders (pack, ship, create Shiprocket shipment, full refund), customers, audit log of every change.
**Backend:** server-side pricing, atomic stock reservation, idempotent signature-verified Razorpay + Shiprocket webhooks, auto-refund of late payments, retrying notification queue that never double-sends, 30-minute release of unpaid stock.

Discount codes can be percentage-based or fixed-amount. Optional per-customer limits are enforced against the phone number entered at checkout; pending checkouts reserve a use, and cancelled orders do not count.

In non-production environments, checkout offers an unpaid test-order option alongside normal payment (or on its own when Razorpay is not configured). It creates an order without initiating payment or fulfillment; the order and reserved stock are automatically cancelled/released after 30 minutes. Test orders do not consume the coupon's global uses-remaining allowance. The server rejects this option in production regardless of client input.

## Changes made to the v3 design (on purpose)
- Fake star ratings, "verified buyer" reviews and the fake @neverwear community tiles were **removed** (fake reviews are illegal under India's consumer rules). Community tiles appear only when you add 3+ real photos in Admin → Homepage. Reviews need a verified-purchase system (not built).
- Prices/discount % are computed from real prices; the NW10 code is validated on the server.
- "Cash on delivery available" copy was removed: **COD is not built** (needs OTP verification + RTO protection).
- The size-guide table was formulaic (not real measurements). It now shows only when you enter real measurements per product.
- Checkout requires a signed-in customer account. Customers can create an account at `/login`; orders are linked to the account that placed them. Order tracking remains available by order number and phone.

## NOT built yet / needs your work (do not skip)
1. **I could not run or compile this in my sandbox** (no network). Expect a few small fixes on first `npm install && npm run dev`. Run `npm run typecheck` first.
2. Automated tests for the DB/payment flows (Playwright + a Razorpay test-mode run) are not written. Do a full test-mode order, including a cancelled payment and a duplicate webhook, before going live.
3. Returns/exchange request screens + reverse pickup, COD with OTP, reviews, back-in-stock alerts, abandoned-cart reminders, partial refunds, Tamil/English toggle.
4. Policy pages are starter text: have them reviewed (Razorpay and the DPDP Act require accurate ones). Set the correct GST HSN codes with your CA.
5. Security before launch: Cloudflare in front, admin on an IP allowlist/Cloudflare Access if possible, managed Postgres with encryption + tested backups, secrets in a secret manager, `npm audit`, a professional penetration test. Rotate any key that ever touches chat/Git.
6. Replace the Unsplash placeholder photos with your own (Cloudinary).

## Product image uploads
Product images uploaded from Admin → Products → Edit are stored in `public/uploads/products` and served directly by Next.js. Back up this directory with the database. Hosts with ephemeral or read-only application filesystems need a persistent volume mounted at this path; otherwise use a durable image service such as Cloudinary before deploying.
