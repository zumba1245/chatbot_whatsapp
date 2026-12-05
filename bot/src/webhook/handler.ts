
import { config } from "../config.js";
import { sendMessage, isAiEnabled } from "../ai/gemini.js";
import {
  FAQ_NOT_FOUND_REPLY,
  FAQ_UNAVAILABLE_REPLY,
  formatFaqsForAi,
} from "../faq/context.js";
import { hasFaqIntent } from "../faq/intent.js";
import { findActiveFaqsByKeywords } from "../faq/service.js";
import { sendTextMessage } from "../openwa/client.js";
import {
  CATALOG_EMPTY_REPLY,
  CATALOG_UNAVAILABLE_REPLY,
  formatCatalogForAi,
  hasCatalogIntent,
  hasProductReference,
} from "../products/catalog.js";
import { getActiveProducts } from "../products/service.js";
import {
  SUPPORT_DUPLICATE_REPLY,
  SUPPORT_REGISTERED_REPLY,
  SUPPORT_REGISTRATION_ERROR_REPLY,
} from "../support/context.js";
import { detectSupportReason } from "../support/intent.js";
import { registerSupportRequest } from "../support/service.js";
import {
  getSessionForChat,
  saveSession,
  expireSessionIfIdle,
  formatSessionExpiredMessage,
  touchSession,
} from "../session/index.js";
import type { AiMessage } from "../ai/types.js";
import {
  eventKey,
  isDuplicateBurst,
  isDuplicateEvent,
} from "./dedupe.js";
import { verifyWebhookSignature } from "./verify.js";

export interface MessageReceivedPayload {
  event: "message.received";
  sessionId: string;
  timestamp: string;
  deliveryId?: string;
  idempotencyKey?: string;
  data: {
    id: string;
    from: string;
    chatId?: string;
    to: string;
    body: string;
    type: string;
    fromMe?: boolean;
    isGroup?: boolean;
    contact?: {
      name?: string;
      pushName?: string;
    };
  };
}

