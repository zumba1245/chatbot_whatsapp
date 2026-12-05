import assert from "node:assert/strict";
import { mock, test } from "node:test";
import type { AiConfig } from "../src/ai/types.js";

let sentPrompt = "";

class FakeGoogleGenerativeAI {
  constructor(_apiKey: string) {}

  getGenerativeModel(_options: unknown) {
    return {
      startChat: (_options: unknown) => ({
        sendMessage: async (message: string) => {
          sentPrompt = message;
          return {
            response: {
              text: () =>
                "La laptop de demostración cuesta 2500 y hay 5 unidades disponibles.",
            },
          };
        },
      }),
    };
  }
}

mock.module("@google/generative-ai", {
  namedExports: {
    GoogleGenerativeAI: FakeGoogleGenerativeAI,
  },
});

const {
  buildSystemPrompt,
  buildUserPrompt,
  initAi,
  sendMessage,
} = await import("../src/ai/gemini.js");

const config: AiConfig = {
  apiKey: "test-key",
  model: "gemini-test",
  personalityPrompt: "Asistente de prueba",
  assistantName: "Asistente de InnovVentas",
  maxHistory: 20,
};

test("incluye las reglas de catálogo y FAQ en el prompt del sistema", () => {
  const prompt = buildSystemPrompt(config);

  assert.match(prompt, /INFORMACIÓN REAL DEL CATÁLOGO/);
  assert.match(prompt, /INFORMACIÓN REAL DE PREGUNTAS FRECUENTES/);
  assert.match(prompt, /No inventes información sobre productos, precios, stock/);
  assert.match(prompt, /No inventes horarios, direcciones, teléfonos/);
  assert.match(prompt, /no confirmes información comercial/);
});

test("solo envuelve el mensaje cuando existen datos del catálogo", () => {
  assert.equal(buildUserPrompt("Hola"), "Hola");

  const prompt = buildUserPrompt(
    "¿Cuánto cuesta la laptop?",
    "1. Laptop de demostración\nPrecio: 2500\nStock: 5 unidades",
  );

  assert.match(prompt, /INFORMACIÓN REAL DEL CATÁLOGO/);
  assert.match(prompt, /Laptop de demostración/);
  assert.match(prompt, /Precio: 2500/);
  assert.match(prompt, /Stock: 5 unidades/);
  assert.match(prompt, /Consulta del cliente:\n¿Cuánto cuesta la laptop\?/);
});

test("incluye las FAQ registradas en el prompt", () => {
  const prompt = buildUserPrompt(
    "¿Cuál es el horario de atención?",
    undefined,
    "1. Categoría: Horarios\nPregunta: ¿Cuál es el horario de atención?\nRespuesta: Atendemos de lunes a viernes.",
  );

  assert.match(prompt, /INFORMACIÓN REAL DE PREGUNTAS FRECUENTES/);
  assert.match(prompt, /Categoría: Horarios/);
  assert.match(prompt, /Atendemos de lunes a viernes/);
  assert.match(
    prompt,
    /Consulta del cliente:\n¿Cuál es el horario de atención\?/,
  );
});

test("combina catálogo y FAQ cuando la consulta necesita ambos", () => {
  const prompt = buildUserPrompt(
    "¿Tienen laptop y cuál es el horario de atención?",
    "1. Laptop de demostración\nPrecio: 2500\nStock: 5 unidades",
    "1. Categoría: Horarios\nPregunta: ¿Cuál es el horario de atención?\nRespuesta: Atendemos de lunes a viernes.",
  );

  assert.match(prompt, /INFORMACIÓN REAL DEL CATÁLOGO/);
  assert.match(prompt, /INFORMACIÓN REAL DE PREGUNTAS FRECUENTES/);
  assert.match(prompt, /Precio: 2500/);
  assert.match(prompt, /Atendemos de lunes a viernes/);
});

test("envía a Gemini los datos reales del catálogo y devuelve su respuesta", async () => {
  initAi(config);

  const reply = await sendMessage(
    "¿Cuánto cuesta la laptop?",
    [],
    "1. Laptop de demostración\nCategoría: Laptops\nPrecio: 2500\nStock: 5 unidades",
  );

  assert.equal(
    reply,
    "La laptop de demostración cuesta 2500 y hay 5 unidades disponibles.",
  );
  assert.match(sentPrompt, /INFORMACIÓN REAL DEL CATÁLOGO/);
  assert.match(sentPrompt, /Precio: 2500/);
  assert.match(sentPrompt, /Stock: 5 unidades/);
  assert.match(sentPrompt, /¿Cuánto cuesta la laptop\?/);
});

test("envía catálogo y FAQ juntos a Gemini", async () => {
  initAi(config);

  await sendMessage(
    "¿Tienen laptop y cuál es el horario de atención?",
    [],
    "1. Laptop de demostración\nPrecio: 2500\nStock: 5 unidades",
    "1. Categoría: Horarios\nPregunta: ¿Cuál es el horario de atención?\nRespuesta: Atendemos de lunes a viernes.",
  );

  assert.match(sentPrompt, /INFORMACIÓN REAL DEL CATÁLOGO/);
  assert.match(sentPrompt, /INFORMACIÓN REAL DE PREGUNTAS FRECUENTES/);
  assert.match(sentPrompt, /Precio: 2500/);
  assert.match(sentPrompt, /Atendemos de lunes a viernes/);
});
