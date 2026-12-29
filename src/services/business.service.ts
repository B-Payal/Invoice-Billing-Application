import prisma from "../config/prisma.js";
import { AppError } from "../utils/appError.js";
import type {
  CreateBusinessDto,
  UpdateBusinessDto,
} from "../validators/business.validator.js";

const businessSelect = {
  id: true,
  name: true,
  legalName: true,
  gstin: true,
  address: true,
  state: true,
  stateCode: true,
  phone: true,
  email: true,
  logo: true,
  invoicePrefix: true,
  termsAndConditions: true,
  bankName: true,
  bankAccountNumber: true,
  bankIfsc: true,
  bankBranch: true,
  upiId: true,
  signatoryLabel: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      invoices: true,
    },
  },
} as const;

export async function createBusiness(
  ownerId: string,
  dto: CreateBusinessDto
) {
  return prisma.business.create({
    data: {
      name: dto.name,
      legalName: dto.legalName,
      gstin: dto.gstin,
      address: dto.address,
      state: dto.state,
      stateCode: dto.stateCode,
      phone: dto.phone ?? null,
      email: dto.email ?? null,
      logo: dto.logo ?? null,
      invoicePrefix: dto.invoicePrefix,
      termsAndConditions: dto.termsAndConditions ?? null,
      bankName: dto.bankName ?? null,
      bankAccountNumber: dto.bankAccountNumber ?? null,
      bankIfsc: dto.bankIfsc ?? null,
      bankBranch: dto.bankBranch ?? null,
      upiId: dto.upiId ?? null,
      signatoryLabel: dto.signatoryLabel ?? null,
      ownerId,
    },
    select: businessSelect,
  });
}

export async function getAllBusinesses(ownerId: string) {
  return prisma.business.findMany({
    where: { ownerId },
    orderBy: { createdAt: "asc" },
    select: businessSelect,
  });
}

export async function getBusinessById(ownerId: string, id: string) {
  const business = await prisma.business.findFirst({
    where: { id, ownerId },
    select: businessSelect,
  });

  if (!business) {
    throw AppError.notFound("Business not found");
  }

  return business;
}

export async function updateBusiness(
  ownerId: string,
  id: string,
  dto: UpdateBusinessDto
) {
  const existing = await prisma.business.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound("Business not found");
  }

  return prisma.business.update({
    where: { id },
    data: {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.legalName !== undefined ? { legalName: dto.legalName } : {}),
      ...(dto.gstin !== undefined ? { gstin: dto.gstin } : {}),
      ...(dto.address !== undefined ? { address: dto.address } : {}),
      ...(dto.state !== undefined ? { state: dto.state } : {}),
      ...(dto.stateCode !== undefined ? { stateCode: dto.stateCode } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.logo !== undefined ? { logo: dto.logo } : {}),
      ...(dto.invoicePrefix !== undefined
        ? { invoicePrefix: dto.invoicePrefix }
        : {}),
      ...(dto.termsAndConditions !== undefined
        ? { termsAndConditions: dto.termsAndConditions }
        : {}),
      ...(dto.bankName !== undefined ? { bankName: dto.bankName } : {}),
      ...(dto.bankAccountNumber !== undefined
        ? { bankAccountNumber: dto.bankAccountNumber }
        : {}),
      ...(dto.bankIfsc !== undefined ? { bankIfsc: dto.bankIfsc } : {}),
      ...(dto.bankBranch !== undefined ? { bankBranch: dto.bankBranch } : {}),
      ...(dto.upiId !== undefined ? { upiId: dto.upiId } : {}),
      ...(dto.signatoryLabel !== undefined
        ? { signatoryLabel: dto.signatoryLabel }
        : {}),
    },
    select: businessSelect,
  });
}

export async function deleteBusiness(ownerId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const business = await tx.business.findFirst({
      where: { id, ownerId },
      select: {
        id: true,
        _count: {
          select: { invoices: true },
        },
      },
    });

    if (!business) {
      throw AppError.notFound("Business not found");
    }

    if (business._count.invoices > 0) {
      throw AppError.conflict(
        "Business with existing invoices cannot be deleted"
      );
    }

    await tx.business.delete({
      where: { id },
    });
  });
}
