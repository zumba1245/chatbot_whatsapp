import type { Product } from "./types";

const currency = new Intl.NumberFormat("es-PE", {
  style: "currency",
  currency: "PEN",
  minimumFractionDigits: 2,
});

export function formatPrice(value: number): string {
  return currency.format(value);
}

export function stockLabel(stock: number): string {
  if (stock <= 0) return "Agotado";
  if (stock <= 3) return `Últimas ${stock} unidades`;
  return `${stock} unidades disponibles`;
}

export function isValidImageUrl(value: string): boolean {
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

export function stockTone(stock: number): string {
  if (stock <= 0) {
    return "bg-red-50 text-red-700 ring-red-200";
  }
  if (stock <= 3) {
    return "bg-amber-50 text-amber-700 ring-amber-200";
  }
  return "bg-emerald-50 text-emerald-700 ring-emerald-200";
}

export function isDemoProduct(product: Pick<Product, "id" | "name" | "description">): boolean {
  const text = `${product.name} ${product.description}`.toLowerCase();
  return (
    product.id.startsWith("demo-") ||
    text.includes("demostración") ||
    text.includes("demostracion") ||
    text.includes("de prueba")
  );
}

export function whatsappUrl(
  number: string,
  product: Pick<Product, "name" | "price">,
): string {
  const message = `Hola InnovVentas, me interesa el producto "${product.name}" (${formatPrice(product.price)}). ¿Podrían darme más información?`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
