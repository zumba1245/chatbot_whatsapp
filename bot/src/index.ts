import express from "express";
import { config } from "./config.js";
import { initFirebase, isFirebaseEnabled } from "./firebase/admin.js";
import { initAi, isAiEnabled } from "./ai/gemini.js";
import { checkOpenWaHealth } from "./ops/openwaHealth.js";
import { startOpsWatchdog } from "./ops/watchdog.js";
import {
  ensureSessionExists,
  registerWebhook,
  isOpenWaAuthError,
  isOpenWaConnectionError,
} from "./openwa/client.js";
import { handleWebhook, logWebhookReady } from "./webhook/handler.js";
import { apiRouter } from "./web/api.js";
import { apiCors } from "./web/cors.js";

const app = express();

app.use("/api", apiCors, apiRouter);

app.get("/health", async (_req, res) => {
  const openwa = await checkOpenWaHealth();
  res.json({
    ok: openwa.ok,
    customerServiceEnabled: isAiEnabled(),
    ai: {
      enabled: isAiEnabled(),
      model: config.ai.model,
      name: config.ai.assistantName,
    },
    openwa: {
      ok: openwa.ok,
      api: openwa.api,
      sessionReady: openwa.sessionReady,
      status: openwa.status,
      reason: openwa.reason,
    },
    sessionId: config.openwa.sessionId || null,
    firebase: isFirebaseEnabled(),
    watchdog: config.ops.watchdogEnabled,
  });
});

app.post(
  "/webhook",
  express.raw({ type: "application/json", limit: "1mb" }),
  async (req, res) => {
    try {
      const rawBody =
        req.body instanceof Buffer
          ? req.body.toString("utf8")
          : String(req.body ?? "");
      const signature = req.headers["x-openwa-signature"] as
        | string
        | undefined;
      const idempotencyHeader = req.headers["x-openwa-idempotency-key"] as
        | string
        | undefined;
      const deliveryIdHeader = req.headers["x-openwa-delivery-id"] as
        | string
        | undefined;

      const result = await handleWebhook(
        rawBody,
        signature,
        idempotencyHeader,
        deliveryIdHeader,
      );
      res.status(result.status).send(result.body);
    } catch (error) {
      console.error("Error procesando webhook:", error);
      res.status(500).send("Error interno");
    }
  },
);

async function setupOpenWaWebhook(): Promise<void> {
  try {
    const sessionId = await ensureSessionExists();
    console.log(
      `OpenWA: sesión '${config.openwa.sessionName}' disponible (${sessionId})`,
    );

    await registerWebhook(config.openwa.webhookUrl, config.webhookSecret);
    console.log(
      `OpenWA: webhook registrado en ${config.openwa.webhookUrl}`,
    );
  } catch (error) {
    if (isOpenWaConnectionError(error)) {
      console.warn(
        "OpenWA no disponible: el webhook se registrará cuando el gateway responda.",
      );
    } else if (isOpenWaAuthError(error)) {
      console.warn(
        "OpenWA rechazó las credenciales: revisa OPENWA_API_KEY y sus permisos.",
      );
    } else {
      console.warn(
        "No se pudo registrar el webhook de OpenWA:",
        error instanceof Error ? error.message : error,
      );
    }
  }
}

async function bootstrap(): Promise<void> {
  if (isFirebaseEnabled()) {
    await initFirebase();
    console.log("Firebase: conectado");
  } else {
    console.log("Firebase: desactivado (modo memoria)");
  }

  if (config.ai.apiKey) {
    initAi(config.ai);
    console.log(`IA: ${config.ai.model} (${config.ai.assistantName})`);
  } else {
    console.warn("⚠️ GEMINI_API_KEY no configurada. El bot no responderá.");
  }

  app.listen(config.port, () => {
    logWebhookReady();
    startOpsWatchdog();
    console.log(`API Key configurada: ${config.openwa.apiKey ? "sí" : "no"}`);

    if (config.webhookSecret === "cambia-este-secreto") {
      console.warn(
        "WEBHOOK_SECRET usa el valor por defecto. Configura uno propio en .env.",
      );
    }

    void setupOpenWaWebhook();
  });
}

bootstrap().catch((error) => {
  console.error("Error al iniciar el bot:", error);
  process.exit(1);
});
