import axios, { AxiosError } from "axios";
import type { ApiErrorDetail, ApiErrorResponse } from "../types";

const TOKEN_STORAGE_KEY = "billing_auth_token";

let unauthorizedHandler: (() => void) | null = null;

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function registerUnauthorizedHandler(handler: () => void): void {
  unauthorizedHandler = handler;
}

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<ApiErrorResponse>) => {
    if (error.response?.status === 401 && unauthorizedHandler) {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);

export function extractApiError(error: unknown): {
  message: string;
  fieldErrors: Record<string, string>;
} {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data;
    const fieldErrors: Record<string, string> = {};
    if (data?.errors && Array.isArray(data.errors)) {
      data.errors.forEach((detail: ApiErrorDetail) => {
        if (detail.field) {
          fieldErrors[detail.field] = detail.message;
        }
      });
    }

    return {
      message:
        data?.message ||
        error.message ||
        "An unexpected error occurred while communicating with the server",
      fieldErrors,
    };
  }

  return {
    message:
      error instanceof Error ? error.message : "An unexpected error occurred",
    fieldErrors: {},
  };
}
