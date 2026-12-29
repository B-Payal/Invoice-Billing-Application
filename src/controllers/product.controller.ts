import type { Request, Response } from "express";
import { getAuthenticatedUserId } from "../middlewares/auth.middleware.js";
import * as productService from "../services/product.service.js";
import { sendPaginated, sendSuccess } from "../utils/response.js";
import { idParamSchema } from "../validators/common.validator.js";
import {
  listProductsQuerySchema,
  type CreateProductDto,
  type UpdateProductDto,
} from "../validators/product.validator.js";

export async function createProductController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const dto = req.body as CreateProductDto;
  const product = await productService.createProduct(ownerId, dto);
  return sendSuccess(res, product, 201, "Product created successfully");
}

export async function getProductsController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const query = listProductsQuerySchema.parse(req.query);
  const { items, meta } = await productService.getProducts(ownerId, query);
  return sendPaginated(res, items, meta);
}

export async function getProductByIdController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const product = await productService.getProductById(ownerId, id);
  return sendSuccess(res, product);
}

export async function updateProductController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const dto = req.body as UpdateProductDto;
  const product = await productService.updateProduct(ownerId, id, dto);
  return sendSuccess(res, product, 200, "Product updated successfully");
}

export async function deleteProductController(req: Request, res: Response) {
  const ownerId = getAuthenticatedUserId(req);
  const { id } = idParamSchema.parse(req.params);
  const result = await productService.deleteOrDeactivateProduct(ownerId, id);

  if (result.action === "deactivated") {
    return sendSuccess(
      res,
      { action: result.action, product: result.product },
      200,
      "Product is used in historical invoices and was deactivated instead of deleted"
    );
  }

  return sendSuccess(
    res,
    { action: result.action, product: null },
    200,
    "Product deleted successfully"
  );
}
