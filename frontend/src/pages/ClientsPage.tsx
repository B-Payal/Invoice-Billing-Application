import { useCallback, useEffect, useState, type FormEvent } from "react";
import { extractApiError } from "../api/client";
import {
  createClient,
  deleteClient,
  fetchClients,
  updateClient,
} from "../api/clients";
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
import type { Client, ClientPayload, PaginationMeta } from "../types";

const emptyForm: ClientPayload = {
  name: "",
  phone: "",
  email: "",
  address: "",
  gstin: "",
  state: "",
  stateCode: "",
  isActive: true,
};

const defaultMeta: PaginationMeta = {
  page: 1,
  limit: 10,
  total: 0,
  totalPages: 1,
};

export function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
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
  const [editing, setEditing] = useState<Client | null>(null);
  const [form, setForm] = useState<ClientPayload>(emptyForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetchClients({
        page,
        limit: 10,
        search: search.trim() || undefined,
        isActive: activeFilter === "all" ? undefined : activeFilter,
      });
      setClients(response.data);
      setMeta(response.meta);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [page, search, activeFilter]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function openEdit(client: Client) {
    setEditing(client);
    setForm({
      name: client.name,
      phone: client.phone ?? "",
      email: client.email ?? "",
      address: client.address ?? "",
      gstin: client.gstin ?? "",
      state: client.state ?? "",
      stateCode: client.stateCode ?? "",
      isActive: client.isActive,
    });
    setFormError(null);
    setFieldErrors({});
    setModalOpen(true);
  }

  function updateField<K extends keyof ClientPayload>(
    key: K,
    value: ClientPayload[K]
  ) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    setFieldErrors({});

    const payload: ClientPayload = {
      name: form.name,
      phone: form.phone?.trim() || null,
      email: form.email?.trim() || null,
      address: form.address?.trim() || null,
      gstin: form.gstin?.trim() || null,
      state: form.state?.trim() || null,
      stateCode: form.stateCode?.trim() || null,
      isActive: form.isActive ?? true,
    };

    try {
      if (editing) {
        await updateClient(editing.id, payload);
        setSuccess("Customer updated successfully.");
      } else {
        await createClient(payload);
        setSuccess("Customer created successfully.");
      }
      setModalOpen(false);
      await loadClients();
    } catch (err) {
      const parsed = extractApiError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(client: Client) {
    const confirmed = window.confirm(
      `Remove "${client.name}"? If linked to existing invoices, it will be deactivated instead of deleted.`
    );
    if (!confirmed) return;

    setError(null);
    setSuccess(null);
    try {
      const response = await deleteClient(client.id);
      setSuccess(response.message || "Operation completed.");
      await loadClients();
    } catch (err) {
      setError(extractApiError(err).message);
    }
  }

  const columns: TableColumn<Client>[] = [
    {
      key: "name",
      header: "Customer",
      render: (row) => (
        <div>
          <p className="font-medium text-emerald-950">{row.name}</p>
          {row.email && <p className="text-xs text-emerald-700">{row.email}</p>}
        </div>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      render: (row) => row.phone || "—",
    },
    {
      key: "gstin",
      header: "GSTIN",
      render: (row) =>
        row.gstin ? (
          <span className="font-mono text-xs text-emerald-900">{row.gstin}</span>
        ) : (
          "—"
        ),
    },
    {
      key: "state",
      header: "State",
      render: (row) =>
        row.state
          ? row.stateCode
            ? `${row.state} (${row.stateCode})`
            : row.state
          : "—",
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
            {row._count && row._count.invoices > 0 ? "Deactivate" : "Delete"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-emerald-950">Customers</h1>
          <p className="mt-1 text-sm text-emerald-700">
            Shared customer directory available across all three firms under
            your account.
          </p>
        </div>
        <Button onClick={openCreate}>Add Customer</Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search by name, phone, email, or GSTIN..."
          className="block w-full flex-1 rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 placeholder:text-emerald-500 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        <select
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value as "all" | "true" | "false");
            setPage(1);
          }}
          className="rounded-md border border-emerald-200 bg-white px-3 py-2 text-sm text-emerald-950 focus:border-emerald-600 focus:outline-none"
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
        rows={clients}
        rowKey={(row) => row.id}
        loading={loading}
        emptyMessage="No customers found."
        footer={<Pagination meta={meta} onPageChange={setPage} />}
      />

      <Modal
        open={modalOpen}
        title={editing ? "Edit Customer" : "Add Customer"}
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
              id="cli-name"
              label="Customer Name"
              required
              value={form.name}
              onChange={(e) => updateField("name", e.target.value)}
              error={fieldErrors.name}
            />
            <InputField
              id="cli-gstin"
              label="GSTIN"
              maxLength={15}
              value={form.gstin ?? ""}
              onChange={(e) =>
                updateField("gstin", e.target.value.toUpperCase())
              }
              error={fieldErrors.gstin}
              placeholder="Optional"
            />
            <InputField
              id="cli-phone"
              label="Phone"
              value={form.phone ?? ""}
              onChange={(e) => updateField("phone", e.target.value)}
              error={fieldErrors.phone}
            />
            <InputField
              id="cli-email"
              label="Email"
              type="email"
              value={form.email ?? ""}
              onChange={(e) => updateField("email", e.target.value)}
              error={fieldErrors.email}
            />
            <InputField
              id="cli-state"
              label="State"
              value={form.state ?? ""}
              onChange={(e) => updateField("state", e.target.value)}
              error={fieldErrors.state}
            />
            <InputField
              id="cli-stateCode"
              label="State Code"
              maxLength={2}
              value={form.stateCode ?? ""}
              onChange={(e) => updateField("stateCode", e.target.value)}
              error={fieldErrors.stateCode}
              placeholder="27"
            />
          </div>

          <SelectField
            id="cli-status"
            label="Status"
            value={form.isActive === false ? "false" : "true"}
            onChange={(e) => updateField("isActive", e.target.value === "true")}
          >
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </SelectField>

          <TextAreaField
            id="cli-address"
            label="Address"
            rows={3}
            value={form.address ?? ""}
            onChange={(e) => updateField("address", e.target.value)}
            error={fieldErrors.address}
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
              {editing ? "Save Changes" : "Create Customer"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
