
import type { AiMessage } from "../ai/types.js";

export type ConversationChannel = "whatsapp" | "web";

export interface UserSession {
  chatId: string;
  channel: ConversationChannel;
  whatsappName?: string;
  history: AiMessage[];
  lastActivityAt?: number;
}

export function createEmptySession(
  chatId: string,
  channel: ConversationChannel = "whatsapp",
): UserSession {
  return {
    chatId,
    channel,
    history: [],
    lastActivityAt: Date.now(),
  };
}

