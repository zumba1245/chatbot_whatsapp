import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { getDb } from "../firebase/admin.js";
import { normalizeText } from "./text.js";
import type { NewProduct, Product } from "./types.js";

const COLLECTION = "products";

export class ProductValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ProductValidationError";
  }
}

export class ProductNotFoundError extends Error {
  constructor() {
    super("El producto no existe");
    this.name = "ProductNotFoundError";
  }
}

export async function getActiveProducts(
  db: Firestore = getDb(),
): Promise<Product[]> {
  const snapshot = await db
    .collection(COLLECTION)
    .where("active", "==", true)
    .get();

  return parseProducts(snapshot.docs);
}

export async function getAllProducts(
  db: Firestore = getDb(),
): Promise<Product[]> {
  const snapshot = await db.collection(COLLECTION).get();
  return parseProducts(snapshot.docs);
}

export async function getProductById(
  id: string,
  db: Firestore = getDb(),
): Promise<Product | null> {
  if (!id.trim()) {
    return null;
  }

  const doc = await db.collection(COLLECTION).doc(id).get();

  if (!doc.exists) {
    return null;
  }

  return parseProduct(doc.id, doc.data() ?? {});
}

export async function findActiveProductsByName(
  name: string,
  db: Firestore = getDb(),
): Promise<Product[]> {
  const term = normalizeText(name);

  if (!term) {
    return [];
  }

  const products = await getActiveProducts(db);
  return products.filter((product) =>
    normalizeText(product.name).includes(term),
  );
}

export async function findActiveProductsByCategory(
  category: string,
  db: Firestore = getDb(),
): Promise<Product[]> {
  const term = normalizeText(category);

  if (!term) {
    return [];
  }

  const products = await getActiveProducts(db);
  return products.filter(
    (product) => normalizeText(product.category) === term,
  );
}

export async function createProduct(
  product: NewProduct,
  db: Firestore = getDb(),
): Promise<string> {
  validateProduct(product);

  const now = new Date();
  const doc = await db.collection(COLLECTION).add({
    ...productData(product),
    createdAt: now,
    updatedAt: now,
  });

  return doc.id;
}

export async function updateProduct(
  id: string,
  product: NewProduct,
  db: Firestore = getDb(),
): Promise<void> {
  validateProduct(product);

  const ref = db.collection(COLLECTION).doc(id);
  const existing = await ref.get();

  if (!existing.exists) {
    throw new ProductNotFoundError();
  }

  await ref.update({
    ...productData(product),
    updatedAt: new Date(),
  });
}

export async function setProductActive(
  id: string,
  active: boolean,
  db: Firestore = getDb(),
): Promise<void> {
  if (typeof active !== "boolean") {
    throw new ProductValidationError("El estado activo debe ser booleano");
  }

  const ref = db.collection(COLLECTION).doc(id);
  const existing = await ref.get();

  if (!existing.exists) {
    throw new ProductNotFoundError();
  }

  await ref.update({
    active,
    updatedAt: new Date(),
  });
}

export async function deleteProduct(
  id: string,
  db: Firestore = getDb(),
): Promise<void> {
  const ref = db.collection(COLLECTION).doc(id);
  const existing = await ref.get();

  if (!existing.exists) {
    throw new ProductNotFoundError();
  }

  await ref.delete();
}

export function validateProduct(product: NewProduct): void {
  if (typeof product.name !== "string" || !product.name.trim()) {
    throw new ProductValidationError("El nombre del producto es obligatorio");
  }

  if (typeof product.description !== "string") {
    throw new ProductValidationError(
      "La descripción del producto debe ser texto",
    );
  }

  if (typeof product.category !== "string" || !product.category.trim()) {
    throw new ProductValidationError("La categoría es obligatoria");
  }

  if (!Number.isFinite(product.price) || product.price <= 0) {
    throw new ProductValidationError(
      "El precio debe ser un número mayor a cero",
    );
  }

  if (!Number.isInteger(product.stock) || product.stock < 0) {
    throw new ProductValidationError(
      "El stock debe ser un entero mayor o igual a cero",
    );
  }

  if (typeof product.active !== "boolean") {
    throw new ProductValidationError(
      "El estado activo debe ser booleano",
    );
  }

  if (product.imageUrl !== undefined) {
    if (typeof product.imageUrl !== "string") {
      throw new ProductValidationError("La imagen debe ser una URL válida");
    }

    const imageUrl = product.imageUrl.trim();

    if (imageUrl && !isValidImageUrl(imageUrl)) {
      throw new ProductValidationError(
        "La imagen debe ser una URL http o https válida",
      );
    }
  }
}

function isValidImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      (url.protocol === "http:" || url.protocol === "https:") &&
      Boolean(url.hostname)
    );
  } catch {
    return false;
  }
}

function productData(product: NewProduct): {
  name: string;
  description: string;
  category: string;
  price: number;
  stock: number;
  active: boolean;
  imageUrl: string;
} {
  return {
    name: product.name.trim(),
    description: product.description.trim(),
    category: product.category.trim(),
    price: product.price,
    stock: product.stock,
    active: product.active,
    imageUrl: product.imageUrl?.trim() ?? "",
  };
}

function parseProducts(
  docs: Array<{ id: string; data: () => DocumentData }>,
): Product[] {
  return docs
    .map((doc) => parseProduct(doc.id, doc.data()))
    .filter((product): product is Product => product !== null)
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

function parseProduct(id: string, data: DocumentData): Product | null {
  if (
    typeof data.name !== "string" ||
    typeof data.category !== "string" ||
    typeof data.price !== "number" ||
    typeof data.stock !== "number" ||
    typeof data.active !== "boolean"
  ) {
    return null;
  }

  const imageUrl =
    typeof data.imageUrl === "string" ? data.imageUrl.trim() : "";

  const product: Product = {
    id,
    name: data.name.trim(),
    description:
      typeof data.description === "string" ? data.description.trim() : "",
    category: data.category.trim(),
    price: data.price,
    stock: data.stock,
    active: data.active,
    ...(imageUrl ? { imageUrl } : {}),
  };

  try {
    validateProduct(product);
  } catch {
    return null;
  }

  return product;
}
