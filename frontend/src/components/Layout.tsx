import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useFirm } from "../context/FirmContext";
import { Button } from "./ui/Button";

const navItems = [
  { to: "/", label: "Dashboard", end: true },
  { to: "/invoices/new", label: "New Invoice", end: true },
  { to: "/invoices", label: "Invoice History", end: true },
  { to: "/businesses", label: "Businesses", end: false },
  { to: "/products", label: "Products", end: false },
  { to: "/clients", label: "Customers", end: false },
];

export function Layout() {
  const { user, logout } = useAuth();
  const { businesses, activeFirmId, setActiveFirmId, loadingFirms } = useFirm();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
      isActive
        ? "bg-emerald-700 text-white"
        : "text-emerald-800 hover:bg-emerald-100 hover:text-emerald-950"
    }`;

  return (
    <div className="flex min-h-screen bg-emerald-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="no-print fixed inset-0 z-30 bg-emerald-950/35 md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-emerald-200 bg-white transition-transform md:static md:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-emerald-200 px-5">
          <div>
            <p className="text-sm font-bold tracking-tight text-emerald-950">
              Billing Console
            </p>
            <p className="text-xs text-emerald-700">Multi-Business GST</p>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100 md:hidden"
            aria-label="Close navigation"
          >
            &times;
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4" aria-label="Main navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={linkClass}
              onClick={() => setSidebarOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-emerald-200 p-4">
          <p
            className="mb-3 truncate text-xs text-emerald-700"
            title={user?.email}
          >
            {user?.email}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={logout}
          >
            Sign out
          </Button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-emerald-200 bg-white px-4 py-2 md:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-md border border-emerald-200 px-2.5 py-1.5 text-sm text-emerald-800 hover:bg-emerald-50 md:hidden"
              aria-label="Open navigation"
            >
              Menu
            </button>
            <div className="flex items-center gap-2">
              <label
                htmlFor="active-firm-select"
                className="text-xs font-semibold uppercase tracking-wide text-emerald-700"
              >
                Active Firm:
              </label>
              {loadingFirms ? (
                <span className="text-xs text-emerald-700">Loading...</span>
              ) : businesses.length === 0 ? (
                <Link
                  to="/businesses"
                  className="text-xs font-medium text-emerald-950 underline hover:text-emerald-800"
                >
                  Add your first firm
                </Link>
              ) : (
                <select
                  id="active-firm-select"
                  value={activeFirmId}
                  onChange={(e) => setActiveFirmId(e.target.value)}
                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-sm font-medium text-emerald-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  {businesses.map((biz) => (
                    <option key={biz.id} value={biz.id}>
                      {biz.name} ({biz.invoicePrefix})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <Link to="/invoices/new">
            <Button size="sm">+ New Invoice</Button>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
