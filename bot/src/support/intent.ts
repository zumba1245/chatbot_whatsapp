import type { SupportReason } from "./types.js";

const ORDER_TERMS =
  "pedidos?|ordenes?|compras?|envios?|entregas?|paquetes?";

const ORDER_PROBLEM_TERMS =
  "problemas?|inconvenientes?|incidentes?|errores?|fallas?|retrasos?|retrasad[oa]s?|demorad[oa]s?|defectuos[oa]s?|incomplet[oa]s?|equivocad[oa]s?|reclamos?|quejas?";

const ORDER_PROBLEM_PATTERNS = [
  new RegExp(
    `\\b(?:${ORDER_PROBLEM_TERMS})\\b.{0,60}\\b(?:${ORDER_TERMS})\\b`,
  ),
  new RegExp(
    `\\b(?:${ORDER_TERMS})\\b.{0,60}\\b(?:${ORDER_PROBLEM_TERMS})\\b`,
  ),
  new RegExp(
    `\\b(?:${ORDER_TERMS})\\b.{0,50}\\bno (?:ha |he |me )?(?:llegado|llego|recibido)\\b`,
  ),
  new RegExp(
    `\\bno (?:ha |he |me )?(?:llegado|llego|recibido)\\b.{0,50}\\b(?:${ORDER_TERMS})\\b`,
  ),
  new RegExp(
    `\\b(?:${ORDER_TERMS})\\b.{0,50}\\b(?:cancelar|cancelad[oa]|devuelto|equivocad[oa])\\b`,
  ),
  new RegExp(
    `\\b(?:cancelar|cancelad[oa]|devuelto|equivocad[oa])\\b.{0,50}\\b(?:${ORDER_TERMS})\\b`,
  ),
  new RegExp(
    `\\b(?:necesito|requiero|quiero)\\b.{0,20}\\b(?:ayuda|asistencia|soporte)\\b.{0,50}\\b(?:${ORDER_TERMS})\\b`,
  ),
];

const UNSATISFACTION_PATTERN =
  /\b(no (?:estoy|quede|quedo) (?:satisfech[oa]|content[oa]|conforme)|insatisfech[oa]|mala (?:atencion|experiencia|respuesta)|pesima (?:atencion|experiencia|respuesta)|(?:atencion|experiencia|respuesta) (?:fue|es|ha sido) (?:mala|pesima|terrible|horrible)|no me (?:gusto|sirvio|convence)|estoy (?:molest[oa]|enojad[oa])|quiero (?:poner )?(?:una )?queja|quejas?|reclamos?)\b/;

const HUMAN_REQUEST_PATTERN =
  /\b(asesor(?:a|es)?|agente humano|agente de soporte|persona real|representante|ejecutivo|especialista humano|atencion humana|soporte humano|hablar con (?:alguien|una persona|un humano|un asesor)|comunicarme con (?:alguien|una persona|un asesor)|no quiero (?:hablar|ser atendido) (?:con|por) (?:un )?(?:bot|robot|asistente))\b/;

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function detectSupportReason(text: string): SupportReason | null {
  const normalized = normalizeText(text);

  if (ORDER_PROBLEM_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return "problema_pedido";
  }

  if (UNSATISFACTION_PATTERN.test(normalized)) {
    return "insatisfaccion";
  }

  if (HUMAN_REQUEST_PATTERN.test(normalized)) {
    return "solicitud_asesor";
  }

  return null;
}

export function needsHumanSupport(text: string): boolean {
  return detectSupportReason(text) !== null;
}
