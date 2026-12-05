import { normalizeText } from "./text.js";
import type { Product } from "./types.js";

const PRODUCT_TERMS =
  "laptops?|computadoras?|computadores?|pc|mouse|raton(?:es)?|teclados?|accesorios?|audifonos?|auriculares?|celulares?|telefonos?|monitores?|pantallas?|impresoras?|tablets?|cargadores?|cables?|camaras?|parlantes?|bocinas?|discos?|memorias?|procesadores?|tarjetas?|consolas?|videojuegos?|routers?|modems?|fuentes?|gabinetes?";

const COMMERCIAL_ACTIONS =
  "tienen|tienes|venden|vende|manejan|maneja|ofrecen|ofrece|comprar|compro|busco|buscar|necesito|quiero|precio|precios|cuanto|cuesta|cuestan|vale|valen|sale|salen|costo|costos|disponible|disponibles|disponibilidad|stock|modelo|marca|catalogo|producto|productos";

const PRODUCT_TERM_PATTERN = new RegExp(`\\b(?:${PRODUCT_TERMS})\\b`);

const INTENT_PATTERNS = [
  /\b(catalogo|productos?|articulos?|precios?|costos?|stock|inventario|existencias|disponibilidad|categorias?)\b/,
  /\b(cuanto (cuesta|cuestan|vale|valen|sale|salen)|a que precio|en cuanto (esta|estan|sale|salen|queda|quedan)|cual es el precio)\b/,
  /\b(comprar|adquirir|encargar|reservar)\b/,
  new RegExp(
    `\\b(?:${PRODUCT_TERMS})\\b.{0,50}\\b(?:${COMMERCIAL_ACTIONS})\\b`,
  ),
  new RegExp(
    `\\b(?:${COMMERCIAL_ACTIONS})\\b.{0,50}\\b(?:${PRODUCT_TERMS})\\b`,
  ),
];

export const CATALOG_EMPTY_REPLY =
  "No puedo confirmar información del catálogo porque no hay productos activos registrados en este momento. Para no darte datos incorrectos, te recomiendo contactar con un asesor humano.";

export const CATALOG_UNAVAILABLE_REPLY =
  "No puedo confirmar la información del catálogo en este momento porque no fue posible consultarla. Para no darte datos incorrectos, te recomiendo contactar con un asesor humano.";

export function hasCatalogIntent(text: string): boolean {
  const normalized = normalizeText(text);
  return INTENT_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function hasProductReference(text: string): boolean {
  return PRODUCT_TERM_PATTERN.test(normalizeText(text));
}

export function formatCatalogForAi(products: Product[]): string {
  return products
    .map((product, index) => {
      const availability =
        product.stock > 0
          ? `${product.stock} unidades`
          : "0 unidades (agotado)";

      return [
        `${index + 1}. ${product.name}`,
        `Categoría: ${product.category}`,
        `Descripción: ${product.description || "Sin descripción"}`,
        `Precio: ${product.price}`,
        `Stock: ${availability}`,
      ].join("\n");
    })
    .join("\n\n");
}
