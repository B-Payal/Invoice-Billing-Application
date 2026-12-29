import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { extractApiError } from "../api/client";
import { createClient, fetchClients } from "../api/clients";
import {
  createInvoice,
  fetchInvoiceById,
  finalizeInvoice,
  updateInvoice,
} from "../api/invoices";
import { fetchProducts } from "../api/products";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { InputField, TextAreaField } from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { SearchableSelect } from "../components/ui/SearchableSelect";
import { Spinner } from "../components/ui/Spinner";
import { useFirm } from "../context/FirmContext";
import type { Client, ClientPayload, Product } from "../types";
import { amountToIndianWords } from "../utils/amountInWords";
import {
  calculateInvoiceItem,
  calculateInvoiceTotals,
  formatIndianCurrency,
} from "../utils/invoiceCalculator";

interface DraftLineItem {
  key: string;
  productId: string;
  productName: string;
  description: string;
  hsnCode: string;
  unit: string;
  quantity: string;
  unitPrice: string;
}

function makeKey(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function emptyItem(): DraftLineItem {
  return {
    key: makeKey(),
    productId: "",
    productName: "",
    description: "",
    hsnCode: "",
    unit: "piece",
    quantity: "1",
    unitPrice: "",
  };
}

function todayDateInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const emptyCustomerModal: ClientPayload = {
  name: "",
  phone: "",
  email: "",
  address: "",
  gstin: "",
  state: "",
  stateCode: "",
};

export function InvoiceFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { businesses, activeFirmId, setActiveFirmId } = useFirm();

  const [loadingInit, setLoadingInit] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);

  const [businessId, setBusinessId] = useState("");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [invoiceDate, setInvoiceDate] = useState(todayDateInput());

  // Customer state (supports saved customer, quick-create, or manual entry)
  const [selectedClientId, setSelectedClientId] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientAddress, setClientAddress] = useState("");
  const [clientGstin, setClientGstin] = useState("");
  const [clientState, setClientState] = useState("");
  const [clientStateCode, setClientStateCode] = useState("");

  const [items, setItems] = useState<DraftLineItem[]>([emptyItem()]);
  const [notes, setNotes] = useState("");

  const [savingMode, setSavingMode] = useState<"DRAFT" | "FINALIZED" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Quick-add customer modal
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [customerForm, setCustomerForm] =
    useState<ClientPayload>(emptyCustomerModal);
  const [customerModalError, setCustomerModalError] = useState<string | null>(
    null
  );
  const [customerFieldErrors, setCustomerFieldErrors] = useState<
    Record<string, string>
  >({});
  const [savingCustomer, setSavingCustomer] = useState(false);

  // Sync default firm for new invoice creation
  useEffect(() => {
    if (!isEditing && !businessId && activeFirmId) {
      setBusinessId(activeFirmId);
    }
  }, [isEditing, businessId, activeFirmId]);

  // Load saved customers, products, and (if editing) existing draft invoice
  useEffect(() => {
    let active = true;

    async function load() {
      setLoadingInit(true);
      setError(null);
      try {
        const [clientsRes, productsRes] = await Promise.all([
          fetchClients({ page: 1, limit: 100, isActive: "true" }),
          fetchProducts({ page: 1, limit: 100, isActive: "true" }),
        ]);

        if (!active) return;
        setClients(clientsRes.data);
        setProducts(productsRes.data);

        if (isEditing && id) {
          const inv = await fetchInvoiceById(id);
          if (!active) return;

          if (inv.status !== "DRAFT") {
            setError(
              `This invoice is ${inv.status} and cannot be edited. Redirecting to view...`
            );
            setTimeout(() => navigate(`/invoices/${inv.id}`, { replace: true }), 1200);
            return;
          }

          setBusinessId(inv.businessId);
          setActiveFirmId(inv.businessId);
          setInvoiceNumber(inv.invoiceNumber ?? "");
          setInvoiceDate(inv.invoiceDate.slice(0, 10));
          setSelectedClientId(inv.clientId ?? "");
          setClientName(inv.clientName ?? "");
          setClientPhone(inv.clientPhone ?? "");
          setClientEmail(inv.clientEmail ?? "");
          setClientAddress(inv.clientAddress ?? "");
          setClientGstin(inv.clientGstin ?? "");
          setClientState(inv.clientState ?? "");
          setClientStateCode(inv.clientStateCode ?? "");
          setNotes(inv.notes ?? "");
          setItems(
            inv.items.length > 0
              ? inv.items.map((item) => ({
                  key: makeKey(),
                  productId: item.productId ?? "",
                  productName: item.productName,
                  description: item.description ?? "",
                  hsnCode: item.hsnCode ?? "",
                  unit: item.unit,
                  quantity: Number(item.quantity).toString(),
                  unitPrice: Number(item.unitPrice).toFixed(2),
                }))
              : [emptyItem()]
          );
        }
      } catch (err) {
        if (!active) return;
        setError(extractApiError(err).message);
      } finally {
        if (active) setLoadingInit(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [id, isEditing, navigate, setActiveFirmId]);

  const selectedFirm = useMemo(
    () => businesses.find((b) => b.id === businessId) ?? null,
    [businesses, businessId]
  );

  const clientOptions = useMemo(
    () =>
      clients.map((c) => ({
        value: c.id,
        label: c.name,
        sublabel: [c.gstin ? `GSTIN: ${c.gstin}` : null, c.phone]
          .filter(Boolean)
          .join(" • "),
      })),
    [clients]
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: p.id,
        label: p.name,
        sublabel: [
          `₹${Number(p.basePrice).toFixed(2)}/${p.unit}`,
          p.hsnCode ? `HSN: ${p.hsnCode}` : null,
        ]
          .filter(Boolean)
          .join(" • "),
      })),
    [products]
  );

  function handleSelectClient(clientId: string) {
    setSelectedClientId(clientId);
    if (!clientId) return;

    const found = clients.find((c) => c.id === clientId);
    if (found) {
      setClientName(found.name);
      setClientPhone(found.phone ?? "");
      setClientEmail(found.email ?? "");
      setClientAddress(found.address ?? "");
      setClientGstin(found.gstin ?? "");
      setClientState(found.state ?? "");
      setClientStateCode(found.stateCode ?? "");
    }
  }

  function handleSelectProduct(rowKey: string, productId: string) {
    if (!productId) {
      setItems((prev) =>
        prev.map((row) =>
          row.key === rowKey ? { ...row, productId: "" } : row
        )
      );
      return;
    }

    const found = products.find((p) => p.id === productId);
    if (!found) return;

    setItems((prev) =>
      prev.map((row) =>
        row.key === rowKey
          ? {
              ...row,
              productId: found.id,
              productName: found.name,
              description: found.description ?? "",
              hsnCode: found.hsnCode ?? "",
              unit: found.unit,
              unitPrice: Number(found.basePrice).toFixed(2),
            }
          : row
      )
    );
  }

  function updateItemField<K extends keyof DraftLineItem>(
    rowKey: string,
    field: K,
    value: DraftLineItem[K]
  ) {
    setItems((prev) =>
      prev.map((row) =>
        row.key === rowKey ? { ...row, [field]: value } : row
      )
    );
  }

  function addItemRow() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function removeItemRow(rowKey: string) {
    setItems((prev) =>
      prev.length > 1 ? prev.filter((row) => row.key !== rowKey) : prev
    );
  }

  // Live exact BigInt calculations (matches backend 100%)
  const liveTotals = useMemo(
    () =>
      calculateInvoiceTotals(
        items.map((item) => ({
          quantity: item.quantity || "0",
          unitPrice: item.unitPrice || "0",
        }))
      ),
    [items]
  );

  const liveAmountInWords = useMemo(
    () => amountToIndianWords(liveTotals.totalAmount),
    [liveTotals.totalAmount]
  );

  async function handleQuickAddCustomer(e: FormEvent) {
    e.preventDefault();
    setSavingCustomer(true);
    setCustomerModalError(null);
    setCustomerFieldErrors({});

    try {
      const created = await createClient({
        name: customerForm.name,
        phone: customerForm.phone?.trim() || null,
        email: customerForm.email?.trim() || null,
        address: customerForm.address?.trim() || null,
        gstin: customerForm.gstin?.trim() || null,
        state: customerForm.state?.trim() || null,
        stateCode: customerForm.stateCode?.trim() || null,
      });

      setClients((prev) => [created, ...prev]);
      setSelectedClientId(created.id);
      setClientName(created.name);
      setClientPhone(created.phone ?? "");
      setClientEmail(created.email ?? "");
      setClientAddress(created.address ?? "");
      setClientGstin(created.gstin ?? "");
      setClientState(created.state ?? "");
      setClientStateCode(created.stateCode ?? "");
      setCustomerForm(emptyCustomerModal);
      setCustomerModalOpen(false);
    } catch (err) {
      const parsed = extractApiError(err);
      setCustomerModalError(parsed.message);
      setCustomerFieldErrors(parsed.fieldErrors);
    } finally {
      setSavingCustomer(false);
    }
  }

  async function handleSubmit(mode: "DRAFT" | "FINALIZED") {
    setError(null);
    setFieldErrors({});

    if (!businessId) {
      setError("Please select a business firm.");
      return;
    }

    if (mode === "FINALIZED") {
      if (!invoiceNumber.trim()) {
        setFieldErrors({
          invoiceNumber: "Invoice number is required to finalize.",
        });
        setError("Please enter an invoice serial number before finalizing.");
        return;
      }
      if (!clientName.trim()) {
        setFieldErrors({
          clientName: "Customer name is required to finalize.",
        });
        setError("Please select or enter customer details before finalizing.");
        return;
      }
      const confirmed = window.confirm(
        `Finalize invoice "${invoiceNumber.trim()}" for ${selectedFirm?.name ?? "selected firm"}? Finalized invoices cannot be edited or deleted.`
      );
      if (!confirmed) return;
    }

    const payloadItems = items.map((item) => ({
      productId: item.productId || null,
      productName: item.productName.trim(),
      description: item.description.trim() || null,
      hsnCode: item.hsnCode.trim() || null,
      unit: item.unit.trim() || "piece",
      quantity: item.quantity.trim(),
      unitPrice: item.unitPrice.trim(),
    }));

    setSavingMode(mode);
    try {
      if (isEditing && id) {
        await updateInvoice(id, {
          invoiceNumber: invoiceNumber.trim() || null,
          invoiceDate,
          clientId: selectedClientId || null,
          clientName: clientName.trim() || null,
          clientPhone: clientPhone.trim() || null,
          clientEmail: clientEmail.trim() || null,
          clientAddress: clientAddress.trim() || null,
          clientGstin: clientGstin.trim() || null,
          clientState: clientState.trim() || null,
          clientStateCode: clientStateCode.trim() || null,
          notes: notes.trim() || null,
          items: payloadItems,
        });

        if (mode === "FINALIZED") {
          const finalized = await finalizeInvoice(id, {
            invoiceNumber: invoiceNumber.trim(),
            invoiceDate,
          });
          navigate(`/invoices/${finalized.id}`, { replace: true });
          return;
        }

        navigate(`/invoices/${id}`, { replace: true });
        return;
      }

      const created = await createInvoice({
        businessId,
        invoiceNumber: invoiceNumber.trim() || null,
        invoiceDate,
        status: mode,
        clientId: selectedClientId || null,
        clientName: clientName.trim() || null,
        clientPhone: clientPhone.trim() || null,
        clientEmail: clientEmail.trim() || null,
        clientAddress: clientAddress.trim() || null,
        clientGstin: clientGstin.trim() || null,
        clientState: clientState.trim() || null,
        clientStateCode: clientStateCode.trim() || null,
        notes: notes.trim() || null,
        items: payloadItems,
      });

      navigate(`/invoices/${created.id}`, { replace: true });
    } catch (err) {
      const parsed = extractApiError(err);
      setError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSavingMode(null);
    }
  }

  if (loadingInit) {
    return <Spinner label="Loading invoice editor..." />;
  }

  if (businesses.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-emerald-950">New Invoice</h1>
        <Alert variant="info" title="No Business Firm Found">
          Please create at least one business firm under{" "}
          <Link to="/businesses" className="font-semibold underline">
            Businesses
          </Link>{" "}
          before generating an invoice.
        </Alert>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">
            {isEditing ? "Edit Draft Invoice" : "Generate New Invoice"}
          </h1>
          <p className="mt-1 text-sm text-emerald-700">
            Automatic 18% GST calculation (CGST 9% + SGST 9%) and Indian amount
            in words.
          </p>
        </div>
        <Link to="/invoices">
          <Button variant="secondary">Back to History</Button>
        </Link>
      </div>

      {error && (
        <Alert variant="error" onDismiss={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Invoice Header & Firm Selection */}
      <section className="rounded-lg border border-emerald-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-emerald-700">
          1. Firm &amp; Invoice Details
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1">
            <label
              htmlFor="inv-firm"
              className="block text-sm font-medium text-emerald-800"
            >
              Business Firm <span className="text-red-500">*</span>
            </label>
            <select
              id="inv-firm"
              disabled={isEditing}
              value={businessId}
              onChange={(e) => {
                setBusinessId(e.target.value);
                setActiveFirmId(e.target.value);
              }}
              className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:bg-emerald-100"
            >
              <option value="">Select firm...</option>
              {businesses.map((biz) => (
                <option key={biz.id} value={biz.id}>
                  {biz.name} ({biz.gstin})
                </option>
              ))}
            </select>
          </div>

          <InputField
            id="inv-number"
            label="Invoice Serial Number"
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            error={fieldErrors.invoiceNumber}
            placeholder={
              selectedFirm
                ? `e.g. ${selectedFirm.invoicePrefix}-001`
                : "e.g. INV-001"
            }
            hint="Manually entered. Unique within the selected firm."
          />

          <InputField
            id="inv-date"
            label="Invoice Date"
            type="date"
            required
            value={invoiceDate}
            onChange={(e) => setInvoiceDate(e.target.value)}
            error={fieldErrors.invoiceDate}
          />
        </div>

        {selectedFirm && (
          <p className="mt-3 rounded bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
            <span className="font-semibold text-emerald-900">
              {selectedFirm.legalName}
            </span>{" "}
            • GSTIN:{" "}
            <span className="font-mono">{selectedFirm.gstin}</span> •{" "}
            {selectedFirm.address}
          </p>
        )}
      </section>

      {/* Customer Details */}
      <section className="rounded-lg border border-emerald-200 bg-white p-5">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
            2. Customer Details
          </h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setCustomerForm(emptyCustomerModal);
              setCustomerModalError(null);
              setCustomerFieldErrors({});
              setCustomerModalOpen(true);
            }}
          >
            + Add New Customer
          </Button>
        </div>

        <div className="mb-4 max-w-md space-y-1">
          <label
            htmlFor="inv-client-select"
            className="block text-sm font-medium text-emerald-800"
          >
            Select Saved Customer (or enter manually below)
          </label>
          <SearchableSelect
            id="inv-client-select"
            options={clientOptions}
            value={selectedClientId}
            onChange={handleSelectClient}
            placeholder="Search saved customers..."
            emptyLabel="No matching customers found"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <InputField
            id="inv-client-name"
            label="Customer Name"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            error={fieldErrors.clientName}
            placeholder="Customer or company name"
          />
          <InputField
            id="inv-client-gstin"
            label="Customer GSTIN"
            maxLength={15}
            value={clientGstin}
            onChange={(e) => setClientGstin(e.target.value.toUpperCase())}
            error={fieldErrors.clientGstin}
            placeholder="Optional (15-character GSTIN)"
          />
          <InputField
            id="inv-client-phone"
            label="Contact Number"
            value={clientPhone}
            onChange={(e) => setClientPhone(e.target.value)}
            error={fieldErrors.clientPhone}
            placeholder="Optional"
          />
          <InputField
            id="inv-client-email"
            label="Email"
            type="email"
            value={clientEmail}
            onChange={(e) => setClientEmail(e.target.value)}
            error={fieldErrors.clientEmail}
            placeholder="Optional"
          />
          <InputField
            id="inv-client-state"
            label="State"
            value={clientState}
            onChange={(e) => setClientState(e.target.value)}
            error={fieldErrors.clientState}
            placeholder="Optional"
          />
          <InputField
            id="inv-client-state-code"
            label="State Code"
            maxLength={2}
            value={clientStateCode}
            onChange={(e) => setClientStateCode(e.target.value)}
            error={fieldErrors.clientStateCode}
            placeholder="e.g. 27"
          />
        </div>
        <div className="mt-4">
          <InputField
            id="inv-client-address"
            label="Customer Address"
            value={clientAddress}
            onChange={(e) => setClientAddress(e.target.value)}
            error={fieldErrors.clientAddress}
            placeholder="Street, city, pincode"
          />
        </div>
      </section>

      {/* Line Items */}
      <section className="rounded-lg border border-emerald-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-emerald-700">
            3. Product / Item Details (GST: CGST 9% + SGST 9%)
          </h2>
          <Button type="button" variant="secondary" size="sm" onClick={addItemRow}>
            + Add Row
          </Button>
        </div>

        <div className="space-y-4">
          {items.map((row, idx) => {
            const calc = calculateInvoiceItem({
              quantity: row.quantity || "0",
              unitPrice: row.unitPrice || "0",
            });
            return (
              <div
                key={row.key}
                className="rounded-md border border-emerald-200 bg-emerald-50 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-700">
                    Item #{idx + 1}
                  </span>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeItemRow(row.key)}
                      className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid gap-3 md:grid-cols-12">
                  <div className="md:col-span-4 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Pick Saved Product (optional)
                    </label>
                    <SearchableSelect
                      options={productOptions}
                      value={row.productId}
                      onChange={(val) => handleSelectProduct(row.key, val)}
                      placeholder="Search product catalog..."
                    />
                  </div>
                  <div className="md:col-span-4 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Item / Product Name *
                    </label>
                    <input
                      type="text"
                      value={row.productName}
                      onChange={(e) =>
                        updateItemField(row.key, "productName", e.target.value)
                      }
                      placeholder="Product or service name"
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {fieldErrors[`items.${idx}.productName`] && (
                      <p className="text-xs text-red-600">
                        {fieldErrors[`items.${idx}.productName`]}
                      </p>
                    )}
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      HSN Code
                    </label>
                    <input
                      type="text"
                      value={row.hsnCode}
                      onChange={(e) =>
                        updateItemField(row.key, "hsnCode", e.target.value)
                      }
                      placeholder="Optional"
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Unit *
                    </label>
                    <input
                      type="text"
                      value={row.unit}
                      onChange={(e) =>
                        updateItemField(row.key, "unit", e.target.value)
                      }
                      placeholder="piece"
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>

                  <div className="md:col-span-6 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Description (optional)
                    </label>
                    <input
                      type="text"
                      value={row.description}
                      onChange={(e) =>
                        updateItemField(row.key, "description", e.target.value)
                      }
                      placeholder="Additional item details"
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Quantity *
                    </label>
                    <input
                      type="number"
                      step="0.001"
                      min="0.001"
                      value={row.quantity}
                      onChange={(e) =>
                        updateItemField(row.key, "quantity", e.target.value)
                      }
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {fieldErrors[`items.${idx}.quantity`] && (
                      <p className="text-xs text-red-600">
                        {fieldErrors[`items.${idx}.quantity`]}
                      </p>
                    )}
                  </div>
                  <div className="md:col-span-3 space-y-1">
                    <label className="block text-xs font-medium text-emerald-700">
                      Rate per Unit (₹) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={row.unitPrice}
                      onChange={(e) =>
                        updateItemField(row.key, "unitPrice", e.target.value)
                      }
                      placeholder="0.00"
                      className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                    {fieldErrors[`items.${idx}.unitPrice`] && (
                      <p className="text-xs text-red-600">
                        {fieldErrors[`items.${idx}.unitPrice`]}
                      </p>
                    )}
                  </div>
                </div>

                {/* Live row calculation readout */}
                <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-t border-emerald-200 pt-2 text-xs text-emerald-700">
                  <span>
                    Taxable:{" "}
                    <strong className="text-emerald-950">
                      {formatIndianCurrency(calc.taxableAmount)}
                    </strong>
                  </span>
                  <span>
                    CGST (9%):{" "}
                    <strong className="text-emerald-950">
                      {formatIndianCurrency(calc.cgstAmount)}
                    </strong>
                  </span>
                  <span>
                    SGST (9%):{" "}
                    <strong className="text-emerald-950">
                      {formatIndianCurrency(calc.sgstAmount)}
                    </strong>
                  </span>
                  <span className="ml-auto">
                    Row Total:{" "}
                    <strong className="text-emerald-950">
                      {formatIndianCurrency(calc.totalAmount)}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Summary & Notes */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-lg border border-emerald-200 bg-white p-5 lg:col-span-7">
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Amount in Words (Automatic)
            </p>
            <p className="mt-1 text-sm font-semibold text-emerald-950">
              {liveAmountInWords}
            </p>
          </div>
          <TextAreaField
            id="inv-notes"
            label="Invoice Notes (optional)"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Delivery note, PO number, or remarks..."
          />
        </div>

        <div className="rounded-lg border border-emerald-200 bg-white p-5 lg:col-span-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-emerald-700">
            Invoice Totals
          </h3>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-emerald-700">Subtotal (Taxable)</dt>
              <dd className="font-semibold text-emerald-950">
                {formatIndianCurrency(liveTotals.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-emerald-700">CGST (9%)</dt>
              <dd className="font-semibold text-emerald-950">
                {formatIndianCurrency(liveTotals.totalCgst)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-emerald-700">SGST (9%)</dt>
              <dd className="font-semibold text-emerald-950">
                {formatIndianCurrency(liveTotals.totalSgst)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-emerald-200 pt-2">
              <dt className="text-emerald-800">Total GST (18%)</dt>
              <dd className="font-semibold text-emerald-950">
                {formatIndianCurrency(liveTotals.totalTax)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-emerald-200 pt-3 text-base font-bold text-emerald-950">
              <dt>Final Amount</dt>
              <dd>{formatIndianCurrency(liveTotals.totalAmount)}</dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              loading={savingMode === "DRAFT"}
              disabled={savingMode !== null}
              onClick={() => void handleSubmit("DRAFT")}
            >
              Save as Draft
            </Button>
            <Button
              type="button"
              className="flex-1"
              loading={savingMode === "FINALIZED"}
              disabled={savingMode !== null}
              onClick={() => void handleSubmit("FINALIZED")}
            >
              Save &amp; Finalize
            </Button>
          </div>
        </div>
      </div>

      {/* Quick Add Customer Modal */}
      <Modal
        open={customerModalOpen}
        title="Add New Customer"
        onClose={() => setCustomerModalOpen(false)}
      >
        {customerModalError && (
          <div className="mb-4">
            <Alert variant="error">{customerModalError}</Alert>
          </div>
        )}
        <form onSubmit={handleQuickAddCustomer} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              id="qc-name"
              label="Customer Name"
              required
              value={customerForm.name}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, name: e.target.value }))
              }
              error={customerFieldErrors.name}
            />
            <InputField
              id="qc-gstin"
              label="GSTIN"
              maxLength={15}
              value={customerForm.gstin ?? ""}
              onChange={(e) =>
                setCustomerForm((p) => ({
                  ...p,
                  gstin: e.target.value.toUpperCase(),
                }))
              }
              error={customerFieldErrors.gstin}
            />
            <InputField
              id="qc-phone"
              label="Phone"
              value={customerForm.phone ?? ""}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, phone: e.target.value }))
              }
              error={customerFieldErrors.phone}
            />
            <InputField
              id="qc-email"
              label="Email"
              type="email"
              value={customerForm.email ?? ""}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, email: e.target.value }))
              }
              error={customerFieldErrors.email}
            />
            <InputField
              id="qc-state"
              label="State"
              value={customerForm.state ?? ""}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, state: e.target.value }))
              }
              error={customerFieldErrors.state}
            />
            <InputField
              id="qc-state-code"
              label="State Code"
              maxLength={2}
              value={customerForm.stateCode ?? ""}
              onChange={(e) =>
                setCustomerForm((p) => ({ ...p, stateCode: e.target.value }))
              }
              error={customerFieldErrors.stateCode}
            />
          </div>
          <TextAreaField
            id="qc-address"
            label="Address"
            rows={2}
            value={customerForm.address ?? ""}
            onChange={(e) =>
              setCustomerForm((p) => ({ ...p, address: e.target.value }))
            }
            error={customerFieldErrors.address}
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCustomerModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingCustomer}>
              Save &amp; Select
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
