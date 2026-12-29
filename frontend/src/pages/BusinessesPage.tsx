import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  createBusiness,
  deleteBusiness,
  fetchBusinesses,
  updateBusiness,
} from "../api/businesses";
import { extractApiError } from "../api/client";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { InputField, TextAreaField } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { Table, type TableColumn } from "../components/ui/Table";
import { useFirm } from "../context/FirmContext";
import type { Business, BusinessPayload } from "../types";

const emptyForm: BusinessPayload = {
  name: "",
  legalName: "",
  gstin: "",
  address: "",
  state: "",
  stateCode: "",
  phone: "",
  email: "",
  logo: "",
  invoicePrefix: "",
  termsAndConditions: "",
  bankName: "",
  bankAccountNumber: "",
  bankIfsc: "",
  bankBranch: "",
  upiId: "",
  signatoryLabel: "Auth. Signature",
};

export function BusinessesPage() {
  const { refreshBusinesses } = useFirm();

  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Business | null>(null);
  const [form, setForm] = useState<BusinessPayload>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadBusinesses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchBusinesses();
      setBusinesses(data);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBusinesses();
  }, [loadBusinesses]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(business: Business) {
    setEditing(business);
    setForm({
      name: business.name,
      legalName: business.legalName,
      gstin: business.gstin,
      address: business.address,
      state: business.state,
      stateCode: business.stateCode,
      phone: business.phone ?? "",
      email: business.email ?? "",
      logo: business.logo ?? "",
      invoicePrefix: business.invoicePrefix,
      termsAndConditions: business.termsAndConditions ?? "",
      bankName: business.bankName ?? "",
      bankAccountNumber: business.bankAccountNumber ?? "",
      bankIfsc: business.bankIfsc ?? "",
      bankBranch: business.bankBranch ?? "",
      upiId: business.upiId ?? "",
      signatoryLabel: business.signatoryLabel ?? "",
    });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function updateField<K extends keyof BusinessPayload>(
    key: K,
    value: BusinessPayload[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const payload: BusinessPayload = {
      name: form.name,
      legalName: form.legalName,
      gstin: form.gstin,
      address: form.address,
      state: form.state,
      stateCode: form.stateCode,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      logo: form.logo?.trim() || null,
      invoicePrefix: form.invoicePrefix,
      termsAndConditions: form.termsAndConditions?.trim() || null,
      bankName: form.bankName?.trim() || null,
      bankAccountNumber: form.bankAccountNumber?.trim() || null,
      bankIfsc: form.bankIfsc?.trim() || null,
      bankBranch: form.bankBranch?.trim() || null,
      upiId: form.upiId?.trim() || null,
      signatoryLabel: form.signatoryLabel?.trim() || null,
    };

    try {
      if (editing) {
        await updateBusiness(editing.id, payload);
        setSuccess("Business updated successfully.");
      } else {
        await createBusiness(payload);
        setSuccess("Business created successfully.");
      }
      setModalOpen(false);
      await loadBusinesses();
      await refreshBusinesses();
    } catch (err) {
      const parsed = extractApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(business: Business) {
    const confirmed = window.confirm(
      `Delete "${business.name}"? Businesses with existing invoices cannot be deleted.`
    );
    if (!confirmed) return;

    setError(null);
    setSuccess(null);
    try {
      await deleteBusiness(business.id);
      setSuccess("Business deleted successfully.");
      await loadBusinesses();
      await refreshBusinesses();
    } catch (err) {
      setError(extractApiError(err).message);
    }
  }

  const columns: TableColumn<Business>[] = [
    {
      key: "name",
      header: "Business",
      render: (row) => (
        <div>
          <p className="font-medium text-emerald-950">{row.name}</p>
          <p className="text-xs text-emerald-700">{row.legalName}</p>
        </div>
      ),
    },
    {
      key: "gstin",
      header: "GSTIN",
      render: (row) => (
        <span className="font-mono text-xs text-emerald-900">{row.gstin}</span>
      ),
    },
    {
      key: "prefix",
      header: "Prefix",
      render: (row) => (
        <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-xs text-emerald-900">
          {row.invoicePrefix}
        </span>
      ),
    },
    {
      key: "state",
      header: "State",
      render: (row) => `${row.state} (${row.stateCode})`,
    },
    {
      key: "invoices",
      header: "Invoices",
      render: (row) => row._count?.invoices ?? 0,
    },
    {
      key: "actions",
      header: "Actions",
      className: "text-right whitespace-nowrap",
      render: (row) => (
        <div className="inline-flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>
            Edit
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => void handleDelete(row)}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Businesses</h1>
          <p className="mt-1 text-sm text-emerald-700">
            Configure each firm&apos;s legal identity, GSTIN, bank details, and
            terms shown on the Tax Invoice.
          </p>
        </div>
        <Button onClick={openCreate}>Add Business</Button>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" onDismiss={() => setSuccess(null)}>
          {success}
        </Alert>
      )}

      <Table
        columns={columns}
        rows={businesses}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No businesses configured yet. Click Add Business to create your first firm."
      />

      <Modal
        open={modalOpen}
        title={editing ? "Edit Business" : "Add Business"}
        onClose={() => setModalOpen(false)}
        maxWidthClass="max-w-3xl"
      >
        {formError && (
          <div className="mb-4">
            <Alert variant="error">{formError}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              id="biz-name"
              label="Display Name"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              error={fieldErrors.name}
            />
            <InputField
              id="biz-legalName"
              label="Legal Name"
              required
              value={form.legalName}
              onChange={(e) => updateField("legalName", e.target.value)}
              error={fieldErrors.legalName}
            />
            <InputField
              id="biz-gstin"
              label="GSTIN"
              required
              maxLength={15}
              value={form.gstin}
              onChange={(e) =>
                updateField("gstin", e.target.value.toUpperCase())
              }
              error={fieldErrors.gstin}
              placeholder="27AABCU9603R1ZM"
            />
            <InputField
              id="biz-prefix"
              label="Invoice Prefix"
              required
              maxLength={15}
              value={form.invoicePrefix}
              onChange={(e) =>
                updateField("invoicePrefix", e.target.value.toUpperCase())
              }
              error={fieldErrors.invoicePrefix}
              placeholder="INV-A"
            />
            <InputField
              id="biz-state"
              label="State"
              required
              value={form.state}
              onChange={(e) => updateField("state", e.target.value)}
              error={fieldErrors.state}
            />
            <InputField
              id="biz-stateCode"
              label="State Code"
              required
              maxLength={2}
              value={form.stateCode}
              onChange={(e) => updateField("stateCode", e.target.value)}
              error={fieldErrors.stateCode}
              placeholder="27"
            />
            <InputField
              id="biz-phone"
              label="Phone"
              value={form.phone ?? ""}
              onChange={(e) => updateField("phone", e.target.value)}
              error={fieldErrors.phone}
            />
            <InputField
              id="biz-email"
              label="Email"
              type="email"
              value={form.email ?? ""}
              onChange={(e) => updateField("email", e.target.value)}
              error={fieldErrors.email}
            />
          </div>

          <InputField
            id="biz-address"
            label="Address"
            required
            value={form.address}
            onChange={(e) => updateField("address", e.target.value)}
            error={fieldErrors.address}
          />

          <div className="border-t border-emerald-200 pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Invoice Footer &amp; Signatory
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField
                id="biz-signatory"
                label="Signatory Label"
                value={form.signatoryLabel ?? ""}
                onChange={(e) => updateField("signatoryLabel", e.target.value)}
                placeholder="Auth. Signature"
              />
              <InputField
                id="biz-logo"
                label="Logo URL (Optional)"
                value={form.logo ?? ""}
                onChange={(e) => updateField("logo", e.target.value)}
                error={fieldErrors.logo}
                placeholder="https://example.com/logo.png"
              />
            </div>
          </div>

          <div className="border-t border-emerald-200 pt-4">
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Bank &amp; Payment Details (Displayed on Invoice Footer)
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <InputField
                id="biz-bank-name"
                label="Bank Name"
                value={form.bankName ?? ""}
                onChange={(e) => updateField("bankName", e.target.value)}
              />
              <InputField
                id="biz-bank-ac"
                label="Account Number"
                value={form.bankAccountNumber ?? ""}
                onChange={(e) =>
                  updateField("bankAccountNumber", e.target.value)
                }
              />
              <InputField
                id="biz-bank-ifsc"
                label="IFSC Code"
                value={form.bankIfsc ?? ""}
                onChange={(e) =>
                  updateField("bankIfsc", e.target.value.toUpperCase())
                }
                error={fieldErrors.bankIfsc}
                placeholder="e.g. HDFC0001234"
              />
              <InputField
                id="biz-bank-branch"
                label="Branch"
                value={form.bankBranch ?? ""}
                onChange={(e) => updateField("bankBranch", e.target.value)}
              />
              <InputField
                id="biz-upi"
                label="UPI ID (Optional)"
                value={form.upiId ?? ""}
                onChange={(e) => updateField("upiId", e.target.value)}
                placeholder="merchant@upi"
              />
            </div>
          </div>

          <TextAreaField
            id="biz-terms"
            label="Terms & Conditions"
            rows={3}
            value={form.termsAndConditions ?? ""}
            onChange={(e) => updateField("termsAndConditions", e.target.value)}
            error={fieldErrors.termsAndConditions}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save Changes" : "Create Business"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
