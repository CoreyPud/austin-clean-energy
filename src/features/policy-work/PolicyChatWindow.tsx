import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatStatus, UIMessage } from "ai";
import { AlertCircle } from "lucide-react";
import policyChatEmblem from "@/assets/policy-chat-emblem.png";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
  type PromptInputMessage,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { getMessageText, makeTextMessage, type PolicyChatThread } from "./policy-chat-store";

const STARTER_PROMPTS = [
  "Is there a solar on schools initiative, or is it tied to BESS and VPP?",
  "How many schools are modeled in the savings?",
  "Which 3 initiatives have the highest Return on Effort (ROE) and why?",
  "What happens before the Dec 31, 2027 federal ITC cliff?",
];

interface PolicyChatWindowProps {
  thread: PolicyChatThread;
  onMessagesChange: (threadId: string, messages: UIMessage[]) => void;
  pauseAutoFocus?: boolean;
}

export function PolicyChatWindow({ thread, onMessagesChange, pauseAutoFocus = false }: PolicyChatWindowProps) {
  const [messages, setMessages] = useState<UIMessage[]>(thread.messages);
  const [inputValue, setInputValue] = useState("");
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const focusInput = useCallback(() => {
    if (pauseAutoFocus) return;
    requestAnimationFrame(() => {
      composerRef.current?.querySelector("textarea")?.focus();
    });
  }, [pauseAutoFocus]);

  useEffect(() => {
    focusInput();
    return () => {
      abortRef.current?.abort();
    };
  }, [focusInput]);

  const handleStop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("ready");
    focusInput();
  }, [focusInput]);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || status === "submitted" || status === "streaming") return;

      setErrorMessage(null);
      const userMsg = makeTextMessage("user", trimmed);
      const nextHistory = [...messages, userMsg];
      setMessages(nextHistory);
      onMessagesChange(thread.id, nextHistory);
      setInputValue("");
      setStatus("submitted");
      focusInput();

      const controller = new AbortController();
      abortRef.current = controller;

      const assistantId = `msg-a-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      let assistantText = "";

      try {
        const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"];
        const publishableKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        const response = await fetch(`${supabaseUrl}/functions/v1/policy-chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: publishableKey ?? "",
            Authorization: `Bearer ${publishableKey ?? ""}`,
          },
          body: JSON.stringify({
            messages: nextHistory.map((m) => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: getMessageText(m),
            })),
          }),
          signal: controller.signal,
        });

        if (!response.ok || !response.body) {
          const fallback = await response.json().catch(() => null);
          throw new Error(fallback?.error || "Unable to reach the policy assistant right now.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf("\n\n");
          while (boundary !== -1) {
            const chunk = buffer.slice(0, boundary).trim();
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf("\n\n");

            for (const line of chunk.split("\n")) {
              if (!line.startsWith("data:")) continue;
              const payloadStr = line.slice(5).trim();
              if (!payloadStr) continue;
              let payload: { type?: string; text?: string; message?: string };
              try {
                payload = JSON.parse(payloadStr);
              } catch {
                continue;
              }
              if (payload.type === "delta" && payload.text) {
                assistantText += payload.text;
                setStatus("streaming");
                const assistantMsg = makeTextMessage("assistant", assistantText, assistantId);
                setMessages([...nextHistory, assistantMsg]);
              } else if (payload.type === "error") {
                throw new Error(payload.message || "The response was interrupted.");
              }
            }
          }
        }

        if (assistantText.trim().length > 0) {
          const completed = [...nextHistory, makeTextMessage("assistant", assistantText, assistantId)];
          setMessages(completed);
          onMessagesChange(thread.id, completed);
        }
        setStatus("ready");
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          if (assistantText.trim().length > 0) {
            const partial = [...nextHistory, makeTextMessage("assistant", assistantText, assistantId)];
            setMessages(partial);
            onMessagesChange(thread.id, partial);
          }
          setStatus("ready");
        } else {
          const msg = err instanceof Error ? err.message : "Something went wrong. Please try again.";
          setErrorMessage(msg);
          setStatus("error");
        }
      } finally {
        abortRef.current = null;
        focusInput();
      }
    },
    [focusInput, messages, onMessagesChange, status, thread.id]
  );

  const handleSubmit = (message: PromptInputMessage) => {
    void sendPrompt(message.text);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Conversation className="min-h-0 flex-1">
        <ConversationContent className="mx-auto w-full max-w-3xl gap-6 px-4 py-6">
          {messages.length === 0 ? (
            <ConversationEmptyState className="py-10">
              <img
                src={policyChatEmblem}
                alt="Texas Climate Policy Assistant"
                width={64}
                height={64}
                className="h-16 w-16 object-contain"
              />
              <div className="space-y-1.5">
                <h2 className="text-xl font-semibold text-foreground">Ask the 2027 Texas Climate Strategy</h2>
                <p className="mx-auto max-w-md text-sm text-muted-foreground">
                  Explore all 17 initiatives, 68 campaign tasks, 50 vetted partners, and v2.6 financial and emissions assumptions.
                </p>
              </div>
              <div className="mt-4 grid w-full max-w-2xl grid-cols-1 gap-2 sm:grid-cols-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendPrompt(prompt)}
                    className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-left text-sm text-foreground transition hover:border-primary/50 hover:bg-muted/50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            <>
              {messages.map((message) => (
                <Message key={message.id} from={message.role}>
                  <MessageContent
                    className={
                      message.role === "user"
                        ? "group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground"
                        : "group-[.is-assistant]:bg-transparent group-[.is-assistant]:px-0 group-[.is-assistant]:text-foreground"
                    }
                  >
                    {message.parts.map((part, idx) =>
                      part.type === "text" ? (
                        message.role === "assistant" ? (
                          <MessageResponse key={`${message.id}-${idx}`}>{part.text}</MessageResponse>
                        ) : (
                          <p key={`${message.id}-${idx}`} className="whitespace-pre-wrap leading-relaxed">
                            {part.text}
                          </p>
                        )
                      ) : null
                    )}
                  </MessageContent>
                </Message>
              ))}
              {status === "submitted" && (
                <Message from="assistant">
                  <MessageContent className="group-[.is-assistant]:bg-transparent group-[.is-assistant]:px-0">
                    <Shimmer className="text-sm">Analyzing Texas policy data...</Shimmer>
                  </MessageContent>
                </Message>
              )}
            </>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div ref={composerRef} className="border-t border-border bg-background px-4 py-3">
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {errorMessage && (
            <div className="flex items-center gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
          <PromptInput onSubmit={handleSubmit} className="rounded-xl border border-border bg-card shadow-sm">
            <PromptInputTextarea
              autoFocus={!pauseAutoFocus}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about initiatives, school savings, partners, milestones, or ROE..."
              aria-label="Ask about the Texas Climate Policy dataset"
              className="min-h-[48px] max-h-40 px-3.5 pt-3 text-sm"
            />
            <PromptInputFooter className="justify-between px-2.5 pb-2">
              <span className="text-[11px] text-muted-foreground">
                Grounded in v2.6 scenario inputs · not official forecasts
              </span>
              <PromptInputSubmit
                status={status}
                onStop={handleStop}
                disabled={(status === "ready" || status === "error") && inputValue.trim().length === 0}
              />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </div>
    </div>
  );
}