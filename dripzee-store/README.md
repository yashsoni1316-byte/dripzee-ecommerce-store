# DRIPZEE — India Streetwear E-Commerce Store

**Tagline:** `WEAR YOUR ATTITUDE.`
**Market:** India · **Currency:** INR (`₹`) · **Primary Payment:** Cash on Delivery (COD)

Full-stack e-commerce web application built for **DRIPZEE** using React, Vite, Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs, and Multer.

---

## Brand Identity & Drop-In Logo Assets

- **Colors:** Black (`#050505`), White (`#FFFFFF`), Metallic Silver (`#C0C0C0`)
- **Typography:** `Bebas Neue` (display headings) & `Montserrat` (navigation & body)
- **Wordmark & Monograms:** Located in `client/public/brand/`:
  - `dripzee-wordmark.svg` (bold italic DRIPZEE wordmark, no `®` symbol)
  - `dz-monogram.svg`
  - `dz-globe.svg`
  - Overwrite these `.svg` files directly with your finalized exported vectors without modifying code.

---

## Business Configuration

### 1. Dynamic Product Categories
Seeded with 8 streetwear categories (extensible anytime from **Admin Dashboard → Categories**):
1. Oversized T-shirts
2. Graphic T-shirts
3. Regular-fit T-shirts
4. Hoodies
5. Sweatshirts
6. Joggers
7. Cargo pants
8. Accessories

### 2. Drop 001 Sample Placeholders
- **Higher Perspective** (`Oversized T-shirts`, sample SKU `SAMPLE-DZ01-HP`)
- **Reality Check** (`Hoodies`, sample SKU `SAMPLE-DZ01-RC`)
- **Abstrakt** (`Graphic T-shirts`, sample SKU `SAMPLE-DZ01-AB`)

All sample prices, discount prices, SKUs, stock counts, and placeholder artwork can be replaced in **Admin Dashboard → Products** (including uploading local product images via `POST /api/upload`).

### 3. India-Focused Checkout & COD Lifecycle
- Validates **10-digit Indian mobile numbers** (`[6-9]\d{9}`) and **6-digit Indian PIN codes** (`[1-9]\d{5}`), with Address Line 1 (required), Address Line 2 (optional), City, and Indian State.
- **Cash on Delivery (COD)** is the primary payment method (`Pending` on placement; never marked `Paid` upon ordering). Administrators update payment status to `Paid` when the order is delivered and cash/UPI is collected.
- Payment service (`server/src/utils/paymentService.js`) preserves an extensible interface for future online payment gateway integration.

### 4. Configurable Shipping & 7-Stage Order Tracking
- Administrators can configure **Standard Shipping Charge (INR)** and **Free-Shipping Threshold (INR)** in **Admin Dashboard → Shipping & Settings** (`PUT /api/settings`).
- Supported order statuses: `Placed` → `Confirmed` → `Processing` → `Shipped` → `Out for Delivery` → `Delivered` (plus `Cancelled`).
- Administrators can attach a **Shipping Tracking Reference** and **Courier Name** to any order.

---

## Environment Setup & Running Locally

1. **Server environment** (`server/.env` from `server/.env.example`):
   ```bash
   cp server/.env.example server/.env
   ```
   Set `MONGODB_URI`, `JWT_SECRET`, `PORT`, and `CLIENT_URL`. Keep `.env` files and secrets out of git (`.gitignore` excludes `.env*` and `server/uploads/*`).

2. **Client environment** (`client/.env` from `client/.env.example`):
   ```bash
   cp client/.env.example client/.env
   ```

3. **Install dependencies & seed MongoDB:**
   ```bash
   cd server && npm install && npm run seed
   cd ../client && npm install
   ```
   Development seed accounts (change/remove before production):
   - **Admin:** `admin@dripzee.example` / `ChangeMeAdmin123!`
   - **Customer:** `customer@dripzee.example` / `Customer123!`

4. **Start Backend & Frontend:**
   ```bash
   # Terminal 1 (API on port 5001)
   cd server && npm run dev

   # Terminal 2 (Client on port 5173)
   cd client && npm run dev
   ```

5. **Run Verification Tests & Production Build:**
   ```bash
   # Backend integration test suite (requires local MongoDB running)
   cd server && npm test

   # Frontend production build
   cd client && npm run build
   ```
