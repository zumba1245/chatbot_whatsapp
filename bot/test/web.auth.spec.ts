import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import express from "express";
import {
  createRequireAdmin,
  hasAdminAccess,
} from "../src/web/auth.js";
import type { AdminIdentity } from "../src/web/auth.js";

let server: Server;
let baseUrl = "";

const adminIdentity: AdminIdentity = {
  uid: "admin-uid-1",
  email: "admin@innovventas.pe",
};

before(async () => {
  const app = express();

  app.get(
    "/admin",
    createRequireAdmin({
      verifier: async (token) => {
        if (token === "valid-admin") return adminIdentity;
        if (token === "valid-customer") {
          return { uid: "customer-1", email: "cliente@example.com" };
        }
        throw new Error("token inválido");
      },
      allowlist: {
        emails: ["admin@innovventas.pe"],
        uids: [],
      },
      firebaseEnabled: () => true,
    }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );

  app.get(
    "/sin-firebase",
    createRequireAdmin({
      verifier: async () => adminIdentity,
      allowlist: { emails: [], uids: [] },
      firebaseEnabled: () => false,
    }),
    (_req, res) => {
      res.json({ ok: true });
    },
  );

  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => {
      const address = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => {
      if (error) reject(error);
      else resolve();
    });
  });
});

test("reconoce permisos por correo, UID, claim admin o rol", () => {
  const allowlist = {
    emails: ["admin@innovventas.pe"],
    uids: ["admin-uid-1"],
  };

  assert.equal(hasAdminAccess(adminIdentity, allowlist), true);
  assert.equal(
    hasAdminAccess({ uid: "otro", email: "ADMIN@innovventas.pe" }, allowlist),
    true,
  );
  assert.equal(
    hasAdminAccess({ uid: "admin-uid-1" }, allowlist),
    true,
  );
  assert.equal(
    hasAdminAccess({ uid: "otro", admin: true }, { emails: [], uids: [] }),
    true,
  );
  assert.equal(
    hasAdminAccess({ uid: "otro", role: "admin" }, { emails: [], uids: [] }),
    true,
  );
  assert.equal(
    hasAdminAccess(
      { uid: "otro", email: "cliente@example.com" },
      allowlist,
    ),
    false,
  );
});

test("rechaza solicitudes sin token o con token inválido", async () => {
  const withoutToken = await fetch(`${baseUrl}/admin`);
  const invalid = await fetch(`${baseUrl}/admin`, {
    headers: { Authorization: "Bearer incorrecto" },
  });

  assert.equal(withoutToken.status, 401);
  assert.equal(invalid.status, 401);
});

test("rechaza usuarios autenticados sin permisos administrativos", async () => {
  const response = await fetch(`${baseUrl}/admin`, {
    headers: { Authorization: "Bearer valid-customer" },
  });

  assert.equal(response.status, 403);
});

test("permite el acceso a un administrador autorizado", async () => {
  const response = await fetch(`${baseUrl}/admin`, {
    headers: { Authorization: "Bearer valid-admin" },
  });
  const body = (await response.json()) as { ok: boolean };

  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
});

test("responde 503 si Firebase Auth no está configurado", async () => {
  const response = await fetch(`${baseUrl}/sin-firebase`);

  assert.equal(response.status, 503);
});
