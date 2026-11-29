import type { UIMessage } from "ai";

export const POLICY_CHAT_STORAGE_KEY = "texas-climate-policy.chat-threads.v1";

export interface PolicyChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: UIMessage[];
}

export function createThreadId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().slice(0, 12);
  }
  return `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createEmptyThread(now = new Date().toISOString()): PolicyChatThread {
  return {
    id: createThreadId(),
    title: "New policy chat",
    updatedAt: now,
    messages: [],
  };
}

export function getMessageText(message: UIMessage): string {
  if (!Array.isArray(message.parts)) return "";
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("");
}

export function makeTextMessage(role: "user" | "assistant", text: string, id?: string): UIMessage {
  return {
    id: id ?? `msg-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    role,
    parts: [{ type: "text", text }],
  };
}

export function deriveThreadTitle(firstUserText: string): string {
  const cleaned = firstUserText.replace(/\s+/g, " ").trim();
  if (!cleaned) return "New policy chat";
  return cleaned.length > 52 ? `${cleaned.slice(0, 49).trimEnd()}...` : cleaned;
}

function isValidThread(raw: unknown): raw is PolicyChatThread {
  if (!raw || typeof raw !== "object") return false;
  const t = raw as Partial<PolicyChatThread>;
  return (
    typeof t.id === "string" &&
    t.id.length > 0 &&
    typeof t.title === "string" &&
    typeof t.updatedAt === "string" &&
    Array.isArray(t.messages)
  );
}

export function savePolicyThreads(threads: PolicyChatThread[], storage?: Storage): void {
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return;
  try {
    store.setItem(POLICY_CHAT_STORAGE_KEY, JSON.stringify(threads));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

/**
 * Idempotent client-safe bootstrap: reads existing threads from localStorage,
 * creates a single initial thread only when none exist, and persists it immediately.
 */
export function loadOrBootstrapPolicyThreads(storage?: Storage): PolicyChatThread[] {
  const store = storage ?? (typeof window !== "undefined" ? window.localStorage : undefined);
  if (!store) return [createEmptyThread()];

  try {
    const raw = store.getItem(POLICY_CHAT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter(isValidThread);
        if (valid.length > 0) return valid;
      }
    }
  } catch {
    // Fall through to bootstrap
  }

  const initial = [createEmptyThread()];
  savePolicyThreads(initial, store);
  return initial;
}

export function updateThreadMessages(
  threads: PolicyChatThread[],
  threadId: string,
  messages: UIMessage[],
  now = new Date().toISOString()
): PolicyChatThread[] {
  const firstUser = messages.find((m) => m.role === "user");
  const derivedTitle = firstUser ? deriveThreadTitle(getMessageText(firstUser)) : "New policy chat";

  return threads.map((t) =>
    t.id === threadId
      ? {
          ...t,
          title: t.messages.length === 0 && firstUser ? derivedTitle : t.title === "New policy chat" && firstUser ? derivedTitle : t.title,
          updatedAt: now,
          messages,
        }
      : t
  );
}