import { formatPrice, isDemoProduct, stockLabel, stockTone } from "../lib/format";
import type { Product } from "../lib/types";
import DemoBadge from "./DemoBadge";
import ProductImage from "./ProductImage";

interface ProductCardProps {
  product: Product;
  onOpen: (product: Product) => void;
}

export default function ProductCard({ product, onOpen }: ProductCardProps) {
  const demo = isDemoProduct(product);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:border-brand-200 hover:shadow-xl hover:shadow-brand-900/5">
      <div className="relative">
        <ProductImage
          src={product.imageUrl}
          name={product.name}
          className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-slate-700 shadow-sm backdrop-blur">
            {product.category}
          </span>
          {demo && <DemoBadge />}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 text-lg font-black leading-tight tracking-tight text-slate-950">
            {product.name}
          </h3>
          <p className="shrink-0 text-lg font-black text-brand-700">
            {formatPrice(product.price)}
          </p>
        </div>

        <p className="mb-4 line-clamp-3 text-sm leading-6 text-slate-600">
          {product.description || "Producto disponible en InnovVentas."}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3">
          <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${stockTone(product.stock)}`}
          >
            {stockLabel(product.stock)}
          </span>
          <button
            type="button"
            onClick={() => onOpen(product)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-700 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
          >
            Ver detalle
          </button>
        </div>
      </div>
    </article>
  );
}
