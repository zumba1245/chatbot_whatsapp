import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { AiMessage } from "../src/ai/types.js";
import type { Faq } from "../src/faq/types.js";
import type { Product } from "../src/products/types.js";
import type { UserSession } from "../src/session/types.js";
import type {
  CreateSupportRequestInput,
  SupportRequest,
} from "../src/support/types.js";

let signatureValid = true;
let duplicateEvent = false;
let duplicateBurst = false;
let aiEnabled = true;
let aiReply = "Respuesta de prueba de Gemini";
let products: Product[] = [];
let productsError: Error | null = null;
let productCalls = 0;
let faqs: Faq[] = [];
let faqError: Error | null = null;
let faqCalls = 0;
let faqQueries: string[] = [];
let currentSession: UserSession;
let savedSessions: UserSession[] = [];
let supportRequests: SupportRequest[] = [];
let supportCalls: CreateSupportRequestInput[] = [];
let supportError: Error | null = null;
let sentMessages: Array<{ chatId: string; text: string }> = [];
let geminiCalls: Array<{
  message: string;
  history: AiMessage[];
  catalogContext?: string;
  faqContext?: string;
}> = [];

function makeSession(): UserSession {
  return {
    chatId: "phone-test@c.us",
    channel: "whatsapp",
    history: [],
    lastActivityAt: Date.now(),
  };
}

mock.module("../src/webhook/verify.js", {
  namedExports: {
    verifyWebhookSignature: () => signatureValid,
  },
});

mock.module("../src/webhook/dedupe.js", {
  namedExports: {
    eventKey: () => `event-${Math.random()}`,
    isDuplicateEvent: () => duplicateEvent,
    isDuplicateBurst: () => duplicateBurst,
  },
});

mock.module("../src/ai/gemini.js", {
  namedExports: {
    isAiEnabled: () => aiEnabled,
    sendMessage: async (
      message: string,
      history: AiMessage[],
      catalogContext?: string,
      faqContext?: string,
    ) => {
      geminiCalls.push({ message, history, catalogContext, faqContext });
      return aiReply;
    },
  },
});

mock.module("../src/openwa/client.js", {
  namedExports: {
    sendTextMessage: async (chatId: string, text: string) => {
      sentMessages.push({ chatId, text });
    },
  },
});

mock.module("../src/products/service.js", {
  namedExports: {
    getActiveProducts: async () => {
      productCalls += 1;
      if (productsError) throw productsError;
      return products;
    },
  },
});

mock.module("../src/faq/service.js", {
  namedExports: {
    findActiveFaqsByKeywords: async (query: string) => {
      faqCalls += 1;
      faqQueries.push(query);
      if (faqError) throw faqError;
      return faqs;
    },
  },
});

mock.module("../src/support/service.js", {
  namedExports: {
    registerSupportRequest: async (input: CreateSupportRequestInput) => {
      supportCalls.push(input);
      if (supportError) throw supportError;

      const existing = supportRequests.find(
        (request) =>
          request.chatId === input.chatId &&
          (request.status === "pendiente" || request.status === "atendiendo"),
      );

      if (existing) {
        return { request: existing, created: false };
      }

      const now = new Date();
      const request: SupportRequest = {
        id: `support-${supportRequests.length + 1}`,
        ...input,
        status: "pendiente",
        createdAt: now,
        updatedAt: now,
      };
      supportRequests.push(request);

      return { request, created: true };
    },
  },
});

mock.module("../src/session/index.js", {
  namedExports: {
    getSessionForChat: async () => currentSession,
    saveSession: async (session: UserSession) => {
      savedSessions.push(session);
    },
    expireSessionIfIdle: () => false,
    formatSessionExpiredMessage: () => "Sesión expirada",
    touchSession: () => undefined,
  },
});

const { handleWebhook } = await import("../src/webhook/handler.js");

let messageCounter = 0;

function makePayload(
  body: string,
  data: Record<string, unknown> = {},
): string {
  messageCounter += 1;

  return JSON.stringify({
    event: "message.received",
    sessionId: "session-test",
    timestamp: new Date().toISOString(),
    data: {
      id: `message-${messageCounter}`,
      from: "lid-test@lid",
      chatId: "phone-test@c.us",
      to: "bot-test",
      body,
      type: "chat",
      ...data,
    },
  });
}

const catalog: Product[] = [
  {
    id: "laptop",
    name: "Laptop de demostración",
    description: "Laptop de prueba",
    category: "Laptops",
    price: 2500,
    stock: 5,
    active: true,
  },
  {
    id: "mouse",
    name: "Mouse inalámbrico",
    description: "Mouse de prueba",
    category: "Accesorios",
    price: 45,
    stock: 20,
    active: true,
  },
];

const faqCatalog: Faq[] = [
  {
    id: "horario",
    question: "¿Cuál es el horario de atención?",
    answer: "Atendemos de lunes a viernes.",
    keywords: ["horario", "atencion"],
    category: "Horarios",
    active: true,
  },
  {
    id: "envios",
    question: "¿Realizan envíos a domicilio?",
    answer: "Consulta la cobertura de entrega.",
    keywords: ["envio", "entrega"],
    category: "Envíos",
    active: true,
  },
];

