
import { isFirebaseEnabled } from "../firebase/admin.js";
import * as firestoreStore from "./firestore.js";
import * as memoryStore from "./memory.js";
import type {
  ConversationChannel,
  UserSession,
} from "./types.js";

const store = isFirebaseEnabled() ? firestoreStore : memoryStore;

export type { UserSession, ConversationChannel } from "./types.js";

export {
  touchSession,
  expireSessionIfIdle,
  formatSessionExpiredMessage,
  checkSessionIdle,
} from "./expiry.js";

export function createConversationId(
  channel: ConversationChannel,
  clientId: string,
): string {
  return channel === "whatsapp" ? clientId : `web:${clientId}`;
}

export const getSessionForChat = (
  chatId: string,
  channel: ConversationChannel = "whatsapp",
): Promise<UserSession> => {
  const conversationId = createConversationId(channel, chatId);
  return store.getSession(conversationId, channel);
};

export const saveSession = (session: UserSession): Promise<void> =>
  store.saveSession(session);

export const resetSession = (
  chatId: string,
  channel: ConversationChannel = "whatsapp",
): Promise<UserSession> => {
  const conversationId = createConversationId(channel, chatId);
  return store.resetSession(conversationId, channel);
};
