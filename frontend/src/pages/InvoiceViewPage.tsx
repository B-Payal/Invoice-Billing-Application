import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractApiError } from "../api/client";
import {
  cancelInvoice,
  deleteDraftInvoice,
  downloadInvoicePdf,
  fetchInvoiceById,
  finalizeInvoice,
} from "../api/invoices";
import { InvoicePreview } from "../components/InvoicePreview";
import { ReceiptPreview } from "../components/ReceiptPreview";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { InputField, TextAreaField } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { Spinner } from "../components/ui/Spinner";
import type { Invoice } from "../types";

export function InvoiceViewPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Finalize modal (in case draft needs serial number)
  const [finalizeOpen, setFinalizeOpen] = useState(false);
  const [finalizeNumber, setFinalizeNumber] = useState("");

  // Cancel modal
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const loadInvoice = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchInvoiceById(id);
      setInvoice(data);
      setFinalizeNumber(data.invoiceNumber ?? "");
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void loadInvoice();
  }, [loadInvoice]);

  async function handleDownloadPdf() {
    if (!invoice) return;
    setBusyAction("pdf");
    setError(null);
    try {
      await downloadInvoicePdf(
        invoice.id,
        invoice.invoiceNumber,
        invoice.billingMode
      );
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFinalize(e: FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setBusyAction("finalize");
    setError(null);
    try {
      const updated = await finalizeInvoice(invoice.id, {
        invoiceNumber: finalizeNumber.trim() || null,
      });
      setInvoice(updated);
      setFinalizeOpen(false);
      setSuccess("Invoice finalized successfully.");
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleCancel(e: FormEvent) {
    e.preventDefault();
    if (!invoice) return;
    setBusyAction("cancel");
    setError(null);
    try {
      const updated = await cancelInvoice(invoice.id, cancelReason.trim());
      setInvoice(updated);
      setCancelOpen(false);
      setCancelReason("");
      setSuccess("Invoice cancelled and preserved for audit history.");
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDeleteDraft() {
    if (!invoice) return;
    const ok = window.confirm(
      "Permanently delete this DRAFT invoice? This cannot be undone."
    );
    if (!ok) return;

    setBusyAction("delete");
    setError(null);
    try {
      await deleteDraftInvoice(invoice.id);
      navigate("/invoices", { replace: true });
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setBusyAction(null);
    }
  }

  if (loading) {
    return <Spinner label="Loading invoice..." />;
  }

  if (!invoice) {
    return (
      <div className="space-y-4">
        <Alert variant="error">{error ?? "Invoice not found."}</Alert>
        <Link to="/invoices">
          <Button variant="secondary">Back to Invoice History</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Toolbar hidden during print */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/invoices">
            <Button variant="secondary" size="sm">
              &larr; Back
            </Button>
          </Link>
          <div>
            <h1 className="text-lg font-bold text-emerald-950">
              {invoice.invoiceNumber ??
                (invoice.billingMode === "WITH_GST"
                  ? "Draft Invoice"
                  : "Draft Receipt")}
            </h1>
            <p className="text-xs text-emerald-700">
              {invoice.billingMode === "WITH_GST"
                ? `With GST • ${invoice.businessName}`
                : "Without GST (Normal Receipt)"}{" "}
              • Status: {invoice.status}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {invoice.status === "DRAFT" && (
            <>
              <Link to={`/invoices/${invoice.id}/edit`}>
                <Button variant="secondary" size="sm">
                  Edit Draft
                </Button>
              </Link>
              <Button
                size="sm"
                onClick={() => setFinalizeOpen(true)}
                disabled={busyAction !== null}
              >
                Finalize
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={busyAction === "delete"}
                onClick={() => void handleDeleteDraft()}
              >
                Delete Draft
              </Button>
            </>
          )}

          {invoice.status !== "CANCELLED" && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setCancelOpen(true)}
              disabled={busyAction !== null}
            >
              Cancel Invoice
            </Button>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
          >
            Print (A4)
          </Button>
          <Button
            size="sm"
            loading={busyAction === "pdf"}
            onClick={() => void handleDownloadPdf()}
          >
            Download PDF
          </Button>
        </div>
      </div>

      {error && (
        <div className="no-print">
          <Alert variant="error" onDismiss={() => setError(null)}>
            {error}
          </Alert>
        </div>
      )}
      {success && (
        <div className="no-print">
          <Alert variant="success" onDismiss={() => setSuccess(null)}>
            {success}
          </Alert>
        </div>
      )}

      {invoice.billingMode === "WITHOUT_GST" ? (
        <ReceiptPreview invoice={invoice} />
      ) : (
        <InvoicePreview invoice={invoice} />
      )}

      {/* Finalize Modal */}
      <Modal
        open={finalizeOpen}
        title="Finalize Invoice"
        onClose={() => setFinalizeOpen(false)}
      >
        <form onSubmit={handleFinalize} className="space-y-4">
          <p className="text-sm text-emerald-700">
            Finalizing locks this invoice permanently. Business, customer, and
            item snapshots cannot be modified after finalization.
          </p>
          <InputField
            id="fin-number"
            label="Invoice Serial Number"
            required
            value={finalizeNumber}
            onChange={(e) => setFinalizeNumber(e.target.value)}
            placeholder="e.g. INV-001"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setFinalizeOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busyAction === "finalize"}>
              Confirm Finalize
            </Button>
          </div>
        </form>
      </Modal>

      {/* Cancel Modal */}
      <Modal
        open={cancelOpen}
        title="Cancel Invoice"
        onClose={() => setCancelOpen(false)}
      >
        <form onSubmit={handleCancel} className="space-y-4">
          <p className="text-sm text-emerald-700">
            Cancelled invoices remain preserved in your history for audit
            purposes and are excluded from billed totals.
          </p>
          <TextAreaField
            id="cancel-reason"
            label="Cancellation Reason (optional)"
            rows={3}
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="e.g. Issued with incorrect customer GSTIN"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCancelOpen(false)}
            >
              Keep Invoice
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={busyAction === "cancel"}
            >
              Confirm Cancel
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
