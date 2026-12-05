import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { Firestore } from "firebase-admin/firestore";

interface FakeDoc {
  id: string;
  data: () => Record<string, unknown>;
}

let docs: FakeDoc[] = [];
let failure: Error | null = null;
let collectionName = "";
let whereArgs: unknown[] = [];
let addedData: Record<string, unknown> | null = null;

const fakeDb = {
  collection(name: string) {
    collectionName = name;

    return {
      where(...args: unknown[]) {
        whereArgs = args;

        return {
          get: async () => {
            if (failure) throw failure;
            return { docs };
          },
        };
      },
      add: async (data: Record<string, unknown>) => {
        addedData = data;
        return { id: "new-product" };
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
  createProduct,
  findActiveProductsByCategory,
  findActiveProductsByName,
  getActiveProducts,
  validateProduct,
} = await import("../src/products/service.js");

beforeEach(() => {
  docs = [];
  failure = null;
  collectionName = "";
  whereArgs = [];
  addedData = null;
});

function productDoc(
  id: string,
  data: Record<string, unknown>,
): FakeDoc {
  return { id, data: () => data };
}

test("obtiene productos activos y normaliza sus campos", async () => {
  docs = [
    productDoc("mouse", {
      name: "Mouse inalámbrico",
      description: " Mouse de prueba ",
      category: "Accesorios",
      price: 45,
      stock: 0,
      active: true,
    }),
    productDoc("laptop", {
      name: "Laptop de demostración",
      description: "Laptop de prueba",
      category: "Laptops",
      price: 2500,
      stock: 5,
      active: true,
    }),
    productDoc("invalido", {
      name: "Producto inválido",
      description: "Precio incorrecto",
      category: "Pruebas",
      price: "2500",
      stock: 1,
      active: true,
    }),
  ];

  const products = await getActiveProducts();

  assert.equal(collectionName, "products");
  assert.deepEqual(whereArgs, ["active", "==", true]);
  assert.deepEqual(
    products.map((product) => product.id),
    ["laptop", "mouse"],
  );
  assert.deepEqual(products[1], {
    id: "mouse",
    name: "Mouse inalámbrico",
    description: "Mouse de prueba",
    category: "Accesorios",
    price: 45,
    stock: 0,
    active: true,
  });
});

test("consulta productos activos por nombre y categoría", async () => {
  docs = [
    productDoc("mouse", {
      name: "Mouse inalámbrico",
      description: "",
      category: "Accesorios",
      price: 45,
      stock: 20,
      active: true,
    }),
    productDoc("keyboard", {
      name: "Teclado mecánico",
      description: "",
      category: "Accesorios",
      price: 150,
      stock: 8,
      active: true,
    }),
    productDoc("laptop", {
      name: "Laptop de demostración",
      description: "",
      category: "Laptops",
      price: 2500,
      stock: 5,
      active: true,
    }),
  ];

  const byName = await findActiveProductsByName("MÓUSE");
  const byCategory = await findActiveProductsByCategory("accesorios");
  const missing = await findActiveProductsByName("impresora 3D");
  const emptyCategory = await findActiveProductsByCategory("  ");

  assert.deepEqual(byName.map((product) => product.id), ["mouse"]);
  assert.deepEqual(
    byCategory.map((product) => product.id),
    ["mouse", "keyboard"],
  );
  assert.deepEqual(missing, []);
  assert.deepEqual(emptyCategory, []);
});

test("valida precio y stock antes de crear un producto", () => {
  const base = {
    name: "Producto",
    description: "Descripción",
    category: "Pruebas",
    price: 10,
    stock: 1,
    active: true,
  };

  assert.throws(
    () => validateProduct({ ...base, price: -1 }),
    /precio/,
  );
  assert.throws(
    () => validateProduct({ ...base, price: Number.NaN }),
    /precio/,
  );
  assert.throws(
    () => validateProduct({ ...base, stock: 1.5 }),
    /stock/,
  );
  assert.throws(
    () => validateProduct({ ...base, stock: -1 }),
    /stock/,
  );
});

test("crea un producto con campos normalizados", async () => {
  const id = await createProduct({
    name: "  Mouse de prueba  ",
    description: "  Descripción de prueba  ",
    category: "  Accesorios  ",
    price: 45,
    stock: 3,
    active: true,
  });

  assert.equal(id, "new-product");
  assert.equal(addedData?.name, "Mouse de prueba");
  assert.equal(addedData?.description, "Descripción de prueba");
  assert.equal(addedData?.category, "Accesorios");
  assert.equal(addedData?.price, 45);
  assert.equal(addedData?.stock, 3);
  assert.ok(addedData?.createdAt instanceof Date);
  assert.ok(addedData?.updatedAt instanceof Date);
});

test("propaga el error cuando Firestore no está disponible", async () => {
  failure = new Error("Firestore no disponible");

  await assert.rejects(
    () => getActiveProducts(),
    /Firestore no disponible/,
  );
  await assert.rejects(
    () => findActiveProductsByName("mouse"),
    /Firestore no disponible/,
  );
});
