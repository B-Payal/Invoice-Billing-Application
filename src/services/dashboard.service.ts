import prisma from "../config/prisma.js";
import { AppError } from "../utils/appError.js";

function formatMonthKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

function formatMonthLabel(date: Date): string {
  return date.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export async function getDashboardSummary(
  ownerId: string,
  businessId?: string
) {
  const [totalCustomers, totalProducts] = await Promise.all([
    prisma.client.count({ where: { ownerId, isActive: true } }),
    prisma.product.count({ where: { ownerId, isActive: true } }),
  ]);

  if (!businessId) {
    return {
      business: null,
      totalInvoices: 0,
      draftCount: 0,
      finalizedCount: 0,
      cancelledCount: 0,
      totalBilledAmount: "0.00",
      totalCustomers,
      totalProducts,
      monthlySummary: [],
      recentInvoices: [],
    };
  }

  const business = await prisma.business.findFirst({
    where: { id: businessId, ownerId },
    select: {
      id: true,
      name: true,
      legalName: true,
      gstin: true,
      invoicePrefix: true,
    },
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  const now = new Date();
  const sixMonthsStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 5, 1, 0, 0, 0)
  );

  const [
    statusCounts,
    billedAgg,
    recentInvoices,
    lastSixMonthsInvoices,
  ] = await Promise.all([
    prisma.invoice.groupBy({
      by: ["status"],
      where: { businessId: business.id },
      _count: { _all: true },
    }),
    prisma.invoice.aggregate({
      where: { businessId: business.id, status: "FINALIZED" },
      _sum: { totalAmount: true },
    }),
    prisma.invoice.findMany({
      where: { businessId: business.id },
      orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
      take: 5,
      select: {
        id: true,
        billingMode: true,
        invoiceNumber: true,
        invoiceDate: true,
        status: true,
        clientName: true,
        totalAmount: true,
      },
    }),
    prisma.invoice.findMany({
      where: {
        businessId: business.id,
        status: "FINALIZED",
        invoiceDate: { gte: sixMonthsStart },
      },
      select: {
        invoiceDate: true,
        totalAmount: true,
      },
    }),
  ]);

  let draftCount = 0;
  let finalizedCount = 0;
  let cancelledCount = 0;

  for (const row of statusCounts) {
    if (row.status === "DRAFT") draftCount = row._count._all;
    if (row.status === "FINALIZED") finalizedCount = row._count._all;
    if (row.status === "CANCELLED") cancelledCount = row._count._all;
  }

  const monthBuckets = new Map<
    string,
    { month: string; label: string; invoiceCount: number; totalPaise: bigint }
  >();

  for (let offset = 5; offset >= 0; offset -= 1) {
    const dt = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - offset, 1)
    );
    const key = formatMonthKey(dt);
    monthBuckets.set(key, {
      month: key,
      label: formatMonthLabel(dt),
      invoiceCount: 0,
      totalPaise: 0n,
    });
  }

  for (const inv of lastSixMonthsInvoices) {
    const key = formatMonthKey(inv.invoiceDate);
    const bucket = monthBuckets.get(key);
    if (!bucket) continue;

    bucket.invoiceCount += 1;
    const [intPart, fracPart = "00"] = inv.totalAmount.toFixed(2).split(".");
    bucket.totalPaise += BigInt(intPart + fracPart.padEnd(2, "0"));
  }

  const monthlySummary = Array.from(monthBuckets.values()).map((b) => {
    const str = b.totalPaise.toString().padStart(3, "0");
    return {
      month: b.month,
      label: b.label,
      invoiceCount: b.invoiceCount,
      totalAmount: `${str.slice(0, -2)}.${str.slice(-2)}`,
    };
  });

  return {
    business,
    totalInvoices: draftCount + finalizedCount + cancelledCount,
    draftCount,
    finalizedCount,
    cancelledCount,
    totalBilledAmount: (billedAgg._sum.totalAmount ?? 0).toString(),
    totalCustomers,
    totalProducts,
    monthlySummary,
    recentInvoices,
  };
}
