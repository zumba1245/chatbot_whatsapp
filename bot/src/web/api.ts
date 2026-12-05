import express, {
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import { config } from "../config.js";
import { normalizeText } from "../products/text.js";
import {
  ProductNotFoundError,
  ProductValidationError,
  createProduct,
  deleteProduct,
  getActiveProducts,
  getAllProducts,
  getProductById,
  setProductActive,
  updateProduct,
  validateProduct,
} from "../products/service.js";
import type { NewProduct, Product } from "../products/types.js";
import { requireAdmin } from "./auth.js";

export interface ProductRepository {
  getActiveProducts: () => Promise<Product[]>;
  getAllProducts: () => Promise<Product[]>;
  getProductById: (id: string) => Promise<Product | null>;
  createProduct: (product: NewProduct) => Promise<string>;
  updateProduct: (id: string, product: NewProduct) => Promise<void>;
  setProductActive: (id: string, active: boolean) => Promise<void>;
  deleteProduct: (id: string) => Promise<void>;
}

export interface ApiRouterOptions {
  requireAdmin?: RequestHandler;
  repository?: ProductRepository;
}

const defaultRepository: ProductRepository = {
  getActiveProducts: () => getActiveProducts(),
  getAllProducts: () => getAllProducts(),
  getProductById: (id) => getProductById(id),
  createProduct: (product) => createProduct(product),
  updateProduct: (id, product) => updateProduct(id, product),
  setProductActive: (id, active) => setProductActive(id, active),
  deleteProduct: (id) => deleteProduct(id),
};

export function createApiRouter(
  options: ApiRouterOptions = {},
): express.Router {
  const router = express.Router();
  const auth = options.requireAdmin ?? requireAdmin;
  const repository = options.repository ?? defaultRepository;

  router.use(express.json({ limit: "100kb" }));

  router.get(
    "/public-config",
    asyncRoute(async (_req, res) => {
      res.json({
        whatsappNumber: config.contact.whatsappNumber || null,
      });
    }),
  );

  router.get(
    "/products",
    asyncRoute(async (req, res) => {
      const search = readQuery(req, "search");
      const category = readQuery(req, "category");
      const searchTerm = normalizeText(search);
      const categoryTerm = normalizeText(category);

      let products = await repository.getActiveProducts();

      if (searchTerm) {
        products = products.filter((product) =>
          normalizeText(product.name).includes(searchTerm),
        );
      }

      if (categoryTerm) {
        products = products.filter(
          (product) => normalizeText(product.category) === categoryTerm,
        );
      }

      res.json({ products });
    }),
  );

  router.get(
    "/products/:id",
    asyncRoute(async (req, res) => {
      const product = await repository.getProductById(
        readId(req.params.id),
      );

      if (!product || !product.active) {
        res.status(404).json({ error: "Producto no encontrado" });
        return;
      }

      res.json({ product });
    }),
  );

  router.get(
    "/admin/products",
    auth,
    asyncRoute(async (_req, res) => {
      res.json({ products: await repository.getAllProducts() });
    }),
  );

  router.post(
    "/admin/products",
    auth,
    asyncRoute(async (req, res) => {
      const input = readProductInput(req.body);
      validateProduct(input);
      const id = await repository.createProduct(input);
      res.status(201).json({ id });
    }),
  );

  router.put(
    "/admin/products/:id",
    auth,
    asyncRoute(async (req, res) => {
      const input = readProductInput(req.body);
      validateProduct(input);
      await repository.updateProduct(readId(req.params.id), input);
      res.json({ ok: true });
    }),
  );

  router.patch(
    "/admin/products/:id/status",
    auth,
    asyncRoute(async (req, res) => {
      const body = (req.body ?? {}) as Record<string, unknown>;

      if (typeof body.active !== "boolean") {
        throw new ProductValidationError(
          "El estado activo debe ser booleano",
        );
      }

      await repository.setProductActive(
        readId(req.params.id),
        body.active,
      );
      res.json({ ok: true });
    }),
  );

  router.delete(
    "/admin/products/:id",
    auth,
    asyncRoute(async (req, res) => {
      await repository.deleteProduct(readId(req.params.id));
      res.status(204).send();
    }),
  );

  return router;
}

export const apiRouter = createApiRouter();

function asyncRoute(
  handler: (req: Request, res: Response) => Promise<void>,
): RequestHandler {
  return (req, res) => {
    handler(req, res).catch((error: unknown) => {
      sendError(res, error);
    });
  };
}

function sendError(res: Response, error: unknown): void {
  if (error instanceof ProductValidationError) {
    res.status(400).json({ error: error.message });
    return;
  }

  if (error instanceof ProductNotFoundError) {
    res.status(404).json({ error: error.message });
    return;
  }

  console.error("Error en la API de productos:", error);
  res.status(500).json({ error: "Error interno del servidor" });
}

function readQuery(req: Request, name: string): string {
  const value = req.query[name];
  return typeof value === "string" ? value.trim() : "";
}

function readId(value: string | string[] | undefined): string {
  const id = (Array.isArray(value) ? value[0] : value)?.trim() ?? "";

  if (!id) {
    throw new ProductValidationError(
      "El identificador del producto es obligatorio",
    );
  }

  return id;
}

function readProductInput(body: unknown): NewProduct {
  const data =
    typeof body === "object" && body !== null
      ? (body as Record<string, unknown>)
      : {};

  return {
    name: typeof data.name === "string" ? data.name : "",
    description:
      typeof data.description === "string" ? data.description : "",
    category: typeof data.category === "string" ? data.category : "",
    price: typeof data.price === "number" ? data.price : Number.NaN,
    stock: typeof data.stock === "number" ? data.stock : Number.NaN,
    active:
      typeof data.active === "boolean"
        ? data.active
        : (undefined as unknown as boolean),
    imageUrl: typeof data.imageUrl === "string" ? data.imageUrl : "",
  };
}
