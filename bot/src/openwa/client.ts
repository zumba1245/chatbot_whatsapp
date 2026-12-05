import { config } from "../config.js";

export interface OpenWaSession {
  id: string;
  name: string;
  status: string;
}

export interface OpenWaWebhook {
  id: string;
  sessionId: string;
  url: string;
  events: string[];
  secret?: string | null;
  active: boolean;
}

export type OpenWaErrorKind = "connection" | "auth" | "not_found" | "http";

export class OpenWaError extends Error {
  readonly kind: OpenWaErrorKind;
  readonly status?: number;

  constructor(kind: OpenWaErrorKind, message: string, status?: number) {
    super(message);
    this.name = "OpenWaError";
    this.kind = kind;
    this.status = status;
  }
}

export function isOpenWaConnectionError(error: unknown): boolean {
  return error instanceof OpenWaError && error.kind === "connection";
}

export function isOpenWaAuthError(error: unknown): boolean {
  return error instanceof OpenWaError && error.kind === "auth";
}

export function isOpenWaNotFoundError(error: unknown): boolean {
  return error instanceof OpenWaError && error.kind === "not_found";
}

type OpenWaResponse = Awaited<ReturnType<typeof fetch>>;

interface FetchOptions {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
}

const DEFAULT_TIMEOUT_MS = 12_000;
const SESSION_START_TIMEOUT_MS = 200_000;

let cachedSessionId: string | null = config.openwa.sessionId || null;

let operationChain: Promise<unknown> = Promise.resolve();

function runExclusive<T>(operation: () => Promise<T>): Promise<T> {
  const result = operationChain.then(operation, operation);
  operationChain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

export function invalidateSessionCache(): void {
  cachedSessionId = null;
}

function authHeaders(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-API-Key": config.openwa.apiKey,
  };
}

async function request(
  pathname: string,
  options: FetchOptions = {},
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<OpenWaResponse> {
  const url = `${config.openwa.url}${pathname}`;

  try {
    return await fetch(url, {
      ...options,
      headers: { ...authHeaders(), ...(options.headers ?? {}) },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new OpenWaError(
      "connection",
      `No se pudo conectar con OpenWA (${config.openwa.url}): ${detail}`,
    );
  }
}

async function describeFailure(
  response: OpenWaResponse,
  action: string,
): Promise<string> {
  let detail = response.statusText;

  try {
    const body = (await response.json()) as {
      message?: string | string[];
      error?: string;
    };

    if (Array.isArray(body?.message)) {
      detail = body.message.join(", ");
    } else if (body?.message) {
      detail = body.message;
    } else if (body?.error) {
      detail = body.error;
    }
  } catch {
    // Respuesta sin cuerpo JSON
  }

  return `${action} falló (HTTP ${response.status}): ${detail}`;
}

async function ensureSuccess(
  response: OpenWaResponse,
  action: string,
): Promise<void> {
  if (response.ok) {
    return;
  }

  const detail = await describeFailure(response, action);

  if (response.status === 401 || response.status === 403) {
    throw new OpenWaError(
      "auth",
      `${detail}. Revisa OPENWA_API_KEY y sus permisos.`,
      response.status,
    );
  }

  if (response.status === 404) {
    throw new OpenWaError("not_found", detail, response.status);
  }

  throw new OpenWaError("http", detail, response.status);
}

export async function listSessions(): Promise<OpenWaSession[]> {
  const response = await request("/api/sessions");
  await ensureSuccess(response, "Listar sesiones");
  return (await response.json()) as OpenWaSession[];
}

export async function getSessionId(
  options: { refresh?: boolean } = {},
): Promise<string> {
  if (cachedSessionId && !options.refresh) {
    return cachedSessionId;
  }

  const sessions = await listSessions();
  const session = sessions.find(
    (entry) =>
      entry.name === config.openwa.sessionName ||
      entry.id === config.openwa.sessionName,
  );

  if (!session) {
    cachedSessionId = null;
    throw new OpenWaError(
      "not_found",
      `Sesión '${config.openwa.sessionName}' no encontrada en OpenWA.`,
    );
  }

  cachedSessionId = session.id;
  return cachedSessionId;
}

export async function getSessionDetails(
  sessionId?: string,
): Promise<OpenWaSession> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(`/api/sessions/${id}`);

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Obtener sesión");
  return (await response.json()) as OpenWaSession;
}

export async function ensureSessionExists(): Promise<string> {
  return runExclusive(async () => {
    try {
      return await getSessionId({ refresh: true });
    } catch (error) {
      if (!isOpenWaNotFoundError(error)) {
        throw error;
      }
    }

    const response = await request("/api/sessions", {
      method: "POST",
      body: JSON.stringify({ name: config.openwa.sessionName }),
    });

    if (response.status === 409) {
      invalidateSessionCache();
      return getSessionId({ refresh: true });
    }

    await ensureSuccess(response, "Crear sesión");
    const session = (await response.json()) as OpenWaSession;
    cachedSessionId = session.id;
    return session.id;
  });
}

export async function startSession(sessionId?: string): Promise<void> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(
    `/api/sessions/${id}/start`,
    { method: "POST" },
    SESSION_START_TIMEOUT_MS,
  );

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Iniciar sesión");
}

export async function stopSession(sessionId?: string): Promise<void> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(`/api/sessions/${id}/stop`, {
    method: "POST",
  });

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Detener sesión");
}

