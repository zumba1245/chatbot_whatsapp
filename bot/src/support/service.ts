import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { getDb } from "../firebase/admin.js";
import type {
  CreateSupportRequestInput,
  SupportChannel,
  SupportReason,
  SupportRequest,
  SupportStatus,
} from "./types.js";

const COLLECTION = "supportRequests";

const VALID_STATUSES: SupportStatus[] = [
  "pendiente",
  "atendiendo",
  "resuelto",
];

const VALID_REASONS: SupportReason[] = [
  "solicitud_asesor",
  "problema_pedido",
  "insatisfaccion",
  "sin_informacion",
];

const OPEN_STATUSES: SupportStatus[] = ["pendiente", "atendiendo"];

export interface RegisterSupportResult {
  request: SupportRequest;
  created: boolean;
}

export async function registerSupportRequest(
  input: CreateSupportRequestInput,
  db: Firestore = getDb(),
): Promise<RegisterSupportResult> {
  validateSupportRequestInput(input);

  const existing = await findOpenSupportRequest(input.chatId, db);

  if (existing) {
    return { request: existing, created: false };
  }

  const now = new Date();
  const data = {
    chatId: input.chatId.trim(),
    channel: input.channel,
    message: input.message.trim(),
    reason: input.reason,
    status: "pendiente" as const,
    createdAt: now,
    updatedAt: now,
  };

  const doc = await db.collection(COLLECTION).add(data);

  return {
    request: {
      id: doc.id,
      ...data,
    },
    created: true,
  };
}

export async function findOpenSupportRequest(
  chatId: string,
  db: Firestore = getDb(),
): Promise<SupportRequest | null> {
  const normalizedChatId = chatId.trim();

  if (!normalizedChatId) {
    return null;
  }

  const snapshot = await db
    .collection(COLLECTION)
    .where("chatId", "==", normalizedChatId)
    .get();

  return (
    snapshot.docs
      .map((doc) => parseSupportRequest(doc.id, doc.data()))
      .filter(
        (request): request is SupportRequest =>
          request !== null && OPEN_STATUSES.includes(request.status),
      )
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0] ?? null
  );
}

export async function updateSupportStatus(
  id: string,
  status: SupportStatus,
  db: Firestore = getDb(),
): Promise<void> {
  if (!id.trim()) {
    throw new Error("El ID de la solicitud es obligatorio");
  }

  if (!VALID_STATUSES.includes(status)) {
    throw new Error("El estado de la solicitud no es válido");
  }

  await db.collection(COLLECTION).doc(id).update({
    status,
    updatedAt: new Date(),
  });
}

export function validateSupportRequestInput(
  input: CreateSupportRequestInput,
): void {
  if (typeof input.chatId !== "string" || !input.chatId.trim()) {
    throw new Error("El identificador del chat es obligatorio");
  }

  if (input.channel !== "whatsapp" && input.channel !== "web") {
    throw new Error("El canal de atención no es válido");
  }

  if (typeof input.message !== "string" || !input.message.trim()) {
    throw new Error("El mensaje del cliente es obligatorio");
  }

  if (!VALID_REASONS.includes(input.reason)) {
    throw new Error("El motivo de derivación no es válido");
  }
}

function parseSupportRequest(
  id: string,
  data: DocumentData,
): SupportRequest | null {
  if (
    typeof data.chatId !== "string" ||
    typeof data.channel !== "string" ||
    typeof data.message !== "string" ||
    typeof data.reason !== "string" ||
    typeof data.status !== "string"
  ) {
    return null;
  }

  const channel = data.channel as SupportChannel;
  const reason = data.reason as SupportReason;
  const status = data.status as SupportStatus;
  const createdAt = parseDate(data.createdAt);
  const updatedAt = parseDate(data.updatedAt);

  if (
    (channel !== "whatsapp" && channel !== "web") ||
    !VALID_REASONS.includes(reason) ||
    !VALID_STATUSES.includes(status) ||
    !createdAt ||
    !updatedAt
  ) {
    return null;
  }

  return {
    id,
    chatId: data.chatId.trim(),
    channel,
    message: data.message.trim(),
    reason,
    status,
    createdAt,
    updatedAt,
  };
}

function parseDate(value: unknown): Date | null {
  if (value instanceof Date) {
    return value;
  }

  if (
    typeof value === "object" &&
    value !== null &&
    "toDate" in value &&
    typeof value.toDate === "function"
  ) {
    return value.toDate();
  }

  return null;
}
