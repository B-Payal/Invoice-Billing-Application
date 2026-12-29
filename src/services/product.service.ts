import { Prisma } from "@prisma/client";
import prisma from "../config/prisma.js";
import { AppError } from "../utils/appError.js";
import { buildPaginationMeta } from "../utils/response.js";
import type {
  CreateProductDto,
  ListProductsQuery,
  UpdateProductDto,
} from "../validators/product.validator.js";

const productSelect = {
  id: true,
  name: true,
  sku: true,
  description: true,
  basePrice: true,
  defaultGstRate: true,
  hsnCode: true,
  unit: true,
  isActive: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      invoiceItems: true,
    },
  },
} as const;

export async function createProduct(ownerId: string, dto: CreateProductDto) {
  return prisma.product.create({
    data: {
      name: dto.name,
      sku: dto.sku ?? null,
      description: dto.description ?? null,
      basePrice: new Prisma.Decimal(dto.basePrice),
      defaultGstRate: new Prisma.Decimal(dto.defaultGstRate),
      hsnCode: dto.hsnCode ?? null,
      unit: dto.unit,
      isActive: dto.isActive,
      ownerId,
    },
    select: productSelect,
  });
}

export async function getProducts(ownerId: string, query: ListProductsQuery) {
  const { page, limit, search, isActive } = query;
  const skip = (page - 1) * limit;

  const where: Prisma.ProductWhereInput = {
    ownerId,
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" } },
            { sku: { contains: search, mode: "insensitive" } },
            { hsnCode: { contains: search, mode: "insensitive" } },
            { description: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: productSelect,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(page, limit, total),
  };
}

export async function getProductById(ownerId: string, id: string) {
  const product = await prisma.product.findFirst({
    where: { id, ownerId },
    select: productSelect,
  });

  if (!product) {
    throw AppError.notFound("Product not found");
  }

  return product;
}

export async function updateProduct(
  ownerId: string,
  id: string,
  dto: UpdateProductDto
) {
  const existing = await prisma.product.findFirst({
    where: { id, ownerId },
    select: { id: true },
  });

  if (!existing) {
    throw AppError.notFound("Product not found");
  }

  return prisma.product.update({
    where: { id },
    data: {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.sku !== undefined ? { sku: dto.sku } : {}),
      ...(dto.description !== undefined
        ? { description: dto.description }
        : {}),
      ...(dto.basePrice !== undefined
        ? { basePrice: new Prisma.Decimal(dto.basePrice) }
        : {}),
      ...(dto.defaultGstRate !== undefined
        ? { defaultGstRate: new Prisma.Decimal(dto.defaultGstRate) }
        : {}),
      ...(dto.hsnCode !== undefined ? { hsnCode: dto.hsnCode } : {}),
      ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
      ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
    },
    select: productSelect,
  });
}

export async function deleteOrDeactivateProduct(ownerId: string, id: string) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({
      where: { id, ownerId },
      select: {
        id: true,
        isActive: true,
        _count: {
          select: { invoiceItems: true },
        },
      },
    });

    if (!product) {
      throw AppError.notFound("Product not found");
    }

    if (product._count.invoiceItems > 0) {
      const updated = await tx.product.update({
        where: { id },
        data: { isActive: false },
        select: productSelect,
      });

      return {
        action: "deactivated" as const,
        product: updated,
      };
    }

    await tx.product.delete({
      where: { id },
    });

    return {
      action: "deleted" as const,
      product: null,
    };
  });
}
