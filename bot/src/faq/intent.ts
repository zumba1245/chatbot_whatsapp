import { normalizeText } from "./text.js";

export type FaqTopic =
  | "horarios"
  | "pagos"
  | "envios"
  | "garantias"
  | "devoluciones"
  | "contacto";

const TOPIC_PATTERNS: Record<FaqTopic, RegExp> = {
  horarios:
    /\b(horarios?|horas? de atencion|a que hora|atienden|abren|cierran|abierto|cerrado|dias? de atencion)\b/,
  pagos:
    /\b(pagos?|pagar|metodos? de pago|tarjetas?|efectivo|transferencias?|nequi|daviplata|paypal|credito|debito|cuotas?|financiacion|facturas?|facturacion)\b/,
  envios:
    /\b(envios?|enviar|entregas?|entregar|domicilios?|despachos?|paqueteria|mensajeria|cobertura|reparto|llega|llegan|llegar|demoras?|tarda|tardan)\b/,
  garantias:
    /\b(garantias?|garantizado|defectos?|defectuosos?|fallas?)\b/,
  devoluciones:
    /\b(devoluciones?|devolver|reembolsos?|retracto|cambios?|cambiar|cancelaciones?|cancelar)\b/,
  contacto:
    /\b(contactos?|contactar|telefonos?|celulares?|numeros? de contacto|correos?|emails?|whatsapp|direcciones?|ubicacion|ubicados?|asesores?|soporte|atencion al cliente|hablar con (?:alguien|una persona|un asesor)|humano|reclamos?|quejas?|donde (?:estan|queda|quedan|se encuentran|los encuentro))\b/,
};

export function detectFaqTopics(text: string): FaqTopic[] {
  const normalized = normalizeText(text);

  return (Object.keys(TOPIC_PATTERNS) as FaqTopic[]).filter((topic) =>
    TOPIC_PATTERNS[topic].test(normalized),
  );
}

export function hasFaqIntent(text: string): boolean {
  return detectFaqTopics(text).length > 0;
}
