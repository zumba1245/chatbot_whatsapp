import assert from "node:assert/strict";
import { test } from "node:test";
import {
  detectSupportReason,
  needsHumanSupport,
} from "../src/support/intent.js";

test("detecta solicitudes explícitas de atención humana", () => {
  assert.equal(
    detectSupportReason("Quiero hablar con un asesor"),
    "solicitud_asesor",
  );
  assert.equal(
    detectSupportReason("Necesito atención humana"),
    "solicitud_asesor",
  );
  assert.equal(
    detectSupportReason("Quiero que me atienda un representante"),
    "solicitud_asesor",
  );
  assert.equal(
    detectSupportReason("No quiero hablar con un bot, quiero una persona real"),
    "solicitud_asesor",
  );
});

test("detecta problemas con pedidos, envíos o compras", () => {
  assert.equal(
    detectSupportReason("Tengo un problema con mi pedido"),
    "problema_pedido",
  );
  assert.equal(
    detectSupportReason("Mi pedido no ha llegado"),
    "problema_pedido",
  );
  assert.equal(
    detectSupportReason("No he recibido mi compra"),
    "problema_pedido",
  );
  assert.equal(
    detectSupportReason("Necesito ayuda con mi pedido"),
    "problema_pedido",
  );
  assert.equal(
    detectSupportReason("Quiero cancelar mi pedido"),
    "problema_pedido",
  );
});

test("detecta insatisfacción o quejas", () => {
  assert.equal(
    detectSupportReason("No estoy satisfecho con la respuesta"),
    "insatisfaccion",
  );
  assert.equal(
    detectSupportReason("Quiero poner una queja"),
    "insatisfaccion",
  );
  assert.equal(
    detectSupportReason("La atención fue pésima"),
    "insatisfaccion",
  );
});

test("no deriva consultas normales de catálogo, FAQ o conversación", () => {
  assert.equal(detectSupportReason("¿Cuánto cuesta la laptop?"), null);
  assert.equal(detectSupportReason("¿Cuál es el horario de atención?"), null);
  assert.equal(detectSupportReason("Hola, necesito ayuda con mi cuenta"), null);
  assert.equal(needsHumanSupport("¿Realizan envíos a domicilio?"), false);
  assert.equal(needsHumanSupport("Necesito un asesor"), true);
});
