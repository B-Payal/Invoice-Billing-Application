# Multi-Business Billing & Invoice Management System

A full-stack billing and GST invoice management application built for a single owner operating three businesses/firms. Products and customers are shared across the owner's firms (strictly isolated per user account), while invoices, serial numbers, dashboards, and history remain separated by firm.

## Tech Stack

- **Backend:** Node.js, Express 5, TypeScript, PostgreSQL, Prisma ORM 6.x, Zod v4, JWT, bcrypt, PDFKit
- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Axios

## Key Features

- **Owner & Firm Isolation:** Single owner dashboard with a persistent **Active Firm selector**. Each user account can only access its own businesses, products, customers, and invoices.
- **Shared Master Data:** Products and customers are shared across all three firms under the same owner account, with safe soft-deactivation when referenced by historical invoices.
- **Manual Serial Numbers & Date Picker:** Enter any invoice date via calendar picker and any manual invoice serial number. Duplicate invoice numbers are rejected within the same firm while allowed across different firms.
- **Exact Decimal GST Calculation (18% Split):** Pure BigInt scaled decimal arithmetic (no floating-point rounding errors), shared identically between backend and frontend:
  - `Taxable Amount = Quantity × Rate` (rounded half-up to 2 decimals)
  - `CGST = Taxable Amount × 9%`
  - `SGST = Taxable Amount × 9%`
  - `Total GST = CGST + SGST`
  - `Item Total = Taxable Amount + CGST + SGST`
  - `IGST = 0.00` (current intra-state workflow)
- **Automatic Amount in Words:** Converts final payable amounts into Indian currency words (`Thousand`, `Lakh`, `Crore`, and `Paise`).
- **Immutable Snapshots:** Invoices store complete snapshots of firm details (name, legal name, GSTIN, address, contact, logo, template, accent color, bank details, UPI, terms, signatory label), customer details, and product line items so future master-data edits never alter historical bills.
- **Firm-Specific A4 Templates & PDF Export:** Supports `classic`, `modern`, and `compact` invoice templates with custom accent color, bank details, and signatory label. Both browser **Print (A4)** (`@media print` CSS) and server-side **Download PDF** (`/api/invoices/:id/pdf` via PDFKit) render clean A4 invoices.
- **Invoice Lifecycle:** Save Draft → Edit Draft → Finalize (locks invoice permanently) → Cancel (preserves record for audit with optional reason). Only `DRAFT` invoices may be edited or deleted.
- **Firm-Scoped Dashboard:** Total invoices (with draft/finalized/cancelled breakdown), total billed amount (`FINALIZED` only), 6-month billing summary, recent invoices, shared active customers/products counts, and quick action to generate a new invoice.

> **Sample Invoice Template Note:** No sample bill images/PDFs were attached in the workspace, so three standard Indian GST Tax Invoice A4 layouts (`classic`, `modern`, `compact`) were implemented. Share sample bills for each firm to customize their exact field placement and styling.

## Project Structure

```
invoice/
├── prisma/
│   ├── schema.prisma          # User, Business, Product, Client, Invoice, InvoiceItem models
│   └── migrations/            # Applied Prisma SQL migrations
├── src/
│   ├── config/                # Validated env config & Prisma client
│   ├── controllers/           # Thin HTTP handlers
│   ├── middlewares/           # JWT auth, Zod validation, 404, global error handler
│   ├── routes/                # Express routes (auth, businesses, products, clients, invoices, dashboard)
│   ├── services/              # Business logic, Prisma transactions & PDFKit generator
│   ├── types/                 # Shared API types & Express Request augmentation
│   ├── utils/                 # invoiceCalculator (BigInt), amountInWords, AppError, jwt, bcrypt
│   ├── validators/            # Strict Zod DTO schemas
│   ├── app.ts
│   └── server.ts
├── frontend/
│   ├── src/
│   │   ├── api/               # Axios client & API modules
│   │   ├── components/        # Layout (Firm Selector), InvoicePreview, SearchableSelect, UI kit
│   │   ├── context/           # AuthContext & FirmContext
│   │   ├── pages/             # Dashboard, InvoiceForm, InvoiceView, Invoices, Businesses, Products, Clients, Auth
│   │   ├── utils/             # invoiceCalculator & amountInWords (parity with backend)
│   │   └── types/
│   └── package.json
├── .env.example
└── package.json
```

