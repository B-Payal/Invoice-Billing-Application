import type {
  ApiPaginatedResponse,
  ApiSuccessResponse,
  Client,
  ClientPayload,
} from "../types";
import { apiClient } from "./client";

export interface ClientListParams {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: "true" | "false";
}

export async function fetchClients(params: ClientListParams = {}) {
  const response = await apiClient.get<ApiPaginatedResponse<Client>>(
    "/clients",
    { params }
  );
  return response.data;
}

export async function createClient(payload: ClientPayload) {
  const response = await apiClient.post<ApiSuccessResponse<Client>>(
    "/clients",
    payload
  );
  return response.data.data;
}

export async function updateClient(
  id: string,
  payload: Partial<ClientPayload>
) {
  const response = await apiClient.patch<ApiSuccessResponse<Client>>(
    `/clients/${id}`,
    payload
  );
  return response.data.data;
}

export async function deleteClient(id: string) {
  const response = await apiClient.delete<
    ApiSuccessResponse<{
      action: "deleted" | "deactivated";
      client: Client | null;
    }>
  >(`/clients/${id}`);
  return response.data;
}
