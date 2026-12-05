
import type { ConversationChannel } from "./types.js";

export async function resolveSessionChatId(
  clientId: string,
  channel: ConversationChannel = "whatsapp",
): Promise<string> {
  if (channel === "whatsapp") {
    return clientId;
  }

  return `web:${clientId}`;
}
