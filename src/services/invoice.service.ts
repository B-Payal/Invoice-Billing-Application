import { Prisma, type Business, type InvoiceStatus } from "@prisma/client";
import prisma from "../config/prisma.js";
import { amountToIndianWords } from "../utils/amountInWords.js";
import { AppError } from "../utils/appError.js";
import { calculateInvoiceTotals } from "../utils/invoiceCalculator.js";
import { buildPaginationMeta } from "../utils/response.js";
import type {
  CancelInvoiceDto,
  CreateInvoiceDto,
  FinalizeInvoiceDto,
  InvoiceItemInputDto,
  ListInvoicesQuery,
  UpdateInvoiceDto,
} from "../validators/invoice.validator.js";

const invoiceSummarySelect = {
  id: true,
  invoiceNumber: true,
  invoiceDate: true,
  status: true,
  businessId: true,
  businessName: true,
  businessLegalName: true,
  businessGstin: true,
  clientId: true,
  clientName: true,
  clientGstin: true,
  subtotal: true,
  totalCgst: true,
  totalSgst: true,
  totalIgst: true,
  totalTax: true,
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
  invoiceNumber: string,
  excludeInvoiceId?: string
) {
  const existing = await tx.invoice.findFirst({
    where: {
      businessId,
      invoiceNumber,
      ...(excludeInvoiceId ? { id: { not: excludeInvoiceId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw AppError.conflict(
      `Invoice number "${invoiceNumber}" already exists for this business`
    );
  }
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
  const { page, limit, search, businessId, status, fromDate, toDate } = query;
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
    ...(status ? { status } : {}),
    ...(fromDate || toDate ? { invoiceDate: dateFilter } : {}),
    ...(search
      ? {
          OR: [
            { invoiceNumber: { contains: search, mode: "insensitive" } },
            { clientName: { contains: search, mode: "insensitive" } },
            { clientGstin: { contains: search, mode: "insensitive" } },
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
    throw AppError.notFound("Invoice not found");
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

    if (dto.invoiceNumber) {
      await ensureUniqueInvoiceNumber(tx, business.id, dto.invoiceNumber);
    }

    const clientSnapshot = await resolveClientSnapshot(tx, ownerId, {
      clientId: dto.clientId,
      clientName: dto.clientName,
      clientPhone: dto.clientPhone,
      clientEmail: dto.clientEmail,
      clientAddress: dto.clientAddress,
      clientGstin: dto.clientGstin,
      clientState: dto.clientState,
      clientStateCode: dto.clientStateCode,
    });

    if (dto.status === "FINALIZED") {
      if (!dto.invoiceNumber) {
        throw AppError.badRequest(
          "Invoice number is required to finalize an invoice"
        );
      }
      if (!clientSnapshot.clientName) {
        throw AppError.badRequest(
          "Customer name is required to finalize an invoice"
        );
      }
    }

    await validateProductOwnership(tx, ownerId, dto.items);

    // Always recalculate all taxes and totals on the backend.
    const totals = calculateInvoiceTotals(
      dto.items.map((item) => ({
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }))
    );
    const amountInWords = amountToIndianWords(totals.totalAmount);

    const status: InvoiceStatus = dto.status;

    return tx.invoice.create({
      data: {
        businessId: business.id,
        invoiceNumber: dto.invoiceNumber ?? null,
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
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords,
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
      throw AppError.notFound("Invoice not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT invoices can be edited. This invoice is ${existing.status}.`
      );
    }

    if (dto.invoiceNumber !== undefined && dto.invoiceNumber !== null) {
      await ensureUniqueInvoiceNumber(
        tx,
        existing.businessId,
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
            dto.clientGstin !== undefined
              ? dto.clientGstin
              : existing.clientGstin,
          clientState:
            dto.clientState !== undefined
              ? dto.clientState
              : existing.clientState,
          clientStateCode:
            dto.clientStateCode !== undefined
              ? dto.clientStateCode
              : existing.clientStateCode,
        })
      : undefined;

    let totalsUpdate: Prisma.InvoiceUncheckedUpdateInput = {};

    if (dto.items) {
      await validateProductOwnership(tx, ownerId, dto.items);

      const totals = calculateInvoiceTotals(
        dto.items.map((item) => ({
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        }))
      );
      const amountInWords = amountToIndianWords(totals.totalAmount);

      await tx.invoiceItem.deleteMany({
        where: { invoiceId: existing.id },
      });

      totalsUpdate = {
        cgstRate: new Prisma.Decimal(totals.cgstRate),
        sgstRate: new Prisma.Decimal(totals.sgstRate),
        subtotal: new Prisma.Decimal(totals.subtotal),
        totalCgst: new Prisma.Decimal(totals.totalCgst),
        totalSgst: new Prisma.Decimal(totals.totalSgst),
        totalIgst: new Prisma.Decimal(totals.totalIgst),
        totalTax: new Prisma.Decimal(totals.totalTax),
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords,
        items: {
          create: buildInvoiceItemsCreateData(dto.items, totals.items),
        },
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
      throw AppError.notFound("Invoice not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT invoices can be finalized. This invoice is ${existing.status}.`
      );
    }

    const invoiceNumber =
      dto.invoiceNumber !== undefined
        ? dto.invoiceNumber
        : existing.invoiceNumber;

    if (!invoiceNumber) {
      throw AppError.badRequest(
        "Invoice number is required before finalizing an invoice"
      );
    }

    if (!existing.clientName) {
      throw AppError.badRequest(
        "Customer name is required before finalizing an invoice"
      );
    }

    if (existing.items.length === 0) {
      throw AppError.badRequest(
        "At least one line item is required before finalizing an invoice"
      );
    }

    await ensureUniqueInvoiceNumber(
      tx,
      existing.businessId,
      invoiceNumber,
      existing.id
    );

    // Re-verify totals on backend at finalization time
    const totals = calculateInvoiceTotals(
      existing.items.map((item) => ({
        quantity: item.quantity.toString(),
        unitPrice: item.unitPrice.toString(),
      }))
    );
    const amountInWords = amountToIndianWords(totals.totalAmount);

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
        totalAmount: new Prisma.Decimal(totals.totalAmount),
        amountInWords,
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
      throw AppError.notFound("Invoice not found");
    }

    if (existing.status === "CANCELLED") {
      throw AppError.conflict("Invoice is already cancelled");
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
      throw AppError.notFound("Invoice not found");
    }

    if (existing.status !== "DRAFT") {
      throw AppError.conflict(
        `Only DRAFT invoices can be deleted. ${existing.status} invoices must be retained for audit purposes.`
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
