import { Link } from "react-router-dom";

export function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-emerald-50 via-green-50 to-emerald-100 px-6 py-12 text-emerald-950">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-300/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 right-1/4 h-80 w-80 rounded-full bg-green-300/25 blur-3xl"
      />

      <main className="relative z-10 mx-auto max-w-2xl text-center">
        <p className="mb-4 inline-block rounded-full border border-emerald-300 bg-white/80 px-4 py-1 text-xs font-medium uppercase tracking-widest text-emerald-800">
          Billing &amp; Invoice Portal
        </p>

        <h1 className="text-4xl font-extrabold tracking-tight text-emerald-950 sm:text-6xl">
          Ahlawat Industries
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-emerald-800 sm:text-lg">
          A centralized GST billing and invoice management system for managing
          multiple firms, shared customers and products, automatic CGST/SGST
          calculations, and print-ready tax invoices in one place.
        </p>

        <div className="mt-10 flex items-center justify-center">
          <Link
            to="/login"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-700 px-8 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 focus:ring-offset-emerald-50"
          >
            Login
          </Link>
        </div>
      </main>
    </div>
  );
}
