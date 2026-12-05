import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express, { type RequestHandler } from "express";
import { ProductNotFoundError } from "../src/products/service.js";
import type { NewProduct, Product } from "../src/products/types.js";
import {
  createApiRouter,
  type ProductRepository,
} from "../src/web/api.js";

let server: Server;
let baseUrl = "";
let products: Product[] = [];
let nextId = 1;

const requireAdmin: RequestHandler = (req, res, next) => {
  if (req.headers.authorization !== "Bearer admin-token") {
    res.status(401).json({ error: "Token requerido" });
    return;
  }
  next();
};

const repository: ProductRepository = {
  getActiveProducts: async () => products.filter((product) => product.active),
  getAllProducts: async () => [...products],
  getProductById: async (id) =>
    products.find((product) => product.id === id) ?? null,
  createProduct: async (product: NewProduct) => {
    const id = `product-${nextId}`;
    nextId += 1;
    products.push({ id, ...product });
    return id;
  },
  updateProduct: async (id: string, product: NewProduct) => {
    const index = products.findIndex((item) => item.id === id);

    if (index < 0) {
      throw new ProductNotFoundError();
    }

    products[index] = { id, ...product };
  },
  setProductActive: async (id: string, active: boolean) => {
    const product = products.find((item) => item.id === id);

    if (!product) {
      throw new ProductNotFoundError();
    }

    product.active = active;
  },
  deleteProduct: async (id: string) => {
    const index = products.findIndex((item) => item.id === id);

    if (index < 0) {
      throw new ProductNotFoundError();
    }

    products.splice(index, 1);
  },
};

const app = express();
app.use("/api", createApiRouter({ requireAdmin, repository }));

before(async () => {
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
});

beforeEach(() => {
  nextId = 1;
  products = [
    {
      id: "laptop",
      name: "Laptop InnovVentas",
      description: "Laptop de prueba",
      category: "Laptops",
      price: 2500,
      stock: 5,
      active: true,
      imageUrl: "https://example.com/laptop.jpg",
    },
    {
      id: "mouse",
      name: "Mouse inalámbrico",
      description: "Mouse de prueba",
      category: "Accesorios",
      price: 45,
      stock: 0,
      active: true,
    },
    {
      id: "oculto",
      name: "Producto oculto",
      description: "No visible",
      category: "Laptops",
      price: 10,
      stock: 1,
      active: false,
    },
  ];
});

test("expone solo productos activos y permite buscar y filtrar", async () => {
  const all = await api("/api/products");
  const filtered = await api(
    "/api/products?search=mouse&category=accesorios",
  );

  assert.equal(all.status, 200);
  const allBody = (await all.json()) as { products: Product[] };
  assert.deepEqual(
    allBody.products.map((product) => product.id),
    ["laptop", "mouse"],
  );

  const filteredBody = (await filtered.json()) as { products: Product[] };
  assert.equal(filteredBody.products.length, 1);
  assert.equal(filteredBody.products[0].id, "mouse");
});

test("oculta productos inactivos en el detalle público", async () => {
  const visible = await api("/api/products/laptop");
  const hidden = await api("/api/products/oculto");
  const missing = await api("/api/products/no-existe");

  assert.equal(visible.status, 200);
  assert.equal(hidden.status, 404);
  assert.equal(missing.status, 404);
});

test("entrega la configuración pública de WhatsApp sin secretos", async () => {
  const response = await api("/api/public-config");
  const body = (await response.json()) as {
    whatsappNumber: string | null;
  };

  assert.equal(response.status, 200);
  assert.ok("whatsappNumber" in body);
  assert.equal(
    body.whatsappNumber === null ||
      typeof body.whatsappNumber === "string",
    true,
  );
});

test("protege todas las operaciones administrativas", async () => {
  const routes = [
    ["GET", "/api/admin/products"],
    ["POST", "/api/admin/products"],
    ["PUT", "/api/admin/products/laptop"],
    ["PATCH", "/api/admin/products/laptop/status"],
    ["DELETE", "/api/admin/products/laptop"],
  ] as const;

  for (const [method, path] of routes) {
    const response = await api(path, { method, body: {} });
    assert.equal(response.status, 401, `${method} ${path}`);
  }
});

test("lista todos los productos para administradores", async () => {
  const response = await api("/api/admin/products", {
    token: "admin-token",
  });
  const body = (await response.json()) as { products: Product[] };

  assert.equal(response.status, 200);
  assert.equal(body.products.length, 3);
});

