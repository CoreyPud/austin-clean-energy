import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  POLICY_CHAT_STORAGE_KEY,
  createEmptyThread,
  deriveThreadTitle,
  getMessageText,
  loadOrBootstrapPolicyThreads,
  makeTextMessage,
  savePolicyThreads,
  updateThreadMessages,
} from "./policy-chat-store.ts";

function makeMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => Array.from(map.keys())[index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };
}

describe("policy-chat-store", () => {
  it("bootstraps one initial thread idempotently without creating duplicates on repeated calls", () => {
    const storage = makeMemoryStorage();
    const first = loadOrBootstrapPolicyThreads(storage);
    const second = loadOrBootstrapPolicyThreads(storage);

    assert.equal(first.length, 1);
    assert.equal(second.length, 1);
    assert.equal(second[0]?.id, first[0]?.id);
    assert.ok(storage.getItem(POLICY_CHAT_STORAGE_KEY));
  });

  it("persists messages per thread and derives thread title from the first user prompt", () => {
    const storage = makeMemoryStorage();
    const t1 = createEmptyThread("2026-11-29T10:00:00.000Z");
    const t2 = createEmptyThread("2026-11-29T10:01:00.000Z");
    savePolicyThreads([t1, t2], storage);

    const u1 = makeTextMessage("user", "How many schools are modeled in the savings?");
    const a1 = makeTextMessage("assistant", "Initiative #4 models ~1,200 Texas ISDs.");
    const updated = updateThreadMessages([t1, t2], t1.id, [u1, a1], "2026-11-29T10:05:00.000Z");
    savePolicyThreads(updated, storage);

    const reloaded = loadOrBootstrapPolicyThreads(storage);
    const reloadedT1 = reloaded.find((t) => t.id === t1.id);
    const reloadedT2 = reloaded.find((t) => t.id === t2.id);

    assert.equal(reloadedT1?.title, "How many schools are modeled in the savings?");
    assert.equal(reloadedT1?.messages.length, 2);
    assert.equal(getMessageText(reloadedT1!.messages[1]!), "Initiative #4 models ~1,200 Texas ISDs.");
    assert.equal(reloadedT2?.messages.length, 0);
  });

  it("truncates long titles cleanly", () => {
    const title = deriveThreadTitle("What are the top three initiatives by Return on Effort and how do they compare to VPP rules?");
    assert.ok(title.length <= 52);
    assert.ok(title.endsWith("..."));
  });
});