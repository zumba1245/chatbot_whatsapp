import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { getDb } from "../firebase/admin.js";
import { normalizeText, tokenizeText } from "./text.js";
import type { Faq, NewFaq } from "./types.js";

const COLLECTION = "faqs";

export async function getActiveFaqs(
  db: Firestore = getDb(),
): Promise<Faq[]> {
  const snapshot = await db
    .collection(COLLECTION)
    .where("active", "==", true)
    .get();

  return snapshot.docs
    .map((doc) => parseFaq(doc.id, doc.data()))
    .filter((faq): faq is Faq => faq !== null)
    .sort(
      (a, b) =>
        a.category.localeCompare(b.category, "es") ||
        a.question.localeCompare(b.question, "es"),
    );
}

export async function findActiveFaqsByKeywords(
  keywords: string | string[],
  db: Firestore = getDb(),
): Promise<Faq[]> {
  const values = Array.isArray(keywords)
    ? keywords.flatMap((keyword) => tokenizeText(keyword))
    : tokenizeText(keywords);
  const terms = [...new Set(values)];

  if (terms.length === 0) {
    return [];
  }

  const faqs = await getActiveFaqs(db);

  return faqs.filter((faq) => {
    const searchable = normalizeText(
      [faq.question, faq.answer, faq.category, ...faq.keywords].join(" "),
    );

    return terms.some((term) => searchable.includes(term));
  });
}

export async function findActiveFaqsByCategory(
  category: string,
  db: Firestore = getDb(),
): Promise<Faq[]> {
  const normalizedCategory = normalizeText(category);

  if (!normalizedCategory) {
    return [];
  }

  const faqs = await getActiveFaqs(db);
  return faqs.filter(
    (faq) => normalizeText(faq.category) === normalizedCategory,
  );
}

export async function createFaq(
  faq: NewFaq,
  db: Firestore = getDb(),
): Promise<string> {
  validateFaq(faq);

  const seenKeywords = new Set<string>();
  const keywords = faq.keywords
    .map((keyword) => keyword.trim())
    .filter((keyword) => {
      const normalized = normalizeText(keyword);

      if (!normalized || seenKeywords.has(normalized)) {
        return false;
      }

      seenKeywords.add(normalized);
      return true;
    });

  const doc = await db.collection(COLLECTION).add({
    question: faq.question.trim(),
    answer: faq.answer.trim(),
    keywords,
    category: faq.category.trim(),
    active: faq.active,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  return doc.id;
}

export function validateFaq(faq: NewFaq): void {
  if (typeof faq.question !== "string" || !faq.question.trim()) {
    throw new Error("La pregunta es obligatoria");
  }

  if (typeof faq.answer !== "string" || !faq.answer.trim()) {
    throw new Error("La respuesta es obligatoria");
  }

  if (!Array.isArray(faq.keywords) || !faq.keywords.every((keyword) => typeof keyword === "string")) {
    throw new Error("Las palabras clave deben ser una lista de textos");
  }

  if (typeof faq.category !== "string" || !faq.category.trim()) {
    throw new Error("La categoría es obligatoria");
  }

  if (typeof faq.active !== "boolean") {
    throw new Error("El estado activo debe ser booleano");
  }
}

function parseFaq(id: string, data: DocumentData): Faq | null {
  if (
    typeof data.question !== "string" ||
    typeof data.answer !== "string" ||
    typeof data.category !== "string" ||
    typeof data.active !== "boolean"
  ) {
    return null;
  }

  const keywords = Array.isArray(data.keywords)
    ? data.keywords.filter(
        (keyword): keyword is string => typeof keyword === "string",
      )
    : [];

  const faq: Faq = {
    id,
    question: data.question.trim(),
    answer: data.answer.trim(),
    keywords,
    category: data.category.trim(),
    active: data.active,
  };

  try {
    validateFaq(faq);
  } catch {
    return null;
  }

  return faq;
}
