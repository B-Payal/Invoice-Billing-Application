import {
  Prisma,
  type BillingMode,
  type Business,
  type InvoiceStatus,
} from "@prisma/client";
import prisma from "../config/prisma.js";
import { amountToIndianWords } from "../utils/amountInWords.js";
import { AppError } from "../utils/appError.js";
import {
  calculateInvoiceTotals,
  calculateReceiptTotals,
} from "../utils/invoiceCalculator.js";
import { buildPaginationMeta } from "../utils/response.js";
import type {
  CancelInvoiceDto,
  CreateInvoiceDto,
  FinalizeInvoiceDto,
  InvoiceItemInputDto,
  ListInvoicesQuery,
  UpdateInvoiceDto,
} from "../validators/invoice.validator.js";

export const DEFAULT_WARRANTY_TEXT = "Pump + Motor — 2 Years";

const invoiceSummarySelect = {
  id: true,
  billingMode: true,
  invoiceNumber: true,
  invoiceDate: true,
  status: true,
  businessId: true,
  businessName: true,
  businessLegalName: true,
  businessGstin: true,
  clientId: true,
  clientName: true,
  clientPhone: true,
  clientGstin: true,
  subtotal: true,
  totalCgst: true,
  totalSgst: true,
  totalIgst: true,
  totalTax: true,
  hasDiscount: true,
  discountLabel: true,
  discountAmount: true,
  includeWarranty: true,
  warrantyText: true,
  totalAmount: true,
  amountInWords: true,
  finalizedAt: true,
  cancelledAt: true,
  cancellationReason: true,
  createdAt: true,
  updatedAt: true,
} as const;

function buildBusinessSnapshot(business: Business) {
  return {
    businessName: business.name,
    businessLegalName: business.legalName,
    businessGstin: business.gstin,
    businessAddress: business.address,
    businessState: business.state,
    businessStateCode: business.stateCode,
    businessPhone: business.phone,
    businessEmail: business.email,
    businessLogo: business.logo,
    businessTerms: business.termsAndConditions,
    businessBankName: business.bankName,
    businessBankAccountNumber: business.bankAccountNumber,
    businessBankIfsc: business.bankIfsc,
    businessBankBranch: business.bankBranch,
    businessUpiId: business.upiId,
    businessSignatoryLabel: business.signatoryLabel,
  };
}

interface ClientSnapshotFields {
  clientId?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  clientAddress?: string | null;
  clientGstin?: string | null;
  clientState?: string | null;
  clientStateCode?: string | null;
}

async function resolveClientSnapshot(
  tx: Prisma.TransactionClient,
  ownerId: string,
  input: ClientSnapshotFields
) {
  if (input.clientId) {
    const client = await tx.client.findFirst({
      where: { id: input.clientId, ownerId },
    });

    if (!client) {
      throw AppError.notFound("Selected customer was not found");
    }

    return {
      clientId: client.id,
      clientName: input.clientName ?? client.name,
      clientPhone:
        input.clientPhone !== undefined ? input.clientPhone : client.phone,
      clientEmail:
        input.clientEmail !== undefined ? input.clientEmail : client.email,
      clientAddress:
        input.clientAddress !== undefined
          ? input.clientAddress
          : client.address,
      clientGstin:
        input.clientGstin !== undefined ? input.clientGstin : client.gstin,
      clientState:
        input.clientState !== undefined ? input.clientState : client.state,
      clientStateCode:
        input.clientStateCode !== undefined
          ? input.clientStateCode
          : client.stateCode,
    };
  }

  return {
    clientId: null,
    clientName: input.clientName ?? null,
    clientPhone: input.clientPhone ?? null,
    clientEmail: input.clientEmail ?? null,
    clientAddress: input.clientAddress ?? null,
    clientGstin: input.clientGstin ?? null,
    clientState: input.clientState ?? null,
    clientStateCode: input.clientStateCode ?? null,
  };
}

