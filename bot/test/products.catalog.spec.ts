import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CATALOG_EMPTY_REPLY,
  CATALOG_UNAVAILABLE_REPLY,
  formatCatalogForAi,
  hasCatalogIntent,
  hasProductReference,
} from "../src/products/catalog.js";
import type { Product } from "../src/products/types.js";

const products: Product[] = [
  {
    id: "laptop",
    name: "Laptop de demostración",
    description: "Laptop de prueba",
    category: "Laptops",
    price: 2500,
    stock: 5,
    active: true,
  },
  {
    id: "mouse",
    name: "Mouse inalámbrico",
    description: "",
    category: "Accesorios",
    price: 45,
    stock: 0,
    active: true,
  },
];

test("detecta consultas relacionadas con el catálogo", () => {
  assert.equal(hasCatalogIntent("¿Cuánto cuesta la laptop?"), true);
  assert.equal(hasCatalogIntent("¿Tienen mouse inalámbrico?"), true);
  assert.equal(hasCatalogIntent("¿Qué categorías manejan?"), true);
  assert.equal(hasCatalogIntent("Quiero comprar un teclado"), true);
  assert.equal(hasCatalogIntent("¿Hay stock del producto?"), true);
});

test("no consulta el catálogo para mensajes no relacionados", () => {
  assert.equal(hasCatalogIntent("Hola, buenos días"), false);
  assert.equal(hasCatalogIntent("Mi mouse no funciona"), false);
  assert.equal(hasCatalogIntent("¿Pueden ayudarme con soporte?"), false);
});

test("detecta referencias explícitas a productos", () => {
  assert.equal(
    hasProductReference("¿Tienen laptop y cuál es el horario?"),
    true,
  );
  assert.equal(hasProductReference("¿Cuánto cuesta el envío?"), false);
  assert.equal(hasProductReference("¿Cuál es el horario?"), false);
});

test("formatea precio, stock y disponibilidad reales para Gemini", () => {
  const context = formatCatalogForAi(products);

  assert.match(context, /Laptop de demostración/);
  assert.match(context, /Categoría: Laptops/);
  assert.match(context, /Precio: 2500/);
  assert.match(context, /Stock: 5 unidades/);
  assert.match(context, /Mouse inalámbrico/);
  assert.match(context, /Stock: 0 unidades \(agotado\)/);
  assert.match(context, /Descripción: Sin descripción/);
});

test("los mensajes de catálogo vacío o error recomiendan atención humana", () => {
  assert.match(CATALOG_EMPTY_REPLY, /No puedo confirmar/);
  assert.match(CATALOG_EMPTY_REPLY, /asesor humano/);
  assert.match(CATALOG_UNAVAILABLE_REPLY, /No puedo confirmar/);
  assert.match(CATALOG_UNAVAILABLE_REPLY, /asesor humano/);
});
