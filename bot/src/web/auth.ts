
import type { RequestHandler } from "express";
import { getAuth, type DecodedIdToken } from "firebase-admin/auth";
import { config } from "../config.js";
import { getFirebaseApp, isFirebaseEnabled } from "../firebase/admin.js";

export interface AdminIdentity {
  uid: string;
  email?: string;
  admin?: boolean;
  role?: string;
}

export interface AdminAllowlist {
  emails: string[];
  uids: string[];
}

export interface RequireAdminOptions {
  verifier?: (token: string) => Promise<AdminIdentity>;
  allowlist?: AdminAllowlist;
  firebaseEnabled?: () => boolean;
}

export function hasAdminAccess(
  identity: AdminIdentity,
  allowlist: AdminAllowlist,
): boolean {
  const email = identity.email?.trim().toLowerCase();

  return (
    identity.admin === true ||
    identity.role?.toLowerCase() === "admin" ||
    allowlist.uids.includes(identity.uid) ||
    Boolean(email && allowlist.emails.includes(email))
  );
}

export function createRequireAdmin(
  options: RequireAdminOptions = {},
): RequestHandler {
  const verifier = options.verifier ?? verifyFirebaseIdToken;
  const allowlist = options.allowlist ?? config.admin;
  const firebaseEnabled = options.firebaseEnabled ?? isFirebaseEnabled;

  return async (req, res, next) => {
    if (!firebaseEnabled()) {
      res.status(503).json({
        error: "La autenticación administrativa no está configurada",
      });
      return;
    }

    const [scheme, token] = (req.headers.authorization ?? "").split(" ");

    if (scheme?.toLowerCase() !== "bearer" || !token) {
      res.status(401).json({
        error: "Token de autenticación requerido",
      });
      return;
    }

    try {
      const identity = await verifier(token);

      const normalizedEmail = identity.email?.trim().toLowerCase();
      const emailAuthorized = Boolean(
        normalizedEmail && allowlist.emails.includes(normalizedEmail),
      );
      const uidAuthorized = allowlist.uids.includes(identity.uid);

      console.log("[ADMIN DEBUG]", {
        email: identity.email ?? "NO RECIBIDO",
        emailAutorizado: emailAuthorized,
        uidAutorizado: uidAuthorized,
        rol: identity.role ?? "sin rol",
        admin: identity.admin === true,
      });

      if (!hasAdminAccess(identity, allowlist)) {
        res.status(403).json({
          error: "No tienes permisos de administrador",
        });
        return;
      }

      next();
    } catch (error) {
      console.error("[ADMIN AUTH ERROR]", error);

      res.status(401).json({
        error: "Token inválido o expirado",
      });
    }
  };
}

export const requireAdmin = createRequireAdmin();

async function verifyFirebaseIdToken(
  token: string,
): Promise<AdminIdentity> {
  const decoded = (await getAuth(getFirebaseApp()).verifyIdToken(
    token,
    true,
  )) as DecodedIdToken & {
    admin?: boolean;
    role?: string;
  };

  return {
    uid: decoded.uid,
    email: decoded.email,
    admin: decoded.admin === true,
    role: typeof decoded.role === "string" ? decoded.role : undefined,
  };
}
