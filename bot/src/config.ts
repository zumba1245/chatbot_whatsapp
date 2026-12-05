import dotenv from "dotenv";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);

dotenv.config({ path: path.join(rootDir, ".env") });

function resolveServiceAccountPath(): string {
  const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (fromEnv) {
    return path.isAbsolute(fromEnv) ? fromEnv : path.join(rootDir, fromEnv);
  }
  return path.join(rootDir, "firebase-service-account.json");
}

const serviceAccountPath = resolveServiceAccountPath();
const serviceAccountExists = (() => {
  try {
    readFileSync(serviceAccountPath);
    return true;
  } catch {
    return false;
  }
})();

function parseBool(value: string | undefined, defaultValue: boolean): boolean {
  if (value === undefined || value.trim() === "") {
    return defaultValue;
  }
  return ["1", "true", "yes", "si", "sí"].includes(value.trim().toLowerCase());
}

function parseList(value: string | undefined): string[] {
  return (value ?? "")
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  ownerPhone: (process.env.OWNER_PHONE ?? "").replace(/\D/g, ""),
  ownerChatId: "",
  contact: {
    whatsappNumber: (
      process.env.PUBLIC_WHATSAPP_NUMBER ??
      process.env.WHATSAPP_CONTACT_NUMBER ??
      ""
    ).replace(/\D/g, ""),
  },
  web: {
    allowedOrigins: parseList(
      process.env.WEB_ALLOWED_ORIGINS ??
        "http://localhost:4321,http://127.0.0.1:4321",
    ),
  },
  admin: {
    emails: parseList(process.env.ADMIN_EMAILS).map((email) =>
      email.toLowerCase(),
    ),
    uids: parseList(process.env.ADMIN_UIDS),
  },
  firebase: {
    enabled:
      Boolean(process.env.FIREBASE_SERVICE_ACCOUNT?.trim()) ||
      serviceAccountExists,
    serviceAccountPath,
    projectId:
      process.env.FIREBASE_PROJECT_ID?.trim() || "chatbot-restaurante-40e94",
  },
  openwa: {
    url: (process.env.OPENWA_URL ?? "http://localhost:2785").replace(/\/$/, ""),
    apiKey: process.env.OPENWA_API_KEY ?? "dev-admin-key",
    sessionName: process.env.OPENWA_SESSION_NAME ?? "restaurante",
    sessionId: process.env.OPENWA_SESSION_ID ?? "",
    webhookUrl:
      process.env.OPENWA_WEBHOOK_URL?.trim() ||
      `http://127.0.0.1:${Number(process.env.PORT ?? 3000)}/webhook`,
  },
  webhookSecret: process.env.WEBHOOK_SECRET ?? "cambia-este-secreto",
  session: {
    inactivityMinutes: Number(process.env.SESSION_INACTIVITY_MINUTES ?? 30),
    warningMinutes: Number(process.env.SESSION_WARNING_MINUTES ?? 25),
  },
  ops: {
    watchdogEnabled: parseBool(process.env.OPS_WATCHDOG_ENABLED, true),
    watchdogIntervalSeconds: Number(process.env.OPS_WATCHDOG_INTERVAL_SECONDS ?? 60),
    recoveryCooldownSeconds: Number(process.env.OPS_RECOVERY_COOLDOWN_SECONDS ?? 300),
  },
  ai: {
  apiKey: process.env.GEMINI_API_KEY?.trim() || "",
  model: process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash",
  personalityPrompt: process.env.AI_PERSONALITY?.trim() ||
    `Eres un asistente virtual de InnovVentas, una tienda de tecnología.

  Tu función es atender a los clientes de manera amable, clara y profesional.

  Debes ayudar con:
  - Consultas sobre productos y sus características.
  - Disponibilidad de productos.
  - Métodos de pago.
  - Orientación durante el proceso de compra.
  - Soporte técnico básico.

  Reglas:
  - Responde siempre en español.
  - Utiliza información clara y fácil de entender.
  - No inventes precios, disponibilidad, promociones ni características.
  - Si no tienes información sobre un producto, indícalo honestamente.
  - No solicites contraseñas, códigos de seguridad ni datos bancarios.
  - Si una consulta requiere atención humana, indícalo al cliente.
  - Mantén las respuestas breves, útiles y naturales.`,
    assistantName: process.env.AI_NAME?.trim() || "Asistente de InnovVentas",
    maxHistory: Number(process.env.AI_MAX_HISTORY ?? 20),
  },
};

config.ownerChatId = config.ownerPhone
  ? `${config.ownerPhone}@c.us`
  : "";
