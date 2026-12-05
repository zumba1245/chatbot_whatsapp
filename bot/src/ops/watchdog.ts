import { config } from "../config.js";
import { registerWebhook } from "../openwa/client.js";
import {
  checkOpenWaHealth,
  tryRecoverOpenWaSession,
} from "./openwaHealth.js";

let lastRecoveryAt = 0;
let consecutiveFailures = 0;
let running = false;
let webhookRegistered = false;

export function startOpsWatchdog(): void {
  if (!config.ops.watchdogEnabled) {
    return;
  }

  const intervalMs = config.ops.watchdogIntervalSeconds * 1000;

  setInterval(() => {
    void runWatchdogCheck();
  }, intervalMs);

  console.log(
    `Watchdog operativo cada ${config.ops.watchdogIntervalSeconds}s`,
  );

  void runWatchdogCheck();
}

async function ensureWebhookOnce(): Promise<void> {
  if (webhookRegistered) {
    return;
  }

  try {
    await registerWebhook(config.openwa.webhookUrl, config.webhookSecret);
    webhookRegistered = true;
    console.log("[watchdog] Webhook OpenWA asegurado");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(`[watchdog] No se pudo asegurar el webhook: ${detail}`);
  }
}

async function runWatchdogCheck(): Promise<void> {
  if (running) {
    return;
  }
  running = true;

  try {
    const health = await checkOpenWaHealth();

    if (health.ok) {
      if (consecutiveFailures > 0) {
        console.log("[watchdog] OpenWA recuperado");
      }
      consecutiveFailures = 0;
      await ensureWebhookOnce();
      return;
    }

    consecutiveFailures += 1;
    webhookRegistered = false;
    console.warn(
      `[watchdog] OpenWA no saludable (${consecutiveFailures}): ${health.reason ?? "desconocido"}`,
    );

    const cooldownMs = config.ops.recoveryCooldownSeconds * 1000;
    const now = Date.now();
    if (now - lastRecoveryAt < cooldownMs) {
      return;
    }

    lastRecoveryAt = now;
    const recovered = await tryRecoverOpenWaSession();

    if (recovered) {
      console.log("[watchdog] Sesión OpenWA recuperada");
      consecutiveFailures = 0;
      await ensureWebhookOnce();
    } else {
      console.warn(
        "[watchdog] OpenWA sigue sin recuperarse. Revisa el estado de la sesión y, si es necesario, vuelve a escanear el QR en el dashboard de OpenWA.",
      );
    }
  } catch (error) {
    console.error("[watchdog] Error inesperado:", error);
  } finally {
    running = false;
  }
}
