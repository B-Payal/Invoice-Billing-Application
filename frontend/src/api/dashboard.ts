import type { ApiSuccessResponse, DashboardSummary } from "../types";
import { apiClient } from "./client";

export async function fetchDashboardSummary(businessId?: string) {
  const response = await apiClient.get<ApiSuccessResponse<DashboardSummary>>(
    "/dashboard",
    { params: businessId ? { businessId } : undefined }
  );
  return response.data.data;
}
