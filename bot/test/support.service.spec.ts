import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { Firestore } from "firebase-admin/firestore";

interface FakeDoc {
  id: string;
  data: () => Record<string, unknown>;
}

let docs: FakeDoc[] = [];
let queryError: Error | null = null;
let addError: Error | null = null;
let updateError: Error | null = null;
let collectionName = "";
let whereArgs: unknown[] = [];
let addCalls = 0;
let addedData: Record<string, unknown> | null = null;
let updatedId = "";
let updatedData: Record<string, unknown> | null = null;

const fakeDb = {
  collection(name: string) {
    collectionName = name;

    return {
      where(...args: unknown[]) {
        whereArgs = args;

        return {
          get: async () => {
            if (queryError) throw queryError;

            const [field, , value] = args;
            return {
              docs: docs.filter((doc) => doc.data()[String(field)] === value),
            };
          },
        };
      },
      add: async (data: Record<string, unknown>) => {
        addCalls += 1;
        if (addError) throw addError;

        const id = `request-${addCalls}`;
        const stored = { id, data: () => ({ ...data }) };
        docs.push(stored);
        addedData = data;
        return { id };
      },
      doc(id: string) {
        return {
          update: async (data: Record<string, unknown>) => {
            if (updateError) throw updateError;
            updatedId = id;
            updatedData = data;
          },
        };
      },
    };
  },
} as unknown as Firestore;

mock.module("../src/firebase/admin.js", {
  namedExports: {
    getDb: () => fakeDb,
  },
});

const {
  findOpenSupportRequest,
  registerSupportRequest,
  updateSupportStatus,
  validateSupportRequestInput,
} = await import("../src/support/service.js");

beforeEach(() => {
  docs = [];
  queryError = null;
  addError = null;
  updateError = null;
  collectionName = "";
  whereArgs = [];
  addCalls = 0;
  addedData = null;
  updatedId = "";
  updatedData = null;
});

function supportDoc(
  id: string,
  data: Record<string, unknown>,
): FakeDoc {
  return { id, data: () => data };
}

const input = {
  chatId: "phone-test@c.us",
  channel: "whatsapp" as const,
  message: "Quiero hablar con un asesor",
  reason: "solicitud_asesor" as const,
};

test("registra una solicitud con los campos requeridos", async () => {
  const result = await registerSupportRequest(input);

  assert.equal(collectionName, "supportRequests");
  assert.equal(addCalls, 1);
  assert.equal(result.created, true);
  assert.equal(result.request.id, "request-1");
  assert.equal(result.request.chatId, input.chatId);
  assert.equal(result.request.channel, "whatsapp");
  assert.equal(result.request.message, input.message);
  assert.equal(result.request.reason, "solicitud_asesor");
  assert.equal(result.request.status, "pendiente");
  assert.ok(result.request.createdAt instanceof Date);
  assert.ok(result.request.updatedAt instanceof Date);
  assert.deepEqual(whereArgs, ["chatId", "==", input.chatId]);
  assert.equal(addedData?.status, "pendiente");
  assert.ok(addedData?.createdAt instanceof Date);
  assert.ok(addedData?.updatedAt instanceof Date);
});

test("evita duplicar una solicitud abierta del mismo chat", async () => {
  const first = await registerSupportRequest(input);
  const second = await registerSupportRequest({
    ...input,
    message: "Necesito atención humana",
  });

  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(second.request.id, first.request.id);
  assert.equal(addCalls, 1);
});

test("permite registrar una nueva solicitud si la anterior está resuelta", async () => {
  docs = [
    supportDoc("resolved-request", {
      chatId: input.chatId,
      channel: "whatsapp",
      message: "Solicitud anterior",
      reason: "solicitud_asesor",
      status: "resuelto",
      createdAt: new Date("2026-01-01T10:00:00Z"),
      updatedAt: new Date("2026-01-01T11:00:00Z"),
    }),
  ];

  const result = await registerSupportRequest(input);

  assert.equal(result.created, true);
  assert.equal(addCalls, 1);
});

test("encuentra una solicitud abierta y descarta solicitudes resueltas", async () => {
  docs = [
    supportDoc("resolved", {
      chatId: input.chatId,
      channel: "whatsapp",
      message: "Resuelta",
      reason: "solicitud_asesor",
      status: "resuelto",
      createdAt: new Date("2026-01-01T10:00:00Z"),
      updatedAt: new Date("2026-01-01T11:00:00Z"),
    }),
    supportDoc("pending", {
      chatId: input.chatId,
      channel: "whatsapp",
      message: "Pendiente",
      reason: "problema_pedido",
      status: "pendiente",
      createdAt: new Date("2026-01-02T10:00:00Z"),
      updatedAt: new Date("2026-01-02T11:00:00Z"),
    }),
  ];

  const open = await findOpenSupportRequest(input.chatId);

  assert.equal(open?.id, "pending");
  assert.equal(await findOpenSupportRequest("  "), null);
});

test("valida los datos de la solicitud", () => {
  assert.throws(
    () => validateSupportRequestInput({ ...input, chatId: " " }),
    /identificador del chat/,
  );
  assert.throws(
    () =>
      validateSupportRequestInput({
        ...input,
        channel: "telegram" as unknown as "whatsapp",
      }),
    /canal/,
  );
  assert.throws(
    () => validateSupportRequestInput({ ...input, message: "" }),
    /mensaje/,
  );
  assert.throws(
    () =>
      validateSupportRequestInput({
        ...input,
        reason: "otro" as unknown as "solicitud_asesor",
      }),
    /motivo/,
  );
});

test("actualiza el estado de una solicitud", async () => {
  await updateSupportStatus("request-1", "atendiendo");

  assert.equal(updatedId, "request-1");
  assert.equal(updatedData?.status, "atendiendo");
  assert.ok(updatedData?.updatedAt instanceof Date);
  await assert.rejects(
    () => updateSupportStatus("request-1", "otro" as unknown as "resuelto"),
    /estado/,
  );
});

test("propaga errores de Firestore al consultar o registrar", async () => {
  queryError = new Error("Firestore no disponible");

  await assert.rejects(
    () => registerSupportRequest(input),
    /Firestore no disponible/,
  );

  queryError = null;
  addError = new Error("No se pudo escribir");
  await assert.rejects(
    () => registerSupportRequest(input),
    /No se pudo escribir/,
  );
});
