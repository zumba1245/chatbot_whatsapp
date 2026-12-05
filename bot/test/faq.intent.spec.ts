import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FAQ_NOT_FOUND_REPLY,
  FAQ_UNAVAILABLE_REPLY,
  formatFaqsForAi,
} from "../src/faq/context.js";
import { detectFaqTopics, hasFaqIntent } from "../src/faq/intent.js";
import type { Faq } from "../src/faq/types.js";

const faqs: Faq[] = [
  {
    id: "horario",
    question: "¿Cuál es el horario de atención?",
    answer: "Atendemos de lunes a viernes.",
    keywords: ["horario", "atencion"],
    category: "Horarios",
    active: true,
  },
  {
    id: "pagos",
    question: "¿Qué métodos de pago aceptan?",
    answer: "Aceptamos los métodos publicados.",
    keywords: ["pago", "tarjeta"],
    category: "Pagos",
    active: true,
  },
];

test("detecta las seis áreas de preguntas frecuentes", () => {
  assert.deepEqual(detectFaqTopics("¿Cuál es el horario de atención?"), [
    "horarios",
  ]);
  assert.deepEqual(detectFaqTopics("¿Qué métodos de pago aceptan?"), [
    "pagos",
  ]);
  assert.deepEqual(detectFaqTopics("¿Hacen envíos a domicilio?"), ["envios"]);
  assert.deepEqual(detectFaqTopics("¿Cuánto tarda en llegar?"), ["envios"]);
  assert.deepEqual(detectFaqTopics("¿Tienen garantía?"), ["garantias"]);
  assert.deepEqual(detectFaqTopics("¿Puedo devolver un producto?"), [
    "devoluciones",
  ]);
  assert.deepEqual(detectFaqTopics("¿Puedo cambiar un producto?"), [
    "devoluciones",
  ]);
  assert.deepEqual(detectFaqTopics("¿Cómo los contacto?"), ["contacto"]);
});

test("detecta consultas que combinan varias áreas", () => {
  const topics = detectFaqTopics(
    "¿Cuál es el horario y aceptan pagos con tarjeta?",
  );

  assert.deepEqual(topics, ["horarios", "pagos"]);
});

test("no detecta FAQ en mensajes no relacionados", () => {
  assert.equal(hasFaqIntent("Hola, necesito ayuda"), false);
  assert.equal(hasFaqIntent("¿Cuánto cuesta la laptop?"), false);
  assert.equal(hasFaqIntent("Mi mouse no funciona"), false);
});

test("formatea las respuestas registradas para Gemini", () => {
  const context = formatFaqsForAi(faqs);

  assert.match(context, /Categoría: Horarios/);
  assert.match(context, /Pregunta: ¿Cuál es el horario de atención\?/);
  assert.match(context, /Respuesta: Atendemos de lunes a viernes\./);
  assert.match(context, /Categoría: Pagos/);
});

test("los fallbacks de FAQ recomiendan atención humana", () => {
  assert.match(FAQ_NOT_FOUND_REPLY, /No encontré una respuesta registrada/);
  assert.match(FAQ_NOT_FOUND_REPLY, /asesor humano/);
  assert.match(FAQ_UNAVAILABLE_REPLY, /No puedo confirmar/);
  assert.match(FAQ_UNAVAILABLE_REPLY, /asesor humano/);
});
