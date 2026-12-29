import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { globalErrorHandler } from "./middlewares/error.middleware.js";
import { notFoundHandler } from "./middlewares/notFound.middleware.js";
import apiRoutes from "./routes/index.js";

const app = express();

app.disable("x-powered-by");

const allowedOrigins = env.CORS_ORIGIN.split(",").map((origin) =>
  origin.trim()
);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    message: "Multi-Business Billing API is running",
  });
});

app.use("/api", apiRoutes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
