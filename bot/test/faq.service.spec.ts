import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import type { Firestore } from "firebase-admin/firestore";

interface FakeDoc {
  id: string;
  data: () => Record<string, unknown>;
}

let docs: FakeDoc[] = [];
let failure: Error | null = null;
let collectionName = "";
let whereArgs: unknown[] = [];
let addedData: Record<string, unknown> | null = null;

const fakeDb = {
  collection(name: string) {
    collectionName = name;

    return {
      where(...args: unknown[]) {
        whereArgs = args;

        return {
          get: async () => {
            if (failure) throw failure;
            return { docs };
          },
        };
      },
      add: async (data: Record<string, unknown>) => {
        addedData = data;
        return { id: "new-faq" };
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
  createFaq,
  findActiveFaqsByCategory,
  findActiveFaqsByKeywords,
  getActiveFaqs,
  validateFaq,
} = await import("../src/faq/service.js");

beforeEach(() => {
  docs = [];
  failure = null;
  collectionName = "";
  whereArgs = [];
  addedData = null;
});

function faqDoc(id: string, data: Record<string, unknown>): FakeDoc {
  return { id, data: () => data };
}

const faqs = [
  faqDoc("horario", {
    question: "¿Cuál es el horario de atención?",
    answer: "Atendemos de lunes a viernes.",
    keywords: ["horario", "atencion", "abren"],
    category: "Horarios",
    active: true,
  }),
  faqDoc("pagos", {
    question: "¿Qué métodos de pago aceptan?",
    answer: "Aceptamos los métodos publicados.",
    keywords: ["pago", "tarjeta", "efectivo"],
    category: "Pagos",
    active: true,
  }),
  faqDoc("envios", {
    question: "¿Realizan envíos a domicilio?",
    answer: "Consulta la cobertura de entrega.",
    keywords: ["envio", "entrega", "domicilio"],
    category: "Envíos",
    active: true,
  }),
  faqDoc("invalida", {
    question: "Documento inválido",
    answer: 123,
    keywords: ["invalido"],
    category: "Pruebas",
    active: true,
  }),
];

test("obtiene y normaliza preguntas frecuentes activas", async () => {
  docs = faqs;

  const result = await getActiveFaqs();

  assert.equal(collectionName, "faqs");
  assert.deepEqual(whereArgs, ["active", "==", true]);
  assert.deepEqual(
    result.map((faq) => faq.id),
    ["envios", "horario", "pagos"],
  );
  assert.deepEqual(result[1], {
    id: "horario",
    question: "¿Cuál es el horario de atención?",
    answer: "Atendemos de lunes a viernes.",
    keywords: ["horario", "atencion", "abren"],
    category: "Horarios",
    active: true,
  });
});

test("busca preguntas frecuentes por palabras clave", async () => {
  docs = faqs;

  const bySchedule = await findActiveFaqsByKeywords(
    "¿Cuál es el horario de atención?",
  );
  const byPayment = await findActiveFaqsByKeywords("puedo pagar con tarjeta");
  const byDelivery = await findActiveFaqsByKeywords("hacen envíos a domicilio");
  const missing = await findActiveFaqsByKeywords("¿Tienen garantía extendida?");
  const empty = await findActiveFaqsByKeywords("  ");

  assert.deepEqual(bySchedule.map((faq) => faq.id), ["horario"]);
  assert.deepEqual(byPayment.map((faq) => faq.id), ["pagos"]);
  assert.deepEqual(byDelivery.map((faq) => faq.id), ["envios"]);
  assert.deepEqual(missing, []);
  assert.deepEqual(empty, []);
});

test("filtra preguntas frecuentes por categoría", async () => {
  docs = faqs;

  const byCategory = await findActiveFaqsByCategory("ENVÍOS");
  const emptyCategory = await findActiveFaqsByCategory("  ");

  assert.deepEqual(byCategory.map((faq) => faq.id), ["envios"]);
  assert.deepEqual(emptyCategory, []);
});

test("valida las preguntas frecuentes antes de crearlas", () => {
  const base = {
    question: "¿Pregunta?",
    answer: "Respuesta.",
    keywords: ["prueba"],
    category: "Pruebas",
    active: true,
  };

  assert.throws(
    () => validateFaq({ ...base, question: " " }),
    /pregunta/,
  );
  assert.throws(
    () => validateFaq({ ...base, answer: " " }),
    /respuesta/,
  );
  assert.throws(
    () => validateFaq({ ...base, category: "" }),
    /categoría/,
  );
  assert.throws(
    () =>
      validateFaq({
        ...base,
        keywords: "prueba" as unknown as string[],
      }),
    /palabras clave/,
  );
});

test("crea una pregunta frecuente con campos normalizados", async () => {
  const id = await createFaq({
    question: "  ¿Pregunta de prueba?  ",
    answer: "  Respuesta de prueba.  ",
    keywords: [" Prueba ", "prueba", "  ", "Otra"],
    category: "  Pruebas  ",
    active: true,
  });

  assert.equal(id, "new-faq");
  assert.equal(addedData?.question, "¿Pregunta de prueba?");
  assert.equal(addedData?.answer, "Respuesta de prueba.");
  assert.deepEqual(addedData?.keywords, ["Prueba", "Otra"]);
  assert.equal(addedData?.category, "Pruebas");
  assert.equal(addedData?.active, true);
  assert.ok(addedData?.createdAt instanceof Date);
  assert.ok(addedData?.updatedAt instanceof Date);
});

test("propaga el error cuando Firestore no está disponible", async () => {
  failure = new Error("Firestore no disponible");

  await assert.rejects(
    () => getActiveFaqs(),
    /Firestore no disponible/,
  );
  await assert.rejects(
    () => findActiveFaqsByKeywords("horario"),
    /Firestore no disponible/,
  );
});
