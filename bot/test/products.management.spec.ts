import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { Firestore } from "firebase-admin/firestore";

let records = new Map<string, Record<string, unknown>>();
let nextId = 1;

const fakeDb = {
  collection() {
    return {
      get: async () => ({ docs: docs() }),
      where(...args: unknown[]) {
        const [field, , value] = args;
        return {
          get: async () => ({
            docs: docs().filter(
              (doc) => doc.data()[String(field)] === value,
            ),
          }),
        };
      },
      add: async (data: Record<string, unknown>) => {
        const id = `product-${nextId}`;
        nextId += 1;
        records.set(id, data);
        return { id };
      },
      doc(id: string) {
        return {
          get: async () => ({
            id,
            exists: records.has(id),
            data: () => records.get(id),
          }),
          update: async (data: Record<string, unknown>) => {
            records.set(id, { ...records.get(id), ...data });
          },
          delete: async () => {
            records.delete(id);
          },
        };
      },
    };
  },
} as unknown as Firestore;

mock.module("../src/firebase/admin.js", {
  namedExports: {
    getDb: () => fakeDb,
  },
});

const {
  ProductNotFoundError,
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductById,
  setProductActive,
  updateProduct,
  validateProduct,
} = await import("../src/products/service.js");

beforeEach(() => {
  records = new Map();
  nextId = 1;
});

function docs() {
  return [...records.entries()].map(([id, data]) => ({
    id,
    data: () => data,
  }));
}

const baseProduct = {
  name: "Laptop de prueba",
  description: "Descripción",
  category: "Laptops",
  price: 2500,
  stock: 5,
  active: true,
};

test("lista todos los productos y expone la imagen cuando existe", async () => {
  records.set("visible", {
    ...baseProduct,
    imageUrl: "https://example.com/laptop.jpg",
  });
  records.set("inactivo", {
    ...baseProduct,
    name: "Mouse de prueba",
    category: "Accesorios",
    active: false,
  });

  const products = await getAllProducts();
  const laptop = await getProductById("visible");

  assert.deepEqual(
    products.map((product) => product.id),
    ["visible", "inactivo"],
  );
  assert.equal(laptop?.imageUrl, "https://example.com/laptop.jpg");
  assert.equal(await getProductById("no-existe"), null);
});

test("crea y actualiza productos incluyendo imagen", async () => {
  const id = await createProduct({
    ...baseProduct,
    imageUrl: "  https://example.com/imagen.jpg  ",
  });

  assert.equal(id, "product-1");
  assert.equal(
    records.get(id)?.imageUrl,
    "https://example.com/imagen.jpg",
  );

  await updateProduct(id, {
    ...baseProduct,
    name: "  Laptop actualizada  ",
    price: 3100,
    stock: 2,
    category: "Portátiles",
    active: false,
    imageUrl: "",
  });

  const updated = await getProductById(id);
  assert.equal(updated?.name, "Laptop actualizada");
  assert.equal(updated?.price, 3100);
  assert.equal(updated?.stock, 2);
  assert.equal(updated?.category, "Portátiles");
  assert.equal(updated?.active, false);
  assert.equal(updated?.imageUrl, undefined);
});

test("activa, desactiva y elimina productos existentes", async () => {
  records.set("producto", { ...baseProduct });

  await setProductActive("producto", false);
  const disabled = await getProductById("producto");
  assert.equal(disabled?.active, false);

  await deleteProduct("producto");
  assert.equal(await getProductById("producto"), null);
});

test("responde con errores claros si el producto no existe", async () => {
  await assert.rejects(
    () => updateProduct("no-existe", baseProduct),
    ProductNotFoundError,
  );
  await assert.rejects(
    () => setProductActive("no-existe", true),
    ProductNotFoundError,
  );
  await assert.rejects(
    () => deleteProduct("no-existe"),
    ProductNotFoundError,
  );
});

test("rechaza precios no positivos y stock inválido", () => {
  for (const price of [-1, 0, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(
      () => validateProduct({ ...baseProduct, price }),
      /precio/i,
      `precio ${price}`,
    );
  }

  for (const stock of [-1, 1.5, Number.NaN]) {
    assert.throws(
      () => validateProduct({ ...baseProduct, stock }),
      /stock/i,
      `stock ${stock}`,
    );
  }

  assert.doesNotThrow(() =>
    validateProduct({ ...baseProduct, price: 0.01, stock: 0 }),
  );
});

test("valida URLs de imagen y evita esquemas inseguros", () => {
  for (const imageUrl of [
    "javascript:alert(1)",
    "no-es-una-url",
    "https://?",
    "ftp://example.com/producto.jpg",
  ]) {
    assert.throws(
      () => validateProduct({ ...baseProduct, imageUrl }),
      /http o https/,
      imageUrl,
    );
  }

  for (const imageUrl of [
    "https://example.com/producto.webp",
    " http://example.com/producto.jpg ",
    "",
  ]) {
    assert.doesNotThrow(() =>
      validateProduct({ ...baseProduct, imageUrl }),
    );
  }
});
