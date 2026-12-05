import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import {
  ApiError,
  createAdminProduct,
  deleteAdminProduct,
  fetchAdminProducts,
  setAdminProductActive,
  updateAdminProduct,
} from "../../lib/api";
import { getFirebaseAuth, isFirebaseConfigured } from "../../lib/firebase";
import {
  formatPrice,
  isDemoProduct,
  stockLabel,
  stockTone,
} from "../../lib/format";
import type { Product, ProductInput } from "../../lib/types";
import ProductImage from "../ProductImage";
import AdminLogin from "./AdminLogin";
import AdminProductForm from "./AdminProductForm";

export default function AdminApp() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setCheckingAuth(false);
      return;
    }

    let unsubscribe: (() => void) | null = null;

    try {
      unsubscribe = onAuthStateChanged(getFirebaseAuth(), (nextUser) => {
        setUser(nextUser);
        setCheckingAuth(false);

        if (!nextUser) {
          setProducts([]);
        }
      });
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Error de Firebase");
      setCheckingAuth(false);
    }

    return () => unsubscribe?.();
  }, []);

  const loadProducts = useCallback(async () => {
    if (!user) return;

    setLoading(true);
    setLoadError("");

    try {
      const token = await user.getIdToken();
      setProducts(await fetchAdminProducts(token));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthError("La sesión expiró. Vuelve a iniciar sesión.");
        await signOut(getFirebaseAuth());
        return;
      }

      setLoadError(
        error instanceof Error
          ? error.message
          : "No se pudieron cargar los productos",
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setProducts([]);
      return;
    }

    void loadProducts();
  }, [loadProducts, user]);

  const stats = useMemo(
    () => ({
      total: products.length,
      active: products.filter((product) => product.active).length,
      outOfStock: products.filter((product) => product.stock <= 0).length,
      demo: products.filter((product) => isDemoProduct(product)).length,
    }),
    [products],
  );

  async function withAdminToken<T>(
    action: (token: string) => Promise<T>,
  ): Promise<T> {
    if (!user) {
      throw new Error("La sesión no está disponible.");
    }

    const token = await user.getIdToken();

    try {
      return await action(token);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthError("La sesión expiró. Vuelve a iniciar sesión.");
        await signOut(getFirebaseAuth()).catch(() => undefined);
      }

      throw error;
    }
  }

  async function handleLogin(email: string, password: string) {
    setAuthLoading(true);
    setAuthError("");

    try {
      await signInWithEmailAndPassword(
        getFirebaseAuth(),
        email.trim(),
        password,
      );
    } catch (error) {
      setAuthError(loginErrorMessage(error));
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLogout() {
    await signOut(getFirebaseAuth());
    setProducts([]);
    setNotice("");
    setLoadError("");
  }

  function openNewProduct() {
    setEditing(null);
    setFormError("");
    setFormOpen(true);
  }

  function openEditProduct(product: Product) {
    setEditing(product);
    setFormError("");
    setFormOpen(true);
  }

  async function handleSave(input: ProductInput) {
    if (!user || saving) return;

    setSaving(true);
    setFormError("");
    setLoadError("");
    setNotice("");

    try {
      if (editing) {
        await withAdminToken((token) =>
          updateAdminProduct(token, editing.id, input),
        );
        setNotice("Producto actualizado correctamente.");
      } else {
        await withAdminToken((token) =>
          createAdminProduct(token, input),
        );
        setNotice("Producto registrado correctamente.");
      }

      setFormOpen(false);
      setEditing(null);
      await loadProducts();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "No se pudo guardar el producto",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(product: Product) {
    if (!user) return;

    setBusyId(product.id);
    setLoadError("");
    setNotice("");

    try {
      await withAdminToken((token) =>
        setAdminProductActive(token, product.id, !product.active),
      );
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, active: !item.active } : item,
        ),
      );
      setNotice(
        product.active
          ? "Producto desactivado del catálogo."
          : "Producto activado en el catálogo.",
      );
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "No se pudo cambiar el estado",
      );
    } finally {
      setBusyId("");
    }
  }

  async function removeProduct(product: Product) {
    if (!user) return;

    const confirmed = window.confirm(
      `¿Eliminar definitivamente "${product.name}"? Esta acción no se puede deshacer.`,
    );

    if (!confirmed) return;

    setBusyId(product.id);
    setLoadError("");
    setNotice("");

    try {
      await withAdminToken((token) =>
        deleteAdminProduct(token, product.id),
      );
      setProducts((current) =>
        current.filter((item) => item.id !== product.id),
      );
      setNotice("Producto eliminado.");
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : "No se pudo eliminar el producto",
      );
    } finally {
      setBusyId("");
    }
  }

  if (checkingAuth) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-4">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-500">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600"></span>
          Verificando sesión...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <AdminLogin
        configured={isFirebaseConfigured}
        loading={authLoading}
        error={authError}
        onLogin={handleLogin}
      />
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">
            Administración
          </p>
          <h1 className="mt-1 text-3xl font-black tracking-tight text-slate-950">
            Panel de productos
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Sesión: <span className="font-semibold">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void loadProducts()}
            disabled={loading}
            className="btn-secondary"
          >
            Actualizar
          </button>
          <button type="button" onClick={openNewProduct} className="btn-primary">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Nuevo producto
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="btn-secondary"
          >
            Cerrar sesión
          </button>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Productos" value={stats.total} tone="brand" />
        <StatCard label="Activos" value={stats.active} tone="emerald" />
        <StatCard label="Sin stock" value={stats.outOfStock} tone="amber" />
        <StatCard label="Demostración" value={stats.demo} tone="slate" />
      </div>

      {(notice || loadError) && (
        <div className="mb-5 space-y-2">
          {notice && (
            <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
              {notice}
            </p>
          )}
          {loadError && (
            <div className="flex flex-col gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-800 ring-1 ring-inset ring-red-200 sm:flex-row sm:items-center sm:justify-between">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadProducts()}
                className="self-start text-xs font-bold underline underline-offset-4 sm:self-auto"
              >
                Reintentar
              </button>
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="rounded-3xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-500">
          Cargando productos...
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-base font-bold text-slate-900">
            No hay productos registrados
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Registra el primer producto para mostrarlo en el catálogo.
          </p>
          <button
            type="button"
            onClick={openNewProduct}
            className="btn-primary mt-5"
          >
            Registrar producto
          </button>
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3 font-bold">Producto</th>
                    <th className="px-5 py-3 font-bold">Precio</th>
                    <th className="px-5 py-3 font-bold">Stock</th>
                    <th className="px-5 py-3 font-bold">Estado</th>
                    <th className="px-5 py-3 text-right font-bold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => (
                    <tr key={product.id} className="align-middle">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <ProductImage
                            src={product.imageUrl}
                            name={product.name}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="max-w-[280px] truncate font-bold text-slate-900">
                                {product.name}
                              </p>
                              {isDemoProduct(product) && (
                                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-800 ring-1 ring-inset ring-amber-300">
                                  Demo
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {product.category}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 font-black text-slate-900">
                        {formatPrice(product.price)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${stockTone(product.stock)}`}
                        >
                          {stockLabel(product.stock)}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${
                            product.active
                              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                              : "bg-slate-100 text-slate-600 ring-slate-200"
                          }`}
                        >
                          {product.active ? "Activo" : "Inactivo"}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditProduct(product)}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-brand-700 transition hover:bg-brand-50"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleActive(product)}
                            disabled={busyId === product.id}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
                          >
                            {product.active ? "Desactivar" : "Activar"}
                          </button>
                          <button
                            type="button"
                            onClick={() => void removeProduct(product)}
                            disabled={busyId === product.id}
                            className="rounded-lg px-2.5 py-1.5 text-xs font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            Eliminar
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-4 md:hidden">
            {products.map((product) => (
              <article
                key={product.id}
                className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm"
              >
                <div className="flex gap-3">
                  <ProductImage
                    src={product.imageUrl}
                    name={product.name}
                    className="h-20 w-20 shrink-0 rounded-2xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-black leading-tight text-slate-900">
                          {product.name}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {product.category}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ring-1 ring-inset ${
                          product.active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {product.active ? "Activo" : "Inactivo"}
                      </span>
                    </div>
                    <p className="mt-2 font-black text-brand-700">
                      {formatPrice(product.price)}
                    </p>
                    <span
                      className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset ${stockTone(product.stock)}`}
                    >
                      {stockLabel(product.stock)}
                    </span>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => openEditProduct(product)}
                    className="btn-secondary px-2 py-2 text-xs"
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleActive(product)}
                    disabled={busyId === product.id}
                    className="btn-secondary px-2 py-2 text-xs"
                  >
                    {product.active ? "Desactivar" : "Activar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeProduct(product)}
                    disabled={busyId === product.id}
                    className="btn-danger px-2 py-2 text-xs"
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {formOpen && (
        <AdminProductForm
          key={editing?.id ?? "new"}
          product={editing}
          saving={saving}
          error={formError}
          onCancel={() => {
            if (!saving) {
              setFormOpen(false);
              setEditing(null);
            }
          }}
          onSubmit={handleSave}
        />
      )}
    </section>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: "brand" | "emerald" | "amber" | "slate";
}) {
  const tones = {
    brand: "bg-brand-50 text-brand-700 ring-brand-100",
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    slate: "bg-slate-100 text-slate-700 ring-slate-200",
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-2xl font-black text-slate-950">{value}</p>
        <span
          className={`h-8 w-8 rounded-xl ring-1 ring-inset ${tones[tone]}`}
        ></span>
      </div>
    </div>
  );
}

function loginErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = String((error as { code?: unknown }).code ?? "");

    if (
      code.includes("invalid-credential") ||
      code.includes("wrong-password") ||
      code.includes("user-not-found")
    ) {
      return "Correo o contraseña incorrectos.";
    }

    if (code.includes("too-many-requests")) {
      return "Demasiados intentos. Espera unos minutos antes de volver a intentar.";
    }

    if (code.includes("operation-not-allowed")) {
      return "Activa el inicio de sesión con correo y contraseña en Firebase Authentication.";
    }

    if (code.includes("invalid-api-key")) {
      return "La configuración pública de Firebase no es válida.";
    }

    if (code.includes("network-request-failed")) {
      return "No se pudo conectar con Firebase. Revisa tu conexión.";
    }
  }

  return error instanceof Error
    ? error.message
    : "No se pudo iniciar sesión.";
}
