import { useEffect, useMemo, useState } from "react";
import { fetchProducts, fetchPublicConfig } from "../lib/api";
import { isDemoProduct } from "../lib/format";
import type { Product, PublicConfig } from "../lib/types";
import ProductCard from "./ProductCard";
import ProductModal from "./ProductModal";

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export default function CatalogApp() {
  const [products, setProducts] = useState<Product[]>([]);
  const [publicConfig, setPublicConfig] = useState<PublicConfig>({
    whatsappNumber: null,
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    setLoading(true);
    setError("");

    Promise.all([
      fetchProducts(),
      fetchPublicConfig().catch(() => ({ whatsappNumber: null })),
    ])
      .then(([items, config]) => {
        if (!active) return;
        setProducts(items);
        setPublicConfig(config);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "No se pudo cargar el catálogo",
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  const categories = useMemo(
    () =>
      [...new Set(products.map((product) => product.category))]
        .filter(Boolean)
        .sort((a, b) => a.localeCompare(b, "es")),
    [products],
  );

  const filtered = useMemo(() => {
    const term = normalize(search);

    return products.filter((product) => {
      const matchesSearch =
        !term || normalize(product.name).includes(term);
      const matchesCategory =
        !category || product.category === category;
      return matchesSearch && matchesCategory;
    });
  }, [category, products, search]);

  const hasDemoProducts = useMemo(
    () => products.some((product) => isDemoProduct(product)),
    [products],
  );

  return (
    <section id="catalogo" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {hasDemoProducts && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <svg
            viewBox="0 0 24 24"
            className="mt-0.5 h-5 w-5 shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 9v4m0 4h.01M10.3 3.8 2.5 17.2A1.4 1.4 0 0 0 3.7 19h16.6a1.4 1.4 0 0 0 1.2-1.8L13.7 3.8a2 2 0 0 0-3.4 0Z" />
          </svg>
          <p>
            <strong className="font-bold">Inventario en configuración:</strong>{" "}
            los productos marcados como <strong>Demostración</strong> son datos
            de prueba y no representan inventario real.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <label htmlFor="product-search" className="sr-only">
            Buscar producto
          </label>
          <svg
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            id="product-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre de producto..."
            className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-3 pl-12 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100"
          />
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="category-filter"
            className="hidden text-sm font-semibold text-slate-600 sm:block"
          >
            Categoría
          </label>
          <select
            id="category-filter"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="w-full min-w-48 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 outline-none transition focus:border-brand-400 focus:bg-white focus:ring-4 focus:ring-brand-100 lg:w-auto"
          >
            <option value="">Todas las categorías</option>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mb-5 mt-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">
            Catálogo
          </p>
          <h2 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
            Productos disponibles
          </h2>
        </div>
        {!loading && !error && (
          <p className="text-sm font-semibold text-slate-500">
            {filtered.length} de {products.length} productos
          </p>
        )}
      </div>

      {loading && <ProductSkeleton />}

      {!loading && error && (
        <div className="rounded-3xl border border-red-200 bg-red-50 p-8 text-center">
          <p className="text-base font-bold text-red-800">
            No se pudo cargar el catálogo
          </p>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((value) => value + 1)}
            className="btn-secondary mt-5"
          >
            Reintentar
          </button>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-slate-400">
            <svg
              viewBox="0 0 24 24"
              className="h-7 w-7"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="m21 21-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
            </svg>
          </div>
          <p className="text-base font-bold text-slate-900">
            {products.length === 0
              ? "Aún no hay productos publicados"
              : "No encontramos coincidencias"}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            {products.length === 0
              ? "Los productos aparecerán aquí cuando sean registrados y activados desde el panel administrativo."
              : "Prueba con otro nombre o selecciona una categoría diferente."}
          </p>
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCategory("");
              }}
              className="btn-secondary mt-5"
            >
              Limpiar filtros
            </button>
          )}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((product, index) => (
            <div
              key={product.id}
              className="animate-fade-up"
              style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
            >
              <ProductCard product={product} onOpen={setSelected} />
            </div>
          ))}
        </div>
      )}

      {selected && (
        <ProductModal
          product={selected}
          whatsappNumber={publicConfig.whatsappNumber}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}

function ProductSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white"
        >
          <div className="aspect-[4/3] animate-pulse bg-slate-200" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
            <div className="flex justify-between gap-3 pt-2">
              <div className="h-7 w-28 animate-pulse rounded-full bg-slate-100" />
              <div className="h-9 w-24 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