export async function restartSession(): Promise<void> {
  return runExclusive(async () => {
    const sessionId = await getSessionId({ refresh: true });

    try {
      await stopSession(sessionId);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      console.warn(
        `[openwa] No se pudo detener la sesión antes de reiniciar: ${detail}`,
      );
    }

    await startSession(sessionId);
  });
}

export async function sendTextMessage(
  chatId: string,
  text: string,
): Promise<void> {
  const sessionId = await getSessionId();
  const response = await request(
    `/api/sessions/${sessionId}/messages/send-text`,
    {
      method: "POST",
      body: JSON.stringify({ chatId, text }),
    },
  );

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Enviar mensaje");
}

export async function sendDocumentMessage(
  chatId: string,
  file: Buffer,
  filename: string,
  caption?: string,
): Promise<void> {
  const sessionId = await getSessionId();
  const response = await request(
    `/api/sessions/${sessionId}/messages/send-document`,
    {
      method: "POST",
      body: JSON.stringify({
        chatId,
        base64: file.toString("base64"),
        filename,
        mimetype: "application/pdf",
        caption,
      }),
    },
    30_000,
  );

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Enviar documento");
}

export async function listSessionWebhooks(
  sessionId?: string,
): Promise<OpenWaWebhook[]> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(`/api/sessions/${id}/webhooks`);

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Listar webhooks");
  return (await response.json()) as OpenWaWebhook[];
}

export async function createWebhook(
  webhookUrl: string,
  secret: string,
  sessionId?: string,
): Promise<OpenWaWebhook> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(`/api/sessions/${id}/webhooks`, {
    method: "POST",
    body: JSON.stringify({
      url: webhookUrl,
      events: ["message.received"],
      secret,
    }),
  });

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Registrar webhook");
  return (await response.json()) as OpenWaWebhook;
}

export async function updateWebhook(
  webhookId: string,
  webhookUrl: string,
  secret: string,
  sessionId?: string,
): Promise<OpenWaWebhook> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(
    `/api/sessions/${id}/webhooks/${webhookId}`,
    {
      method: "PUT",
      body: JSON.stringify({
        url: webhookUrl,
        events: ["message.received"],
        secret,
        active: true,
      }),
    },
  );

  if (response.status === 404) {
    invalidateSessionCache();
  }

  await ensureSuccess(response, "Actualizar webhook");
  return (await response.json()) as OpenWaWebhook;
}

export async function deleteWebhook(
  webhookId: string,
  sessionId?: string,
): Promise<void> {
  const id = sessionId ?? (await getSessionId());
  const response = await request(
    `/api/sessions/${id}/webhooks/${webhookId}`,
    { method: "DELETE" },
  );

  if (response.status === 404) {
    return;
  }

  await ensureSuccess(response, "Eliminar webhook");
}

export async function registerWebhook(
  webhookUrl: string,
  secret: string,
): Promise<void> {
  return runExclusive(async () => {
    const sessionId = await getSessionId({ refresh: true });
    const webhooks = await listSessionWebhooks(sessionId);
    const matching = webhooks.filter((entry) => entry.url === webhookUrl);

    if (matching.length === 0) {
      await createWebhook(webhookUrl, secret, sessionId);
      return;
    }

    const [primary, ...duplicates] = matching;
    await updateWebhook(primary.id, webhookUrl, secret, sessionId);

    for (const duplicate of duplicates) {
      try {
        await deleteWebhook(duplicate.id, sessionId);
        console.warn(`[openwa] Webhook duplicado eliminado: ${duplicate.id}`);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        console.warn(
          `[openwa] No se pudo eliminar el webhook duplicado ${duplicate.id}: ${detail}`,
        );
      }
    }
  });
}
