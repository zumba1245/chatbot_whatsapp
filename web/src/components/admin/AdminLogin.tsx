import { useState, type SubmitEvent } from "react";

interface AdminLoginProps {
  configured: boolean;
  loading: boolean;
  error: string;
  onLogin: (email: string, password: string) => Promise<void>;
}

export default function AdminLogin({
  configured,
  loading,
  error,
  onLogin,
}: AdminLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    await onLogin(email, password);
  }

  return (
    <section className="mx-auto flex max-w-7xl justify-center px-4 py-16 sm:px-6 lg:px-8">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-sky-400 text-base font-black text-white shadow-lg shadow-brand-600/20">
            IV
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-slate-950">
            Administración InnovVentas
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Acceso exclusivo para personal autorizado.
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-8">
          {!configured ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              <p className="font-bold">Firebase Authentication pendiente</p>
              <p className="mt-1">
                Configura las variables públicas de Firebase en{" "}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs">
                  web/.env
                </code>{" "}
                y habilita el inicio de sesión con correo y contraseña en
                Firebase Console.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="admin-email" className="field-label">
                  Correo electrónico
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="field-input"
                  placeholder="admin@innovventas.pe"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="field-label">
                  Contraseña
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="field-input"
                  placeholder="Tu contraseña"
                />
              </div>

              {error && (
                <p className="rounded-xl bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700 ring-1 ring-inset ring-red-200">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3"
              >
                {loading ? "Ingresando..." : "Ingresar al panel"}
              </button>
            </form>
          )}

          <p className="mt-5 text-center text-xs leading-5 text-slate-500">
            El acceso se valida con Firebase Authentication y el backend
            verifica el token en cada operación.
          </p>
        </div>
      </div>
    </section>
  );
}