beforeEach(() => {
  signatureValid = true;
  duplicateEvent = false;
  duplicateBurst = false;
  aiEnabled = true;
  aiReply = "Respuesta de prueba de Gemini";
  products = catalog;
  productsError = null;
  productCalls = 0;
  faqs = faqCatalog;
  faqError = null;
  faqCalls = 0;
  faqQueries = [];
  currentSession = makeSession();
  savedSessions = [];
  supportRequests = [];
  supportCalls = [];
  supportError = null;
  sentMessages = [];
  geminiCalls = [];
});

test("consulta Firestore y envía el catálogo real a Gemini", async () => {
  const result = await handleWebhook(
    makePayload("¿Cuánto cuesta la laptop?"),
    "firma",
    "idempotencia-1",
    "delivery-1",
  );

  assert.deepEqual(result, { status: 200, body: "OK" });
  assert.equal(productCalls, 1);
  assert.equal(geminiCalls.length, 1);
  assert.equal(geminiCalls[0].message, "¿Cuánto cuesta la laptop?");
  assert.match(
    geminiCalls[0].catalogContext ?? "",
    /Laptop de demostración/,
  );
  assert.match(geminiCalls[0].catalogContext ?? "", /Precio: 2500/);
  assert.match(geminiCalls[0].catalogContext ?? "", /Stock: 5 unidades/);
  assert.deepEqual(sentMessages, [
    { chatId: "phone-test@c.us", text: aiReply },
  ]);
  assert.equal(
    savedSessions[0].history.at(-1)?.text,
    "Respuesta de prueba de Gemini",
  );
});

test("consulta y envía las FAQ reales a Gemini", async () => {
  aiReply = "Atendemos de lunes a viernes.";

  await handleWebhook(
    makePayload("¿Cuál es el horario de atención?"),
    "firma",
  );

  assert.equal(productCalls, 0);
  assert.equal(faqCalls, 1);
  assert.equal(faqQueries[0], "¿Cuál es el horario de atención?");
  assert.equal(geminiCalls.length, 1);
  assert.equal(geminiCalls[0].catalogContext, undefined);
  assert.match(geminiCalls[0].faqContext ?? "", /Horarios/);
  assert.match(
    geminiCalls[0].faqContext ?? "",
    /Atendemos de lunes a viernes/,
  );
  assert.deepEqual(sentMessages, [
    { chatId: "phone-test@c.us", text: "Atendemos de lunes a viernes." },
  ]);
});

test("no consulta el catálogo para una consulta de envío", async () => {
  await handleWebhook(
    makePayload("¿Cuánto cuesta el envío?"),
    "firma",
  );

  assert.equal(productCalls, 0);
  assert.equal(faqCalls, 1);
  assert.match(geminiCalls[0].faqContext ?? "", /Envíos/);
  assert.equal(geminiCalls[0].catalogContext, undefined);
});

test("combina catálogo y FAQ cuando la consulta necesita ambos", async () => {
  aiReply = "La laptop cuesta 2500 y atendemos de lunes a viernes.";

  await handleWebhook(
    makePayload("¿Tienen laptop y cuál es el horario de atención?"),
    "firma",
  );

  assert.equal(productCalls, 1);
  assert.equal(faqCalls, 1);
  assert.match(geminiCalls[0].catalogContext ?? "", /Precio: 2500/);
  assert.match(geminiCalls[0].faqContext ?? "", /Horarios/);
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /laptop cuesta 2500/);
});

test("registra y confirma una solicitud explícita de asesor", async () => {
  const result = await handleWebhook(
    makePayload("Quiero hablar con un asesor"),
    "firma",
  );

  assert.deepEqual(result, { status: 200, body: "OK" });
  assert.equal(productCalls, 0);
  assert.equal(faqCalls, 0);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.deepEqual(supportCalls[0], {
    chatId: "phone-test@c.us",
    channel: "whatsapp",
    message: "Quiero hablar con un asesor",
    reason: "solicitud_asesor",
  });
  assert.equal(supportRequests.length, 1);
  assert.equal(supportRequests[0].status, "pendiente");
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
  assert.match(sentMessages[0].text, /estado pendiente/);
  assert.match(sentMessages[0].text, /no puedo garantizar una respuesta inmediata/);
  assert.equal(savedSessions[0].history.at(-1)?.text, sentMessages[0].text);
});

test("deriva un problema de pedido a atención humana", async () => {
  await handleWebhook(
    makePayload("Tengo un problema con mi pedido"),
    "firma",
  );

  assert.equal(productCalls, 0);
  assert.equal(faqCalls, 0);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "problema_pedido");
  assert.equal(supportRequests[0].status, "pendiente");
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
});

test("deriva una insatisfacción a atención humana", async () => {
  await handleWebhook(
    makePayload("No estoy satisfecho con la respuesta"),
    "firma",
  );

  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "insatisfaccion");
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
});

