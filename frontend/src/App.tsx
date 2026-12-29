import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Spinner } from "./components/ui/Spinner";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { FirmProvider } from "./context/FirmContext";
import { BusinessesPage } from "./pages/BusinessesPage";
import { ClientsPage } from "./pages/ClientsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { InvoiceFormPage } from "./pages/InvoiceFormPage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { InvoiceViewPage } from "./pages/InvoiceViewPage";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { ProductsPage } from "./pages/ProductsPage";

function HomeRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-emerald-50">
        <Spinner label="Loading..." />
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  return <Layout />;
}

export default function App() {
  return (
    <AuthProvider>
      <FirmProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            <Route path="/" element={<HomeRoute />}>
              <Route index element={<DashboardPage />} />
            </Route>

            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/invoices" element={<InvoicesPage />} />
                <Route path="/invoices/new" element={<InvoiceFormPage />} />
                <Route path="/invoices/:id" element={<InvoiceViewPage />} />
                <Route
                  path="/invoices/:id/edit"
                  element={<InvoiceFormPage />}
                />
                <Route path="/businesses" element={<BusinessesPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/clients" element={<ClientsPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </FirmProvider>
    </AuthProvider>
  );
}
