import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Product,
  ProductPayload,
} from "../types";
import { apiClient } from "./client";

export interface ProductListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: "true" | "false";
}

export async function fetchProducts(params: ProductListParams = {}) {
  const response = await apiClient.get<ApiPaginatedResponse<Product>>(
    "/products",
    { params }
  );
  return response.data;
}

export async function createProduct(payload: ProductPayload) {
  const response = await apiClient.post<ApiSuccessResponse<Product>>(
    "/products",
    payload
  );
  return response.data.data;
}

export async function updateProduct(
  id: string,
  payload: Partial<ProductPayload>
) {
  const response = await apiClient.patch<ApiSuccessResponse<Product>>(
    `/products/${id}`,
    payload
  );
  return response.data.data;
}

export async function deleteProduct(id: string) {
  const response = await apiClient.delete<
    ApiSuccessResponse<{
      action: "deleted" | "deactivated";
      product: Product | null;
    }>
  >(`/products/${id}`);
  return response.data;
}