async function validateProductOwnership(
  tx: Prisma.TransactionClient,
  ownerId: string,
  items: InvoiceItemInputDto[]
) {
  const productIds = Array.from(
    new Set(
      items
        .map((item) => item.productId)
        .filter((id): id is string => Boolean(id))
    )
  );

  if (productIds.length === 0) return;

  const found = await tx.product.findMany({
    where: {
      id: { in: productIds },
      ownerId,
    },
    select: { id: true },
  });

  if (found.length !== productIds.length) {
    throw AppError.badRequest(
      "One or more selected products do not exist or belong to another account"
    );
  }
}

async function ensureUniqueInvoiceNumber(
  tx: Prisma.TransactionClient,
  businessId: string,
  billingMode: BillingMode,
  invoiceNumber: string,
  excludeInvoiceId?: string
) {
  const existing = await tx.invoice.findFirst({
    where: {
      businessId,
      billingMode,
      invoiceNumber,
      ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    const label = billingMode === "WITH_GST" ? "Invoice" : "Receipt";
    throw AppError.conflict(
      `${label} number "${invoiceNumber}" already exists for this business`
    );
  }
}

function computeTotalsForMode(
  billingMode: BillingMode,
  items: Array<{ quantity: string | number; unitPrice: string | number }>,
  options: { hasDiscount?: boolean; discountAmount?: string | number }
) {
  if (billingMode === "WITHOUT_GST") {
    try {
      const receipt = calculateReceiptTotals(items, options);
      return {
        ...receipt,
        amountInWords: amountToIndianWords(receipt.totalAmount),
      };
    } catch (err) {
      throw AppError.badRequest(
        err instanceof Error ? err.message : "Invalid receipt discount amount"
      );
    }
  }

  const gst = calculateInvoiceTotals(items);
  return {
    ...gst,
    discountAmount: "0.00",
    amountInWords: amountToIndianWords(gst.totalAmount),
  };
}

function buildInvoiceItemsCreateData(
  items: InvoiceItemInputDto[],
  calculatedItems: ReturnType<typeof calculateInvoiceTotals>["items"]
) {
  return items.map((item, idx) => {
    const calc = calculatedItems[idx];
    return {
      productId: item.productId ?? null,
      productName: item.productName,
      description: item.description ?? null,
      hsnCode: item.hsnCode ?? null,
      unit: item.unit,
      quantity: new Prisma.Decimal(calc.quantity),
      unitPrice: new Prisma.Decimal(calc.unitPrice),
      gstRate: new Prisma.Decimal(calc.gstRate),
      taxableAmount: new Prisma.Decimal(calc.taxableAmount),
      cgstAmount: new Prisma.Decimal(calc.cgstAmount),
      sgstAmount: new Prisma.Decimal(calc.sgstAmount),
      igstAmount: new Prisma.Decimal(calc.igstAmount),
      totalTax: new Prisma.Decimal(calc.totalTax),
      totalAmount: new Prisma.Decimal(calc.totalAmount),
    };
  });
}

export async function getInvoices(ownerId: string, query: ListInvoicesQuery) {
  const { page, limit, search, businessId, billingMode, status, fromDate, toDate } =
    query;
  const skip = (page - 1) * limit;

  if (businessId) {
    const business = await prisma.business.findFirst({
      where: { id: businessId, ownerId },
      select: { id: true },
    });

    if (!business) {
      throw AppError.notFound("Business not found");
    }
  }

  const dateFilter: Prisma.DateTimeFilter = {};
  if (fromDate) {
    dateFilter.gte = new Date(`${fromDate}T00:00:00.000Z`);
  }
  if (toDate) {
    dateFilter.lte = new Date(`${toDate}T23:59:59.999Z`);
  }

  const where: Prisma.InvoiceWhereInput = {
    business: { ownerId },
    ...(businessId ? { businessId } : {}),
    ...(billingMode ? { billingMode } : {}),
    ...(status ? { status } : {}),
    ...(fromDate || toDate ? { invoiceDate: dateFilter } : {}),
    ...(search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: "insensitive" } },
            { clientName: { contains: search, mode: "insensitive" } },
            { clientGstin: { contains: search, mode: "insensitive" } },
            { clientPhone: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ invoiceDate: "desc" }, { createdAt: "desc" }],
      select: invoiceSummarySelect,
    }),
    prisma.invoice.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function getInvoiceById(ownerId: string, id: string) {
  const invoice = await prisma.invoice.findFirst({
    where: {
      id,
      business: { ownerId },
    },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!invoice) {
    throw AppError.notFound("Invoice or receipt not found");
  }

  return invoice;
}

export async function createInvoice(ownerId: string, dto: CreateInvoiceDto) {
  return prisma.$transaction(async (tx) => {
    const business = await tx.business.findFirst({
      where: { id: dto.businessId, ownerId },
    });

    if (!business) {
      throw AppError.notFound("Business not found");
    }

    const billingMode: BillingMode = dto.billingMode;

    // Serial/receipt numbers are always entered manually (never auto-generated).
    const invoiceNumber: string | null = dto.invoiceNumber ?? null;
    if (invoiceNumber) {
      await ensureUniqueInvoiceNumber(tx, business.id, billingMode, invoiceNumber);
    } else if (dto.status === "FINALIZED") {
      throw AppError.badRequest(
        billingMode === "WITH_GST"
          ? "Invoice serial number is required to finalize"
          : "Receipt number is required to finalize"
      );
    }

    const clientSnapshot = await resolveClientSnapshot(tx, ownerId, {
      clientId: dto.clientId,
      clientName: dto.clientName,
      clientPhone: dto.clientPhone,
      clientEmail: dto.clientEmail,
      clientAddress: dto.clientAddress,
      clientGstin: billingMode === "WITH_GST" ? dto.clientGstin : null,
      clientState: billingMode === "WITH_GST" ? dto.clientState : null,
      clientStateCode: billingMode === "WITH_GST" ? dto.clientStateCode : null,
    });

    if (dto.status === "FINALIZED" && !clientSnapshot.clientName) {
      throw AppError.badRequest(
        "Customer name is required to finalize"
      );
    }

    await validateProductOwnership(tx, ownerId, dto.items);

    const includeWarranty =
      billingMode === "WITHOUT_GST" ? Boolean(dto.includeWarranty) : false;
    const warrantyText = includeWarranty
      ? dto.warrantyText?.trim() || DEFAULT_WARRANTY_TEXT
      : null;

    const hasDiscount =
      billingMode === "WITHOUT_GST" ? Boolean(dto.hasDiscount) : false;
    const discountLabel = hasDiscount ? dto.discountLabel?.trim() || null : null;

    // Always recalculate totals authoritatively on the backend.
    const totals = computeTotalsForMode(
      billingMode,
      dto.items.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      })),
      {
        hasDiscount,
        discountAmount: dto.discountAmount,
      }
    );

    const status: InvoiceStatus = dto.status;

    return tx.invoice.create({
      data: {
        businessId: business.id,
        billingMode,
        invoiceNumber,
        invoiceDate: dto.invoiceDate,
        status,
        finalizedAt: status === "FINALIZED" ? new Date() : null,
        ...buildBusinessSnapshot(business),
        ...clientSnapshot,
        cgstRate: new Prisma.Decimal(totals.cgstRate),
        sgstRate: new Prisma.Decimal(totals.sgstRate),
        subtotal: new Prisma.Decimal(totals.subtotal),
        totalCgst: new Prisma.Decimal(totals.totalCgst),
        totalSgst: new Prisma.Decimal(totals.totalSgst),
        totalIgst: new Prisma.Decimal(totals.totalIgst),
        totalTax: new Prisma.Decimal(totals.totalTax),
        hasDiscount,
        discountLabel,
        discountAmount: new Prisma.Decimal(totals.discountAmount),
        includeWarranty,
        warrantyText,
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords: totals.amountInWords,
        notes: dto.notes ?? null,
        items: {
          create: buildInvoiceItemsCreateData(dto.items, totals.items),
        },
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });
}

export async function updateDraftInvoice(
  ownerId: string,
  id: string,
  dto: UpdateInvoiceDto
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({
      where: {
        id,
        business: { ownerId },
      },
      include: {
        business: true,
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!existing) {
      throw AppError.notFound("Invoice or receipt not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT records can be edited. This record is ${existing.status}.`
      );
    }

    const billingMode = existing.billingMode;

    if (dto.invoiceNumber !== undefined && dto.invoiceNumber !== null) {
      await ensureUniqueInvoiceNumber(
        tx,
        existing.businessId,
        billingMode,
        dto.invoiceNumber,
        existing.id
      );
    }

    const clientFieldsProvided =
      dto.clientId !== undefined ||
      dto.clientName !== undefined ||
      dto.clientPhone !== undefined ||
      dto.clientEmail !== undefined ||
      dto.clientAddress !== undefined ||
      dto.clientGstin !== undefined ||
      dto.clientState !== undefined ||
      dto.clientStateCode !== undefined;

    const clientSnapshot = clientFieldsProvided
      ? await resolveClientSnapshot(tx, ownerId, {
          clientId:
            dto.clientId !== undefined ? dto.clientId : existing.clientId,
          clientName:
            dto.clientName !== undefined ? dto.clientName : existing.clientName,
          clientPhone:
            dto.clientPhone !== undefined
              ? dto.clientPhone
              : existing.clientPhone,
          clientEmail:
            dto.clientEmail !== undefined
              ? dto.clientEmail
              : existing.clientEmail,
          clientAddress:
            dto.clientAddress !== undefined
              ? dto.clientAddress
              : existing.clientAddress,
          clientGstin:
            billingMode === "WITH_GST"
              ? dto.clientGstin !== undefined
                ? dto.clientGstin
                : existing.clientGstin
              : null,
          clientState:
            billingMode === "WITH_GST"
              ? dto.clientState !== undefined
                ? dto.clientState
                : existing.clientState
              : null,
          clientStateCode:
            billingMode === "WITH_GST"
              ? dto.clientStateCode !== undefined
                ? dto.clientStateCode
                : existing.clientStateCode
              : null,
        })
      : undefined;

    const nextIncludeWarranty =
      billingMode === "WITHOUT_GST"
        ? dto.includeWarranty !== undefined
          ? dto.includeWarranty
          : existing.includeWarranty
        : false;
    const nextWarrantyText = nextIncludeWarranty
      ? (dto.warrantyText !== undefined
          ? dto.warrantyText?.trim()
          : existing.warrantyText) || DEFAULT_WARRANTY_TEXT
      : null;

    const nextHasDiscount =
      billingMode === "WITHOUT_GST"
        ? dto.hasDiscount !== undefined
          ? dto.hasDiscount
          : existing.hasDiscount
        : false;
    const nextDiscountLabel = nextHasDiscount
      ? dto.discountLabel !== undefined
        ? dto.discountLabel?.trim() || null
        : existing.discountLabel
      : null;
    const nextDiscountAmountInput = nextHasDiscount
      ? dto.discountAmount !== undefined
        ? dto.discountAmount
        : existing.discountAmount.toString()
      : "0";

    const itemsToCalc = dto.items
      ? dto.items.map((item) => ({
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
      : existing.items.map((item) => ({
          quantity: item.quantity.toString(),
          unitPrice: item.unitPrice.toString(),
        }));

    let totalsUpdate: Prisma.InvoiceUncheckedUpdateInput = {
      includeWarranty: nextIncludeWarranty,
      warrantyText: nextWarrantyText,
      hasDiscount: nextHasDiscount,
      discountLabel: nextDiscountLabel,
    };

    const shouldRecalculate =
      Boolean(dto.items) ||
      dto.hasDiscount !== undefined ||
      dto.discountAmount !== undefined;

    if (shouldRecalculate) {
      if (dto.items) {
        await validateProductOwnership(tx, ownerId, dto.items);
      }

      const totals = computeTotalsForMode(billingMode, itemsToCalc, {
        hasDiscount: nextHasDiscount,
        discountAmount: nextDiscountAmountInput,
      });

      if (dto.items) {
        await tx.invoiceItem.deleteMany({
          where: { invoiceId: existing.id },
        });
      }

      totalsUpdate = {
        ...totalsUpdate,
        cgstRate: new Prisma.Decimal(totals.cgstRate),
        sgstRate: new Prisma.Decimal(totals.sgstRate),
        subtotal: new Prisma.Decimal(totals.subtotal),
        totalCgst: new Prisma.Decimal(totals.totalCgst),
        totalSgst: new Prisma.Decimal(totals.totalSgst),
        totalIgst: new Prisma.Decimal(totals.totalIgst),
        totalTax: new Prisma.Decimal(totals.totalTax),
        discountAmount: new Prisma.Decimal(totals.discountAmount),
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords: totals.amountInWords,
        ...(dto.items
          ? {
              items: {
                create: buildInvoiceItemsCreateData(dto.items, totals.items),
              },
            }
          : {}),
      };
    }

    return tx.invoice.update({
      where: { id: existing.id },
      data: {
        ...buildBusinessSnapshot(existing.business),
        ...(clientSnapshot ?? {}),
        ...(dto.invoiceNumber !== undefined
          ? { invoiceNumber: dto.invoiceNumber }
          : {}),
        ...(dto.invoiceDate !== undefined
          ? { invoiceDate: dto.invoiceDate }
          : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...totalsUpdate,
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });
}

export async function finalizeInvoice(
  ownerId: string,
  id: string,
  dto: FinalizeInvoiceDto
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({
      where: {
        id,
        business: { ownerId },
      },
      include: {
        business: true,
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!existing) {
      throw AppError.notFound("Invoice or receipt not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT records can be finalized. This record is ${existing.status}.`
      );
    }

    if (!existing.clientName) {
      throw AppError.badRequest(
        "Customer name is required before finalizing"
      );
    }

    if (existing.items.length === 0) {
      throw AppError.badRequest(
        "At least one line item is required before finalizing"
      );
    }

    const invoiceNumber =
      dto.invoiceNumber !== undefined
        ? dto.invoiceNumber
        : existing.invoiceNumber;

    if (!invoiceNumber) {
      throw AppError.badRequest(
        existing.billingMode === "WITH_GST"
          ? "Invoice serial number is required before finalizing"
          : "Receipt number is required before finalizing"
      );
    }

    await ensureUniqueInvoiceNumber(
      tx,
      existing.businessId,
      existing.billingMode,
      invoiceNumber,
      existing.id
    );

    const totals = computeTotalsForMode(
      existing.billingMode,
      existing.items.map((item) => ({
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
      })),
      {
        hasDiscount: existing.hasDiscount,
        discountAmount: existing.discountAmount.toString(),
      }
    );

    return tx.invoice.update({
      where: { id: existing.id },
      data: {
        invoiceNumber,
        ...(dto.invoiceDate ? { invoiceDate: dto.invoiceDate } : {}),
        status: "FINALIZED",
        finalizedAt: new Date(),
        ...buildBusinessSnapshot(existing.business),
        cgstRate: new Prisma.Decimal(totals.cgstRate),
        sgstRate: new Prisma.Decimal(totals.sgstRate),
        subtotal: new Prisma.Decimal(totals.subtotal),
        totalCgst: new Prisma.Decimal(totals.totalCgst),
        totalSgst: new Prisma.Decimal(totals.totalSgst),
        totalIgst: new Prisma.Decimal(totals.totalIgst),
        totalTax: new Prisma.Decimal(totals.totalTax),
        discountAmount: new Prisma.Decimal(totals.discountAmount),
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords: totals.amountInWords,
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });
}

export async function cancelInvoice(
  ownerId: string,
  id: string,
  dto: CancelInvoiceDto
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({
      where: {
        id,
        business: { ownerId },
      },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw AppError.notFound("Invoice or receipt not found");
    }

    if (existing.status === "CANCELLED") {
      throw AppError.conflict("Record is already cancelled");
    }

    return tx.invoice.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancellationReason: dto.reason ?? null,
      },
      include: {
        items: {
          orderBy: { createdAt: "asc" },
        },
      },
    });
  });
}

export async function deleteDraftInvoice(ownerId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.invoice.findFirst({
      where: {
        id,
        business: { ownerId },
      },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw AppError.notFound("Invoice or receipt not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT records can be deleted. ${existing.status} records must be retained for audit purposes.`
      );
    }

    await tx.invoiceItem.deleteMany({
      where: { invoiceId: existing.id },
    });

    await tx.invoice.delete({
      where: { id: existing.id },
    });
  });
}
