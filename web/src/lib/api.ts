import type { Product, ProductInput, PublicConfig } from "./types";

const API_BASE = (
  import.meta.env.PUBLIC_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body:
      options.body === undefined
        ? undefined
        : JSON.stringify(options.body),
  });

  if (!response.ok) {
    let message = "No se pudo completar la solicitud";

    try {
      const payload = (await response.json()) as { error?: unknown };
      if (typeof payload.error === "string" && payload.error) {
        message = payload.error;
      }
    } catch {
      // Respuesta sin JSON: se conserva el mensaje genérico.
    }

    throw new ApiError(message, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function fetchProducts(
  filters: { search?: string; category?: string } = {},
): Promise<Product[]> {
  const params = new URLSearchParams();

  if (filters.search) params.set("search", filters.search);
  if (filters.category) params.set("category", filters.category);

  const query = params.toString();
  const data = await request<{ products: Product[] }>(
    `/api/products${query ? `?${query}` : ""}`,
  );
  return data.products;
}

export async function fetchPublicConfig(): Promise<PublicConfig> {
  return request<PublicConfig>("/api/public-config");
}

export async function fetchAdminProducts(
  token: string,
): Promise<Product[]> {
  const data = await request<{ products: Product[] }>(
    "/api/admin/products",
    { token },
  );
  return data.products;
}

export async function createAdminProduct(
  token: string,
  product: ProductInput,
): Promise<string> {
  const data = await request<{ id: string }>("/api/admin/products", {
    method: "POST",
    token,
    body: product,
  });
  return data.id;
}

export async function updateAdminProduct(
  token: string,
  id: string,
  product: ProductInput,
): Promise<void> {
  await request(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    token,
    body: product,
  });
}

export async function setAdminProductActive(
  token: string,
  id: string,
  active: boolean,
): Promise<void> {
  await request(`/api/admin/products/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    token,
    body: { active },
  });
}

export async function deleteAdminProduct(
  token: string,
  id: string,
): Promise<void> {
  await request(`/api/admin/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
    token,
  });
}
