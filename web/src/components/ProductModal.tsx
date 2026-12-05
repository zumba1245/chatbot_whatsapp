import { useEffect } from "react";
import {
  formatPrice,
  isDemoProduct,
  stockLabel,
  stockTone,
  whatsappUrl,
} from "../lib/format";
import type { Product } from "../lib/types";
import DemoBadge from "./DemoBadge";
import ProductImage from "./ProductImage";

interface ProductModalProps {
  product: Product;
  whatsappNumber: string | null;
  onClose: () => void;
}

export default function ProductModal({
  product,
  whatsappNumber,
  onClose,
}: ProductModalProps) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const demo = isDemoProduct(product);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-detail-title"
        className="animate-fade-up max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="grid md:grid-cols-2">
          <div className="relative bg-slate-100">
            <ProductImage
              src={product.imageUrl}
              name={product.name}
              className="aspect-[4/3] h-full w-full object-cover md:aspect-auto md:min-h-[420px]"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar detalle"
              className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-slate-700 shadow-lg backdrop-blur transition hover:bg-white"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          <div className="flex flex-col p-6 sm:p-8">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-brand-700 ring-1 ring-inset ring-brand-100">
                {product.category}
              </span>
              {demo && <DemoBadge />}
            </div>

            <h2
              id="product-detail-title"
              className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl"
            >
              {product.name}
            </h2>

            <p className="mt-3 text-3xl font-black text-brand-700">
              {formatPrice(product.price)}
            </p>

            <p className="mt-5 whitespace-pre-line text-sm leading-7 text-slate-600">
              {product.description || "Producto disponible en InnovVentas."}
            </p>

            <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-slate-600">
                  Disponibilidad
                </span>
                <span
                  className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${stockTone(product.stock)}`}
                >
                  {stockLabel(product.stock)}
                </span>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-500">
                Consulta siempre la disponibilidad final con un asesor antes de
                concretar una compra.
              </p>
            </div>

            {demo && (
              <p className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-xs font-medium leading-5 text-amber-800 ring-1 ring-inset ring-amber-200">
                Este producto está identificado como demostración. No debe
                interpretarse como inventario real hasta que sea reemplazado
                desde el panel administrativo.
              </p>
            )}

            <div className="mt-auto pt-6">
              {whatsappNumber ? (
                <a
                  href={whatsappUrl(whatsappNumber, product)}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-primary w-full"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="currentColor"
                    aria-hidden="true"
                  >
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.86 9.86 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.02A9.84 9.84 0 0 0 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.18-1.14l-.3-.18-3.11.82.83-3.04-.2-.31a8.18 8.18 0 0 1-1.26-4.39c0-4.54 3.7-8.24 8.24-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.7-.8-.23-.09-.4-.13-.57.12-.17.25-.65.8-.8.97-.15.17-.3.19-.55.06-.25-.12-1.05-.39-2-1.23-.74-.66-1.24-1.48-1.38-1.73-.15-.25-.02-.39.11-.51.11-.11.25-.3.37-.44.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.57-1.36-.78-1.86-.2-.49-.41-.42-.57-.43h-.48c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.12.17 1.77 2.7 4.29 3.78.6.26 1.06.41 1.42.52.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.11-.23-.17-.48-.29Z" />
                  </svg>
                  Consultar por WhatsApp
                </a>
              ) : (
                <p className="rounded-xl bg-slate-100 px-4 py-3 text-center text-xs font-medium text-slate-500">
                  El contacto por WhatsApp estará disponible cuando se configure
                  el número público de la tienda.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
