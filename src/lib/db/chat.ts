import type { UIMessage } from "ai";
import { getDb } from "@/lib/db/logbook";
import type { ChatMessageRecord } from "@/lib/types";

/** Load persisted chat messages in chronological order. */
export async function loadChatMessages(): Promise<UIMessage[]> {
  const records = await getDb()
    .chatMessages.orderBy("createdAt")
    .toArray();
  return records.map((r) => r.message as UIMessage);
}

/** Replace the persisted conversation with the current message list. */
export async function saveChatMessages(messages: UIMessage[]): Promise<void> {
  const db = getDb();
  const base = Date.now();
  const records: ChatMessageRecord[] = messages.map((m, i) => ({
    id: m.id,
    role: m.role,
    createdAt: base + i,
    message: m,
  }));
  await db.transaction("rw", db.chatMessages, async () => {
    await db.chatMessages.clear();
    if (records.length) await db.chatMessages.bulkPut(records);
  });
}

/** Clear the persisted conversation (New chat). */
export async function clearChatMessages(): Promise<void> {
  await getDb().chatMessages.clear();
}
