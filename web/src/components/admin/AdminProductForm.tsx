import { useEffect, useState, type SubmitEvent } from "react";
import { isValidImageUrl } from "../../lib/format";
import type { Product, ProductInput } from "../../lib/types";
import ProductImage from "../ProductImage";

interface AdminProductFormProps {
  product: Product | null;
  saving: boolean;
  error: string;
  onCancel: () => void;
  onSubmit: (input: ProductInput) => Promise<void>;
}

export default function AdminProductForm({
  product,
  saving,
  error,
  onCancel,
  onSubmit,
}: AdminProductFormProps) {
  const [name, setName] = useState(product?.name ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [price, setPrice] = useState(
    product ? String(product.price) : "",
  );
  const [stock, setStock] = useState(
    product ? String(product.stock) : "",
  );
  const [imageUrl, setImageUrl] = useState(product?.imageUrl ?? "");
  const [active, setActive] = useState(product?.active ?? true);
  const [localError, setLocalError] = useState("");

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onCancel();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onCancel, saving]);

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError("");

    if (!name.trim()) {
      setLocalError("El nombre es obligatorio.");
      return;
    }

    if (!category.trim()) {
      setLocalError("La categoría es obligatoria.");
      return;
    }

    const numericPrice = Number(price);
    const numericStock = Number(stock);

    if (
      price.trim() === "" ||
      !Number.isFinite(numericPrice) ||
      numericPrice <= 0
    ) {
      setLocalError("El precio debe ser un número mayor a cero.");
      return;
    }

    if (
      stock.trim() === "" ||
      !Number.isInteger(numericStock) ||
      numericStock < 0
    ) {
      setLocalError("El stock debe ser un entero mayor o igual a cero.");
      return;
    }

    if (imageUrl.trim() && !isValidImageUrl(imageUrl.trim())) {
      setLocalError("La imagen debe ser una URL http o https válida.");
      return;
    }

    await onSubmit({
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      price: numericPrice,
      stock: numericStock,
      active,
      imageUrl: imageUrl.trim(),
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={() => {
        if (!saving) onCancel();
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-form-title"
        className="animate-fade-up max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(event) => event.stopPropagation()}
      >
        <form onSubmit={handleSubmit}>
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
            <div>
              <h2
                id="product-form-title"
                className="text-xl font-black text-slate-950"
              >
                {product ? "Editar producto" : "Registrar producto"}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Los cambios se publican en el catálogo según el estado activo.
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              aria-label="Cerrar formulario"
              className="grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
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

          <div className="grid gap-6 px-6 py-6 md:grid-cols-[1fr_220px]">
            <div className="space-y-4">
              <div>
                <label htmlFor="product-name" className="field-label">
                  Nombre *
                </label>
                <input
                  id="product-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="field-input"
                  placeholder="Ej. Laptop Lenovo IdeaPad"
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="product-category" className="field-label">
                    Categoría *
                  </label>
                  <input
                    id="product-category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    className="field-input"
                    placeholder="Ej. Laptops"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="product-price" className="field-label">
                    Precio en soles *
                  </label>
                  <input
                    id="product-price"
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={price}
                    onChange={(event) => setPrice(event.target.value)}
                    className="field-input"
                    placeholder="0.00"
                    required
                  />
                </div>
              </div>

              <div>
                <label htmlFor="product-stock" className="field-label">
                  Stock *
                </label>
                <input
                  id="product-stock"
                  type="number"
                  min="0"
                  step="1"
                  value={stock}
                  onChange={(event) => setStock(event.target.value)}
                  className="field-input"
                  placeholder="0"
                  required
                />
              </div>

              <div>
                <label htmlFor="product-description" className="field-label">
                  Descripción
                </label>
                <textarea
                  id="product-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  rows={4}
                  className="field-input resize-y"
                  placeholder="Características, especificaciones y detalles del producto."
                />
              </div>

              <div>
                <label htmlFor="product-image" className="field-label">
                  Imagen mediante URL
                </label>
                <input
                  id="product-image"
                  type="url"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  className="field-input"
                  placeholder="https://ejemplo.com/producto.jpg"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Usa una URL pública http o https. Si se deja vacío se mostrará
                  una imagen de respaldo.
                </p>
              </div>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                <span>
                  <span className="block text-sm font-bold text-slate-800">
                    Producto activo
                  </span>
                  <span className="block text-xs text-slate-500">
                    Visible en el catálogo público.
                  </span>
                </span>
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(event) => setActive(event.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-brand-600 focus:ring-brand-200"
                />
              </label>
            </div>

            <div>
              <p className="field-label">Vista previa</p>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50">
                <ProductImage
                  src={imageUrl.trim() || undefined}
                  name={name || "Producto"}
                  className="aspect-square w-full object-cover"
                />
              </div>
              <p className="mt-3 line-clamp-2 text-sm font-bold text-slate-800">
                {name || "Nombre del producto"}
              </p>
              <p className="mt-1 text-sm font-black text-brand-700">
                {Number(price) > 0
                  ? `S/ ${Number(price).toFixed(2)}`
                  : "S/ 0.00"}
              </p>
            </div>
          </div>

          {(localError || error) && (
            <div className="px-6">
              <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700 ring-1 ring-inset ring-red-200">
                {localError || error}
              </p>
            </div>
          )}

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="btn-secondary"
            >
              Cancelar
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving
                ? "Guardando..."
                : product
                  ? "Guardar cambios"
                  : "Registrar producto"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
