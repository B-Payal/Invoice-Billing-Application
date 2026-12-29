import { Router } from "express";
import authRoutes from "./auth.routes.js";
import businessRoutes from "./business.routes.js";
import clientRoutes from "./client.routes.js";
import dashboardRoutes from "./dashboard.routes.js";
import invoiceRoutes from "./invoice.routes.js";
import productRoutes from "./product.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    success: true,
    data: { status: "ok" },
  });
});

router.use("/auth", authRoutes);
router.use("/businesses", businessRoutes);
router.use("/products", productRoutes);
router.use("/clients", clientRoutes);
router.use("/invoices", invoiceRoutes);
router.use("/dashboard", dashboardRoutes);

export default router;
