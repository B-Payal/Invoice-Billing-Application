import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import { AppError } from "../utils/appError.js";
import { buildPaginationMeta } from "../utils/response.js";
import type {
  CreateClientDto,
  ListClientsQuery,
  UpdateClientDto,
} from "../validators/client.validator.js";

const clientSelect = {
  id: true,
  name: true,
  phone: true,
  email: true,
  address: true,
  gstin: true,
  state: true,
  stateCode: true,
  isActive: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      invoices: true,
    },
  },
} as const;

export async function createClient(ownerId: string, dto: CreateClientDto) {
  return prisma.client.create({
    data: {
      name: dto.name,
      phone: dto.phone ?? null,
      email: dto.email ?? null,
      address: dto.address ?? null,
      gstin: dto.gstin ?? null,
      state: dto.state ?? null,
      stateCode: dto.stateCode ?? null,
      isActive: dto.isActive,
      ownerId,
    },
    select: clientSelect,
  });
}

export async function getClients(ownerId: string, query: ListClientsQuery) {
  const { page, limit, search, isActive } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ClientWhereInput = {
    ownerId,
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { phone: { contains: search, mode: "insensitive" } },
            { gstin: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.client.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: clientSelect,
    }),
    prisma.client.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function getClientById(ownerId: string, id: string) {
  const client = await prisma.client.findFirst({
    where: { id, ownerId },
    select: clientSelect,
  });

  if (!client) {
    throw AppError.notFound("Client not found");
  }

  return client;
}

export async function updateClient(
  ownerId: string,
  id: string,
  dto: UpdateClientDto
) {
  const existing = await prisma.client.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound("Client not found");
  }

  return prisma.client.update({
    where: { id },
    data: {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
      ...(dto.email !== undefined ? { email: dto.email } : {}),
      ...(dto.address !== undefined ? { address: dto.address } : {}),
      ...(dto.gstin !== undefined ? { gstin: dto.gstin } : {}),
      ...(dto.state !== undefined ? { state: dto.state } : {}),
      ...(dto.stateCode !== undefined ? { stateCode: dto.stateCode } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    },
    select: clientSelect,
  });
}

export async function deleteOrDeactivateClient(ownerId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const client = await tx.client.findFirst({
      where: { id, ownerId },
      select: {
        id: true,
        isActive: true,
        _count: {
          select: { invoices: true },
        },
      },
    });

    if (!client) {
      throw AppError.notFound("Client not found");
    }

    if (client._count.invoices > 0) {
      const updated = await tx.client.update({
        where: { id },
        data: { isActive: false },
        select: clientSelect,
      });

      return {
        action: "deactivated" as const,
        client: updated,
      };
    }

    await tx.client.delete({
      where: { id },
    });

    return {
      action: "deleted" as const,
      client: null,
    };
  });
}
