import type { ApiSuccessResponse, AuthResponse, User } from "../types";
import { apiClient } from "./client";

export async function loginRequest(email: string, password: string) {
  const response = await apiClient.post<ApiSuccessResponse<AuthResponse>>(
    "/auth/login",
    { email, password }
  );
  return response.data.data;
}

export async function fetchCurrentUser() {
  const response =
    await apiClient.get<ApiSuccessResponse<User>>("/auth/me");
  return response.data.data;
}
