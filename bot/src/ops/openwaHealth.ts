import { config } from "../config.js";
import {
  ensureSessionExists,
  getSessionDetails,
  restartSession,
  startSession,
  isOpenWaAuthError,
  isOpenWaConnectionError,
  isOpenWaNotFoundError,
} from "../openwa/client.js";

export interface OpenWaHealth {
  ok: boolean;
  api: boolean;
  sessionReady: boolean;
  status?: string;
  reason?: string;
}

const READY_STATES = new Set(["ready", "connected", "open"]);
const IN_PROGRESS_STATES = new Set([
  "initializing",
  "qr_ready",
  "authenticating",
]);

export async function checkOpenWaHealth(): Promise<OpenWaHealth> {
  try {
    const response = await fetch(`${config.openwa.url}/api/health`, {
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return {
        ok: false,
        api: false,
        sessionReady: false,
        reason: `API HTTP ${response.status}`,
      };
    }
  } catch (error) {
    return {
      ok: false,
      api: false,
      sessionReady: false,
      reason: error instanceof Error ? error.message : "API no responde",
    };
  }

  try {
    const session = await getSessionDetails();
    const status = (session.status ?? "unknown").toLowerCase();
    const sessionReady = READY_STATES.has(status);

    return {
      ok: sessionReady,
      api: true,
      sessionReady,
      status: session.status,
      reason: sessionReady ? undefined : `Sesión en estado ${session.status}`,
    };
  } catch (error) {
    return {
      ok: false,
      api: true,
      sessionReady: false,
      reason: error instanceof Error ? error.message : "Sesión no disponible",
    };
  }
}

async function needsStart(): Promise<boolean> {
  const session = await getSessionDetails();
  const status = (session.status ?? "").toLowerCase();

  if (READY_STATES.has(status)) {
    return false;
  }

  if (IN_PROGRESS_STATES.has(status)) {
    console.warn(
      `[watchdog] Sesión en estado ${status}; se espera sin reiniciar.`,
    );
    return false;
  }

  return true;
}

export async function tryRecoverOpenWaSession(): Promise<boolean> {
  try {
    if (!(await needsStart())) {
      return (await checkOpenWaHealth()).ok;
    }

    await restartSession();
  } catch (error) {
    if (isOpenWaConnectionError(error) || isOpenWaAuthError(error)) {
      const detail = error instanceof Error ? error.message : String(error);
      console.warn(`[watchdog] Recuperación omitida: ${detail}`);
      return false;
    }

    if (isOpenWaNotFoundError(error)) {
      try {
        await ensureSessionExists();
        await startSession();
      } catch (createError) {
        const detail =
          createError instanceof Error ? createError.message : String(createError);
        console.warn(`[watchdog] No se pudo recrear la sesión: ${detail}`);
        return false;
      }
    } else {
      const detail = error instanceof Error ? error.message : String(error);
      console.warn(`[watchdog] Reinicio de sesión falló: ${detail}`);
      return false;
    }
  }

  return (await checkOpenWaHealth()).ok;
}
