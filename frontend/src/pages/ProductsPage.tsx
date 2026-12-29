import { useCallback, useEffect, useState, type FormEvent } from "react";
import { extractApiError } from "../api/client";
import {
  createProduct,
  deleteProduct,
  fetchProducts,
  updateProduct,
} from "../api/products";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import {
  InputField,
  SelectField,
  TextAreaField,
} from "../components/ui/FormField";
import { Modal } from "../components/ui/Modal";
import { Pagination } from "../components/ui/Pagination";
import { Table, type TableColumn } from "../components/ui/Table";
import type { PaginationMeta, Product, ProductPayload } from "../types";

const emptyForm: ProductPayload = {
  name: "",
  sku: "",
  description: "",
  basePrice: "",
  defaultGstRate: "18",
  hsnCode: "",
  unit: "piece",
  isActive: true,
};

const defaultMeta: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
};

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>(defaultMeta);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<"all" | "true" | "false">(
    "all"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductPayload>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchProducts({
        page,
        limit: 10,
        search: search.trim() || undefined,
        isActive: activeFilter === "all" ? undefined : activeFilter,
      });
      setProducts(response.data);
      setMeta(response.meta);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, activeFilter]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setForm({
      name: product.name,
      sku: product.sku ?? "",
      description: product.description ?? "",
      basePrice: product.basePrice,
      defaultGstRate: product.defaultGstRate,
      hsnCode: product.hsnCode ?? "",
      unit: product.unit,
      isActive: product.isActive,
    });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function updateField<K extends keyof ProductPayload>(
    key: K,
    value: ProductPayload[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const payload: ProductPayload = {
      name: form.name,
      sku: form.sku?.trim() || null,
      description: form.description?.trim() || null,
      basePrice: form.basePrice,
      defaultGstRate: form.defaultGstRate,
      hsnCode: form.hsnCode?.trim() || null,
      unit: form.unit,
      isActive: form.isActive,
    };

    try {
      if (editing) {
        await updateProduct(editing.id, payload);
        setSuccess("Product updated successfully.");
      } else {
        await createProduct(payload);
        setSuccess("Product created successfully.");
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      const parsed = extractApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(product: Product) {
    const confirmed = window.confirm(
      `Remove "${product.name}"? If used by historical invoices, it will be deactivated instead of deleted.`
    );
    if (!confirmed) return;

    setError(null);
    setSuccess(null);
    try {
      const response = await deleteProduct(product.id);
      setSuccess(response.message || "Operation completed.");
      await loadProducts();
    } catch (err) {
      setError(extractApiError(err).message);
    }
  }

  const columns: TableColumn<Product>[] = [
    {
      key: "name",
      header: "Product",
      render: (row) => (
        <div>
          <p className="font-medium text-emerald-950">{row.name}</p>
          {row.sku && (
            <p className="font-mono text-xs text-emerald-700">SKU: {row.sku}</p>
          )}
        </div>
      ),
    },
    {
      key: "hsn",
      header: "HSN",
      render: (row) => row.hsnCode || "—",
    },
    {
      key: "price",
      header: "Base Price",
      render: (row) => Number(row.basePrice).toFixed(2),
    },
    {
      key: "gst",
      header: "Default GST %",
      render: (row) => `${Number(row.defaultGstRate)}%`,
    },
    {
      key: "unit",
      header: "Unit",
      render: (row) => row.unit,
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
            row.isActive
              ? "bg-emerald-100 text-emerald-800"
              : "bg-emerald-100 text-emerald-800"
          }`}
        >
          {row.isActive ? "Active" : "Inactive"}
        </span>
      ),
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
            {row._count && row._count.invoiceItems > 0
              ? "Deactivate"
              : "Delete"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Products</h1>
          <p className="mt-1 text-sm text-emerald-700">
            Shared product catalog available across all businesses.
          </p>
        </div>
        <Button onClick={openCreate}>Add Product</Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by name, SKU, or HSN..."
            className="block w-full rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 placeholder:text-emerald-500 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>
        <select
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value as "all" | "true" | "false");
            setPage(1);
          }}
          className="rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="true">Active only</option>
          <option value="false">Inactive only</option>
        </select>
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
        rows={products}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No products found."
        footer={<Pagination meta={meta} onPageChange={setPage} />}
      />

      <Modal
        open={modalOpen}
        title={editing ? "Edit Product" : "Add Product"}
        onClose={() => setModalOpen(false)}
      >
        {formError && (
          <div className="mb-4">
            <Alert variant="error">{formError}</Alert>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <InputField
              id="prod-name"
              label="Product Name"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              error={fieldErrors.name}
            />
            <InputField
              id="prod-sku"
              label="SKU"
              value={form.sku ?? ""}
              onChange={(e) => updateField("sku", e.target.value)}
              error={fieldErrors.sku}
            />
            <InputField
              id="prod-price"
              label="Base Price"
              type="number"
              step="0.01"
              min="0.01"
              required
              value={form.basePrice}
              onChange={(e) => updateField("basePrice", e.target.value)}
              error={fieldErrors.basePrice}
            />
            <InputField
              id="prod-gst"
              label="Default GST Rate (%)"
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={form.defaultGstRate}
              onChange={(e) => updateField("defaultGstRate", e.target.value)}
              error={fieldErrors.defaultGstRate}
              hint="Invoices currently apply 18% GST (9% CGST + 9% SGST)."
            />
            <InputField
              id="prod-hsn"
              label="HSN Code"
              value={form.hsnCode ?? ""}
              onChange={(e) => updateField("hsnCode", e.target.value)}
              error={fieldErrors.hsnCode}
            />
            <InputField
              id="prod-unit"
              label="Unit"
              required
              value={form.unit}
              onChange={(e) => updateField("unit", e.target.value)}
              error={fieldErrors.unit}
              placeholder="piece, kg, box"
            />
          </div>

          <SelectField
            id="prod-status"
            label="Status"
            value={form.isActive ? "true" : "false"}
            onChange={(e) => updateField("isActive", e.target.value === "true")}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </SelectField>

          <TextAreaField
            id="prod-description"
            label="Description"
            rows={3}
            value={form.description ?? ""}
            onChange={(e) => updateField("description", e.target.value)}
            error={fieldErrors.description}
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
              {editing ? "Save Changes" : "Create Product"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