export async function handleWebhook(
  rawBody: string,
  signature: string | undefined,
  idempotencyHeader?: string,
  deliveryIdHeader?: string,
): Promise<{ status: number; body: string }> {
  if (!verifyWebhookSignature(rawBody, signature)) {
    console.warn("Webhook rechazado: firma inválida");
    return { status: 401, body: "Firma inválida" };
  }

  let payload: Partial<MessageReceivedPayload>;

  try {
    payload = JSON.parse(rawBody) as Partial<MessageReceivedPayload>;
  } catch {
    return { status: 400, body: "JSON inválido" };
  }

  if (payload.event !== "message.received" || !payload.data) {
    return { status: 200, body: "OK" };
  }

  const { data } = payload;

  if (!data.from || data.isGroup || data.fromMe) {
    return { status: 200, body: "OK" };
  }

  const text = data.body?.trim() ?? "";

  if (!text) {
    return { status: 200, body: "OK" };
  }

  const chatId = data.chatId?.trim() || data.from;

  const dedupeKey = eventKey(
    idempotencyHeader ?? payload.idempotencyKey,
    deliveryIdHeader ?? payload.deliveryId,
    data.id,
    data.from,
    text,
  );

  if (isDuplicateEvent(dedupeKey)) {
    return { status: 200, body: "OK" };
  }

  if (isDuplicateBurst(data.from, text)) {
    return { status: 200, body: "OK" };
  }

  if (!isAiEnabled()) {
    await sendTextMessage(
      chatId,
      "La inteligencia artificial no está configurada. Por favor, contacta con un asesor.",
    );
    return { status: 200, body: "OK" };
  }

  console.log(`Mensaje de cliente ${data.from}: "${text}"`);

  const session = await getSessionForChat(chatId, "whatsapp");

  if (data.contact?.name || data.contact?.pushName) {
    session.whatsappName =
      data.contact.name ?? data.contact.pushName;
  }

  const sessionExpired = expireSessionIfIdle(session);

  if (sessionExpired) {
    try {
      await sendTextMessage(
        chatId,
        `${formatSessionExpiredMessage()}\n\nComencemos una nueva conversación.`,
      );
    } catch (error) {
      console.error("No se pudo enviar el aviso de sesión:", error);
    }
  }

  touchSession(session);

  const history: AiMessage[] = session.history ?? [];

  const supportReason = detectSupportReason(text);
  let supportReply: string | null = null;

  if (supportReason) {
    try {
      const result = await registerSupportRequest({
        chatId,
        channel: session.channel,
        message: text,
        reason: supportReason,
      });

      supportReply = result.created
        ? SUPPORT_REGISTERED_REPLY
        : SUPPORT_DUPLICATE_REPLY;
    } catch (error) {
      console.error(
        "No se pudo registrar la solicitud de atención:",
        error instanceof Error ? error.message : error,
      );
      supportReply = SUPPORT_REGISTRATION_ERROR_REPLY;
    }
  }

  let catalogContext: string | undefined;
  let faqContext: string | undefined;
  let fallbackReply: string | null = null;

  if (!supportReply) {
    const faqIntent = hasFaqIntent(text);
    const catalogIntent =
      hasCatalogIntent(text) && (!faqIntent || hasProductReference(text));

    let catalogFallback: string | null = null;
    let faqFallback: string | null = null;

    if (catalogIntent) {
      try {
        const products = await getActiveProducts();

        if (products.length === 0) {
          catalogFallback = CATALOG_EMPTY_REPLY;
        } else {
          catalogContext = formatCatalogForAi(products);
        }
      } catch (error) {
        console.error(
          "No se pudo consultar el catálogo de productos:",
          error instanceof Error ? error.message : error,
        );
        catalogFallback = CATALOG_UNAVAILABLE_REPLY;
      }
    }

    if (faqIntent) {
      try {
        const faqs = await findActiveFaqsByKeywords(text);

        if (faqs.length === 0) {
          faqFallback = FAQ_NOT_FOUND_REPLY;
        } else {
          faqContext = formatFaqsForAi(faqs);
        }
      } catch (error) {
        console.error(
          "No se pudo consultar las preguntas frecuentes:",
          error instanceof Error ? error.message : error,
        );
        faqFallback = FAQ_UNAVAILABLE_REPLY;
      }
    }

    const hasContext = Boolean(catalogContext || faqContext);
    fallbackReply = hasContext ? null : (faqFallback ?? catalogFallback);

    if (fallbackReply) {
      try {
        const result = await registerSupportRequest({
          chatId,
          channel: session.channel,
          message: text,
          reason: "sin_informacion",
        });

        if (result.created) {
          fallbackReply = `${fallbackReply}\n\n${SUPPORT_REGISTERED_REPLY}`;
        }
      } catch (error) {
        console.error(
          "No se pudo registrar la derivación por falta de información:",
          error instanceof Error ? error.message : error,
        );
      }
    }
  }

  const reply =
    supportReply ??
    fallbackReply ??
    (await sendMessage(text, history, catalogContext, faqContext));

  const maxPreviousMessages = Math.max(
    0,
    config.ai.maxHistory - 2,
  );

  const previousHistory =
    maxPreviousMessages > 0
      ? history.slice(-maxPreviousMessages)
      : [];

  session.history = [
    ...previousHistory,
    { role: "user", text },
    { role: "model", text: reply },
  ];

  await saveSession(session);

  try {
    await sendTextMessage(chatId, reply);
    console.log(`Respuesta enviada a ${data.from}`);
  } catch (error) {
    console.error(
      `No se pudo enviar respuesta a ${data.from}:`,
      error,
    );
  }

  return { status: 200, body: "OK" };
}

export function logWebhookReady(): void {
  console.log(`Webhook activo en http://127.0.0.1:${config.port}/webhook`);
  console.log(`Asistente: ${config.ai.assistantName}`);
  console.log("Atención al cliente: habilitada");
  console.log(
    `IA: ${isAiEnabled() ? "Gemini conectado" : "Sin API key"}`,
  );
}
