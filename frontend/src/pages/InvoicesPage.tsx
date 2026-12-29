import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { extractApiError } from "../api/client";
import { downloadInvoicePdf, fetchInvoices } from "../api/invoices";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { Pagination } from "../components/ui/Pagination";
import { Table, type TableColumn } from "../components/ui/Table";
import { useFirm } from "../context/FirmContext";
import type { InvoiceStatus, InvoiceSummary, PaginationMeta } from "../types";
import { formatIndianCurrency } from "../utils/invoiceCalculator";

const defaultMeta: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
};

const statusBadgeClasses: Record<InvoiceStatus, string> = {
  DRAFT: "bg-amber-100 text-amber-800",
  FINALIZED: "bg-emerald-100 text-emerald-800",
  CANCELLED: "bg-red-100 text-red-800",
};

export function InvoicesPage() {
  const { businesses, activeFirmId, setActiveFirmId, loadingFirms } = useFirm();

  const [invoices, setInvoices] = useState<InvoiceSummary[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(defaultMeta);
  const [status, setStatus] = useState<"" | InvoiceStatus>("");
  const [search, setSearch] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadInvoices = useCallback(async () => {
    if (loadingFirms) return;
    setLoading(true);
    setError(null);
    try {
      const response = await fetchInvoices({
        page,
        limit: 10,
        businessId: activeFirmId || undefined,
        status: status || undefined,
        search: search.trim() || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
      setInvoices(response.data);
      setMeta(response.meta);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, activeFirmId, status, search, fromDate, toDate, loadingFirms]);

  useEffect(() => {
    void loadInvoices();
  }, [loadInvoices]);

  async function handlePdf(inv: InvoiceSummary) {
    setDownloadingId(inv.id);
    setError(null);
    try {
      await downloadInvoicePdf(inv.id, inv.invoiceNumber);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setDownloadingId(null);
    }
  }

  const columns: TableColumn<InvoiceSummary>[] = [
    {
      key: "number",
      header: "Invoice #",
      render: (row) => (
        <Link
          to={`/invoices/${row.id}`}
          className="font-mono text-xs font-semibold text-emerald-950 underline hover:text-emerald-800"
        >
          {row.invoiceNumber ?? "DRAFT (Unnumbered)"}
        </Link>
      ),
    },
    {
      key: "client",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-medium text-emerald-950">{row.clientName ?? "—"}</p>
          {row.clientGstin && (
            <p className="font-mono text-[11px] text-emerald-700">
              {row.clientGstin}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (row) =>
        new Date(row.invoiceDate).toLocaleDateString("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        }),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusBadgeClasses[row.status]}`}
        >
          {row.status}
        </span>
      ),
    },
    {
      key: "total",
      header: "Final Amount",
      className: "text-right whitespace-nowrap",
      render: (row) => (
        <span className="font-semibold text-emerald-950">
          {formatIndianCurrency(row.totalAmount)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right whitespace-nowrap",
      render: (row) => (
        <div className="inline-flex gap-1.5">
          <Link to={`/invoices/${row.id}`}>
            <Button variant="secondary" size="sm">
              View
            </Button>
          </Link>
          {row.status === "DRAFT" && (
            <Link to={`/invoices/${row.id}/edit`}>
              <Button variant="secondary" size="sm">
                Edit
              </Button>
            </Link>
          )}
          <Button
            variant="ghost"
            size="sm"
            loading={downloadingId === row.id}
            onClick={() => void handlePdf(row)}
          >
            PDF
          </Button>
        </div>
      ),
    },
  ];

  const activeFirm = businesses.find((b) => b.id === activeFirmId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Invoice History</h1>
          <p className="mt-1 text-sm text-emerald-700">
            {activeFirm
              ? `Invoices for ${activeFirm.legalName} (${activeFirm.gstin}).`
              : "Separated invoice records by business firm."}
          </p>
        </div>
        <Link to="/invoices/new">
          <Button>+ New Invoice</Button>
        </Link>
      </div>

      {/* Filters */}
      <div className="grid gap-3 rounded-lg border border-emerald-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-1">
          <label className="text-xs font-medium text-emerald-700">Firm</label>
          <select
            value={activeFirmId}
            onChange={(e) => {
              setActiveFirmId(e.target.value);
              setPage(1);
            }}
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            {businesses.length === 0 && (
              <option value="">No firms available</option>
            )}
            {businesses.map((biz) => (
              <option key={biz.id} value={biz.id}>
                {biz.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-emerald-700">Search</label>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Invoice # or customer..."
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-emerald-700">Status</label>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as "" | InvoiceStatus);
              setPage(1);
            }}
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          >
            <option value="">All statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="FINALIZED">Finalized</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-emerald-700">
            From Date
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-emerald-700">To Date</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Table
        columns={columns}
        rows={invoices}
        rowKey={(row) => row.id}
        loading={loading || loadingFirms}
        emptyMessage="No invoices match the current filters."
        footer={<Pagination meta={meta} onPageChange={setPage} />}
      />
    </div>
  );
}
