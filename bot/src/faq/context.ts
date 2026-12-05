import type { Faq } from "./types.js";

export const FAQ_NOT_FOUND_REPLY =
  "No encontré una respuesta registrada para esa consulta. Para no darte información incorrecta, te recomiendo contactar con un asesor humano.";

export const FAQ_UNAVAILABLE_REPLY =
  "No puedo confirmar la información solicitada en este momento porque no fue posible consultar nuestras preguntas frecuentes. Para no darte datos incorrectos, te recomiendo contactar con un asesor humano.";

export function formatFaqsForAi(faqs: Faq[]): string {
  return faqs
    .map((faq, index) =>
      [
        `${index + 1}. Categoría: ${faq.category}`,
        `Pregunta: ${faq.question}`,
        `Respuesta: ${faq.answer}`,
      ].join("\n"),
    )
    .join("\n\n");
}