test("evita duplicar solicitudes abiertas en mensajes consecutivos", async () => {
  await handleWebhook(makePayload("Quiero hablar con un asesor"), "firma");
  await handleWebhook(makePayload("Necesito atención humana"), "firma");

  assert.equal(supportCalls.length, 2);
  assert.equal(supportRequests.length, 1);
  assert.equal(sentMessages.length, 2);
  assert.match(sentMessages[1].text, /Ya existe una solicitud/);
  assert.equal(savedSessions[1].history.at(-1)?.text, sentMessages[1].text);
});

test("informa cuando no puede registrar la solicitud de soporte", async () => {
  supportError = new Error("Firestore no disponible");
  const errorSpy = mock.method(console, "error", () => undefined);

  try {
    await handleWebhook(
      makePayload("Quiero hablar con un asesor"),
      "firma",
    );
  } finally {
    errorSpy.mock.restore();
  }

  assert.equal(supportCalls.length, 1);
  assert.equal(supportRequests.length, 0);
  assert.equal(geminiCalls.length, 0);
  assert.match(sentMessages[0].text, /No pude registrar tu solicitud/);
});

test("recomienda un asesor si no hay FAQ registrada para la consulta", async () => {
  faqs = [];

  await handleWebhook(
    makePayload("¿Cuál es el horario de atención?"),
    "firma",
  );

  assert.equal(faqCalls, 1);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "sin_informacion");
  assert.equal(supportRequests[0].status, "pendiente");
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /No encontré una respuesta registrada/);
  assert.match(sentMessages[0].text, /asesor humano/);
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
});

test("informa cuando no puede consultar las FAQ por un error de Firestore", async () => {
  faqError = new Error("Firestore no disponible");
  const errorSpy = mock.method(console, "error", () => undefined);

  try {
    await handleWebhook(
      makePayload("¿Cuál es el horario de atención?"),
      "firma",
    );
  } finally {
    errorSpy.mock.restore();
  }

  assert.equal(faqCalls, 1);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "sin_informacion");
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /No puedo confirmar/);
  assert.match(sentMessages[0].text, /asesor humano/);
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
});

test("no consulta Firestore cuando el mensaje no es del catálogo ni FAQ", async () => {
  await handleWebhook(
    makePayload("Hola, necesito ayuda con mi cuenta"),
    "firma",
  );

  assert.equal(productCalls, 0);
  assert.equal(faqCalls, 0);
  assert.equal(supportCalls.length, 0);
  assert.equal(geminiCalls.length, 1);
  assert.equal(geminiCalls[0].catalogContext, undefined);
  assert.equal(geminiCalls[0].faqContext, undefined);
  assert.equal(sentMessages.length, 1);
});

test("indica que no puede confirmar cuando el catálogo está vacío", async () => {
  products = [];

  await handleWebhook(makePayload("¿Qué productos tienen?"), "firma");

  assert.equal(productCalls, 1);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "sin_informacion");
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /No puedo confirmar/);
  assert.match(sentMessages[0].text, /asesor humano/);
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
  assert.match(
    savedSessions[0].history.at(-1)?.text ?? "",
    /No puedo confirmar/,
  );
});

test("indica que no puede confirmar cuando Firestore falla", async () => {
  productsError = new Error("Firestore no disponible");
  const errorSpy = mock.method(console, "error", () => undefined);

  try {
    await handleWebhook(
      makePayload("¿Tienen stock de laptops?"),
      "firma",
    );
  } finally {
    errorSpy.mock.restore();
  }

  assert.equal(productCalls, 1);
  assert.equal(geminiCalls.length, 0);
  assert.equal(supportCalls.length, 1);
  assert.equal(supportCalls[0].reason, "sin_informacion");
  assert.equal(sentMessages.length, 1);
  assert.match(sentMessages[0].text, /No puedo confirmar/);
  assert.match(sentMessages[0].text, /asesor humano/);
  assert.match(sentMessages[0].text, /Registré tu solicitud/);
});

test("pasa el catálogo a Gemini para un producto inexistente", async () => {
  aiReply = "No tengo una impresora 3D en el catálogo actual.";

  await handleWebhook(
    makePayload("¿Tienen impresora 3D?"),
    "firma",
  );

  assert.equal(productCalls, 1);
  assert.match(
    geminiCalls[0].catalogContext ?? "",
    /Laptop de demostración/,
  );
  assert.deepEqual(sentMessages, [
    {
      chatId: "phone-test@c.us",
      text: "No tengo una impresora 3D en el catálogo actual.",
    },
  ]);
});

test("rechaza el webhook con firma inválida sin enviar mensajes", async () => {
  signatureValid = false;

  const result = await handleWebhook(
    makePayload("¿Cuánto cuesta la laptop?"),
    "firma-invalida",
  );

  assert.deepEqual(result, { status: 401, body: "Firma inválida" });
  assert.equal(productCalls, 0);
  assert.equal(geminiCalls.length, 0);
  assert.equal(sentMessages.length, 0);
});