## Setup & Installation

### 1. Backend Environment

Copy `.env.example` to `.env` and configure PostgreSQL and `JWT_SECRET` (minimum 32 characters):

```bash
cp .env.example .env
```

Generate a strong JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Install Dependencies

```bash
npm install
npm --prefix frontend install
```

### 3. Authorized User Seeding (No Public Signup)

Public signup/registration is **disabled** (`POST /api/auth/register` is removed and there is no signup page). Seed your 2–3 authorized accounts securely using either:

```bash
# Option A: Seed one user via CLI flags
npm run seed:user -- --email owner@example.com --password "StrongPassword123!"

# Option B: Seed multiple users via SEED_USERS env variable (PowerShell)
$env:SEED_USERS='[{"email":"owner@example.com","password":"StrongPassword123!"},{"email":"manager@example.com","password":"AnotherStrongPassword1!"}]'
npm run prisma:seed
```

The seed script hashes passwords with bcrypt (cost 12), is idempotent (skips existing emails unless `--update-password` is passed), and never stores plaintext passwords in source control.

### 3. Database Migrations & Prisma Client

```bash
npm run prisma:validate
npm run prisma:generate
npx prisma migrate deploy
```

For schema evolution in development:

```bash
npm run prisma:migrate
```

### 4. Frontend Environment

```bash
cp frontend/.env.example frontend/.env
```

## Running the App

```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev

# Terminal 2 — Frontend UI (http://localhost:5173)
npm --prefix frontend run dev
```

## Build & Type Check

```bash
# Backend
npm run typecheck
npm run build
npm start

# Frontend
npm --prefix frontend run build
```

## API Endpoints

All endpoints (except `/api/health` and `/api/auth/login`) require `Authorization: Bearer <token>`. Public registration is disabled.

| Group | Method | Path | Purpose |
| --- | --- | --- | --- |
| Health | GET | `/api/health` | Service status |
| Auth | POST | `/api/auth/login` | Login & receive JWT |
| Auth | GET | `/api/auth/me` | Current user profile |
| Dashboard | GET | `/api/dashboard?businessId=` | Firm-scoped KPIs, monthly summary & recent bills |
| Businesses | GET / POST | `/api/businesses` | List / create owned firm |
| Businesses | GET / PATCH / DELETE | `/api/businesses/:id` | Read / update / delete (if no invoices) |
| Products | GET / POST | `/api/products` | List (paginated, search, `isActive`) / create owned product |
| Products | GET / PATCH / DELETE | `/api/products/:id` | Read / update / soft-deactivate if used |
| Clients | GET / POST | `/api/clients` | List (paginated, search, `isActive`) / create owned customer |
| Clients | GET / PATCH / DELETE | `/api/clients/:id` | Read / update / soft-deactivate if used |
| Invoices | GET / POST | `/api/invoices` | List (firm, status, search, `fromDate`, `toDate`) / create draft or finalized |
| Invoices | GET / PATCH / DELETE | `/api/invoices/:id` | View detail / edit draft / delete draft only |
| Invoices | POST | `/api/invoices/:id/finalize` | Finalize draft (locks record) |
| Invoices | POST | `/api/invoices/:id/cancel` | Cancel invoice (preserves audit record) |
| Invoices | GET | `/api/invoices/:id/pdf` | Download A4 PDF generated via PDFKit |

## Assumptions & Notes

- **Fixed GST Split:** All invoice items currently calculate 18% GST split into 9% CGST + 9% SGST (IGST = 0). `Product.defaultGstRate` defaults to `18` and remains stored on the table if per-product tax slabs are added later.
- **PDF Currency Label:** Server-generated PDFs format currency as `Rs.` (rather than the `₹` glyph) because standard PDF Helvetica (WinAnsiEncoding) does not embed `U+20B9`; HTML/print previews render `₹`.
- **Template Parity:** Three configurable templates (`classic`, `modern`, `compact`) are provided with identical styling across web preview/print and PDFKit output. Provide the actual sample bills to match exact column placement/borders.
