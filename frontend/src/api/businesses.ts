import type {
  ApiSuccessResponse,
  Business,
  BusinessPayload,
} from "../types";
import { apiClient } from "./client";

export async function fetchBusinesses() {
  const response =
    await apiClient.get<ApiSuccessResponse<Business[]>>("/businesses");
  return response.data.data;
}

export async function createBusiness(payload: BusinessPayload) {
  const response = await apiClient.post<ApiSuccessResponse<Business>>(
    "/businesses",
    payload
  );
  return response.data.data;
}

export async function updateBusiness(
  id: string,
  payload: Partial<BusinessPayload>
) {
  const response = await apiClient.patch<ApiSuccessResponse<Business>>(
    `/businesses/${id}`,
    payload
  );
  return response.data.data;
}

export async function deleteBusiness(id: string) {
  const response = await apiClient.delete<ApiSuccessResponse<null>>(
    `/businesses/${id}`
  );
  return response.data;
}
