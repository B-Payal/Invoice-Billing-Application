import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractApiError } from "../api/client";
import { fetchDashboardSummary } from "../api/dashboard";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { useFirm } from "../context/FirmContext";
import type { DashboardSummary, InvoiceStatus } from "../types";
import { formatIndianCurrency } from "../utils/invoiceCalculator";

const statusBadgeClasses: Record<InvoiceStatus, string> = {
  DRAFT: "bg-amber-100 text-amber-800",
  FINALIZED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function DashboardPage() {
  const { activeFirm, activeFirmId, businesses, loadingFirms } = useFirm();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loadingFirms) return;
    let active = true;

    setLoading(true);
    setError(null);
    fetchDashboardSummary(activeFirmId || undefined)
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(extractApiError(err).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeFirmId, loadingFirms]);

  const maxMonthlyAmount = summary
    ? Math.max(
        1,
        ...summary.monthlySummary.map((m) => Number(m.totalAmount) || 0)
      )
    : 1;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Dashboard</h1>
          <p className="mt-1 text-sm text-emerald-700">
            {activeFirm
              ? `Showing billing overview for ${activeFirm.legalName} (${activeFirm.gstin})`
              : "Add a business firm to start generating GST invoices."}
          </p>
        </div>
        <div className="flex gap-2">
          {activeFirm ? (
            <Link to="/invoices/new">
              <Button>+ Generate New Invoice</Button>
            </Link>
          ) : (
            <Link to="/businesses">
              <Button>+ Add Business Firm</Button>
            </Link>
          )}
        </div>
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {businesses.length === 0 && !loadingFirms && (
        <Alert variant="info" title="Get Started">
          No businesses configured yet. Create your firms under{" "}
          <Link to="/businesses" className="font-semibold underline">
            Businesses
          </Link>{" "}
          to unlock firm-separated invoicing and reporting.
        </Alert>
      )}

      {loading || loadingFirms ? (
        <Spinner label="Loading firm dashboard..." />
      ) : summary ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-emerald-200 bg-white p-5">
              <p className="text-sm font-medium text-emerald-700">
                Total Invoices ({activeFirm?.name ?? "No firm"})
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-950">
                {summary.totalInvoices}
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                {summary.finalizedCount} finalized • {summary.draftCount} draft
                • {summary.cancelledCount} cancelled
              </p>
            </div>

            <div className="rounded-lg border border-emerald-200 bg-white p-5">
              <p className="text-sm font-medium text-emerald-700">
                Total Billed Amount
              </p>
              <p className="mt-2 text-2xl font-bold text-emerald-950">
                {formatIndianCurrency(summary.totalBilledAmount)}
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                Finalized invoices for selected firm only
              </p>
            </div>

            <Link
              to="/clients"
              className="rounded-lg border border-emerald-200 bg-white p-5 transition-colors hover:border-emerald-400"
            >
              <p className="text-sm font-medium text-emerald-700">
                Shared Customers
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-950">
                {summary.totalCustomers}
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                Active customers shared across all firms
              </p>
            </Link>

            <Link
              to="/products"
              className="rounded-lg border border-emerald-200 bg-white p-5 transition-colors hover:border-emerald-400"
            >
              <p className="text-sm font-medium text-emerald-700">
                Shared Products
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-950">
                {summary.totalProducts}
              </p>
              <p className="mt-2 text-xs text-emerald-700">
                Active catalog shared across all firms
              </p>
            </Link>
          </div>

          {activeFirm && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Monthly Billing Summary */}
              <div className="rounded-lg border border-emerald-200 bg-white p-5 lg:col-span-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-emerald-950">
                    Monthly Billing Summary
                  </h2>
                  <span className="text-xs text-emerald-700">
                    Last 6 months (Finalized)
                  </span>
                </div>
                <div className="space-y-3">
                  {summary.monthlySummary.map((item) => {
                    const numeric = Number(item.totalAmount) || 0;
                    const pct = Math.round((numeric / maxMonthlyAmount) * 100);
                    return (
                      <div key={item.month} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-emerald-800">
                            {item.label} ({item.invoiceCount}{" "}
                            {item.invoiceCount === 1 ? "bill" : "bills"})
                          </span>
                          <span className="font-semibold text-emerald-950">
                            {formatIndianCurrency(item.totalAmount)}
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                          <div
                            className="h-full rounded-full bg-emerald-800 transition-all"
                            style={{ width: `${numeric > 0 ? Math.max(pct, 3) : 0}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recent Invoices */}
              <div className="rounded-lg border border-emerald-200 bg-white p-5 lg:col-span-6">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-semibold text-emerald-950">
                    Recent Invoices
                  </h2>
                  <Link
                    to="/invoices"
                    className="text-xs font-medium text-emerald-800 underline hover:text-emerald-950"
                  >
                    View all
                  </Link>
                </div>

                {summary.recentInvoices.length === 0 ? (
                  <p className="py-6 text-center text-sm text-emerald-700">
                    No invoices created for {activeFirm.name} yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-emerald-100">
                    {summary.recentInvoices.map((inv) => (
                      <li key={inv.id}>
                        <Link
                          to={`/invoices/${inv.id}`}
                          className="flex items-center justify-between gap-3 py-3 text-sm hover:bg-emerald-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-emerald-950">
                              <span className="font-mono text-xs">
                                {inv.invoiceNumber ?? "DRAFT"}
                              </span>{" "}
                              — {inv.clientName ?? "No customer"}{" "}
                              <span className="ml-1 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">
                                {inv.billingMode === "WITH_GST"
                                  ? "GST"
                                  : "Receipt"}
                              </span>
                            </p>
                            <p className="text-xs text-emerald-700">
                              {new Date(inv.invoiceDate).toLocaleDateString(
                                "en-IN",
                                { timeZone: "UTC" }
                              )}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-semibold text-emerald-950">
                              {formatIndianCurrency(inv.totalAmount)}
                            </p>
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${statusBadgeClasses[inv.status]}`}
                            >
                              {inv.status}
                            </span>
                          </div>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