test("crea un producto validado desde el panel", async () => {
  const response = await api("/api/admin/products", {
    method: "POST",
    token: "admin-token",
    body: {
      name: "Teclado mecánico",
      description: "Teclado de prueba",
      category: "Accesorios",
      price: 150,
      stock: 8,
      active: true,
      imageUrl: "https://example.com/teclado.jpg",
    },
  });

  assert.equal(response.status, 201);
  const body = (await response.json()) as { id: string };
  assert.equal(body.id, "product-1");
  assert.equal(products.length, 4);
  assert.equal(products[3].imageUrl, "https://example.com/teclado.jpg");
});

test("rechaza productos inválidos sin escribir en Firestore", async () => {
  const response = await api("/api/admin/products", {
    method: "POST",
    token: "admin-token",
    body: { name: "", price: -1, stock: 1.5 },
  });

  assert.equal(response.status, 400);
  assert.equal(products.length, 3);
});

test("rechaza precios y stock inválidos de forma aislada", async () => {
  const invalidInputs = [
    { price: -1, stock: 1 },
    { price: 0, stock: 1 },
    { price: 100, stock: -1 },
    { price: 100, stock: 1.5 },
  ];

  for (const values of invalidInputs) {
    const response = await api("/api/admin/products", {
      method: "POST",
      token: "admin-token",
      body: {
        name: "Producto válido",
        description: "Descripción válida",
        category: "Accesorios",
        active: true,
        ...values,
      },
    });

    assert.equal(response.status, 400);
  }

  assert.equal(products.length, 3);
});

test("edita precio, stock, categoría, imagen y estado", async () => {
  const update = await api("/api/admin/products/laptop", {
    method: "PUT",
    token: "admin-token",
    body: {
      name: "Laptop actualizada",
      description: "Nueva descripción",
      category: "Portátiles",
      price: 3000,
      stock: 3,
      active: true,
      imageUrl: "https://example.com/nueva.jpg",
    },
  });
  const status = await api("/api/admin/products/laptop/status", {
    method: "PATCH",
    token: "admin-token",
    body: { active: false },
  });

  assert.equal(update.status, 200);
  assert.equal(status.status, 200);
  assert.equal(products[0].name, "Laptop actualizada");
  assert.equal(products[0].price, 3000);
  assert.equal(products[0].stock, 3);
  assert.equal(products[0].category, "Portátiles");
  assert.equal(products[0].active, false);
});

test("rechaza un estado activo inválido", async () => {
  const response = await api("/api/admin/products/laptop/status", {
    method: "PATCH",
    token: "admin-token",
    body: { active: "false" },
  });

  assert.equal(response.status, 400);
  assert.equal(products[0].active, true);
});

test("desactivar conserva el producto y lo oculta del catálogo", async () => {
  const response = await api("/api/admin/products/laptop/status", {
    method: "PATCH",
    token: "admin-token",
    body: { active: false },
  });
  const adminList = await api("/api/admin/products", {
    token: "admin-token",
  });
  const publicList = await api("/api/products");
  const adminBody = (await adminList.json()) as { products: Product[] };
  const publicBody = (await publicList.json()) as { products: Product[] };

  assert.equal(response.status, 200);
  assert.equal(
    adminBody.products.some((product) => product.id === "laptop"),
    true,
  );
  assert.equal(products[0].active, false);
  assert.equal(products[0].price, 2500);
  assert.equal(products[0].stock, 5);
  assert.equal(
    publicBody.products.some((product) => product.id === "laptop"),
    false,
  );
});

test("elimina productos y responde 404 si ya no existen", async () => {
  const deleted = await api("/api/admin/products/mouse", {
    method: "DELETE",
    token: "admin-token",
  });
  const missing = await api("/api/admin/products/mouse", {
    method: "DELETE",
    token: "admin-token",
  });

  assert.equal(deleted.status, 204);
  assert.equal(missing.status, 404);
  assert.equal(products.some((product) => product.id === "mouse"), false);
});

async function api(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
  } = {},
): Promise<Response> {
  const method = (options.method ?? "GET").toUpperCase();
  const canHaveBody = method !== "GET" && method !== "HEAD";
  const headers: Record<string, string> = {};

  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  if (options.body !== undefined && canHaveBody) {
    headers["Content-Type"] = "application/json";
  }

  return fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body:
      options.body === undefined || !canHaveBody
        ? undefined
        : JSON.stringify(options.body),
  });
}
