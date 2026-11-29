import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { UIMessage } from "ai";
import { ArrowLeft, Mail, Menu, MessageSquare, Plus, Trash2, X } from "lucide-react";
import policyChatEmblem from "@/assets/policy-chat-emblem.png";
import { Button } from "@/components/ui/button";
import {
  createEmptyThread,
  loadOrBootstrapPolicyThreads,
  savePolicyThreads,
  updateThreadMessages,
  type PolicyChatThread,
} from "./policy-chat-store";
import { PolicyChatWindow } from "./PolicyChatWindow";
import { PolicyChatEmailDialog } from "./PolicyChatEmailDialog";

export default function PolicyChat() {
  const { threadId } = useParams<{ threadId?: string }>();
  const navigate = useNavigate();

  const [threads, setThreads] = useState<PolicyChatThread[]>(() => loadOrBootstrapPolicyThreads());
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);

  const activeThread = useMemo(() => {
    if (!threadId) return threads[0];
    return threads.find((t) => t.id === threadId) ?? threads[0];
  }, [threadId, threads]);

  useEffect(() => {
    if (!activeThread) return;
    if (threadId !== activeThread.id) {
      navigate(`/texas-climate-policy/chat/${activeThread.id}`, { replace: true });
    }
  }, [activeThread, navigate, threadId]);

  const handleNewThread = useCallback(() => {
    const next = createEmptyThread();
    setThreads((prev) => {
      const updated = [next, ...prev];
      savePolicyThreads(updated);
      return updated;
    });
    setMobileMenuOpen(false);
    navigate(`/texas-climate-policy/chat/${next.id}`);
  }, [navigate]);

  const handleDeleteThread = useCallback(
    (idToDelete: string) => {
      let fallbackId = "";
      setThreads((prev) => {
        const remaining = prev.filter((t) => t.id !== idToDelete);
        const nextList = remaining.length > 0 ? remaining : [createEmptyThread()];
        fallbackId = nextList[0].id;
        savePolicyThreads(nextList);
        return nextList;
      });
      if (threadId === idToDelete && fallbackId) {
        navigate(`/texas-climate-policy/chat/${fallbackId}`, { replace: true });
      }
    },
    [navigate, threadId]
  );

  const handleMessagesChange = useCallback((id: string, nextMessages: UIMessage[]) => {
    setThreads((prev) => {
      const updated = updateThreadMessages(prev, id, nextMessages);
      savePolicyThreads(updated);
      return updated;
    });
  }, []);

  const renderThreadList = () => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-3 py-3">
        <div className="flex items-center gap-2">
          <img
            src={policyChatEmblem}
            alt="Texas Climate Policy Chat"
            width={28}
            height={28}
            className="h-7 w-7 object-contain"
          />
          <span className="text-sm font-semibold text-foreground">Policy Chats</span>
        </div>
        <Button type="button" size="sm" variant="outline" onClick={handleNewThread} className="gap-1">
          <Plus className="h-3.5 w-3.5" />
          New
        </Button>
      </div>
      <div className="flex-1 space-y-1 overflow-y-auto p-2" role="list" aria-label="Saved conversations">
        {threads.map((item) => {
          const isActive = item.id === activeThread?.id;
          return (
            <div
              key={item.id}
              role="listitem"
              className={`group flex items-center gap-1 rounded-md border transition ${
                isActive
                  ? "border-primary/40 bg-primary/10 text-foreground"
                  : "border-transparent text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(`/texas-climate-policy/chat/${item.id}`);
                }}
                className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2 text-left text-sm"
              >
                <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span className="truncate font-medium">{item.title}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDeleteThread(item.id)}
                aria-label={`Delete ${item.title}`}
                className="mr-1 rounded p-1.5 text-muted-foreground opacity-70 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="border-t border-border p-3 text-xs text-muted-foreground">
        Saved in this browser. Use <strong>Email chat</strong> anytime to send yourself a copy.
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100dvh-64px)] min-h-[600px] bg-background text-foreground">
      <aside className="hidden w-72 shrink-0 border-r border-border bg-card/40 md:block">
        {renderThreadList()}
      </aside>

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-72 max-w-[82vw] border-r border-border bg-background shadow-xl">
            <div className="flex items-center justify-end border-b border-border px-3 py-2">
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close conversation list"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="h-[calc(100%-49px)]">{renderThreadList()}</div>
          </div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-foreground/20 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/30 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              size="icon-sm"
              variant="outline"
              className="md:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open conversations"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <Link
              to="/texas-climate-policy"
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Back to Policy Dashboard</span>
              <span className="sm:hidden">Dashboard</span>
            </Link>
            <span className="text-border">/</span>
            <h1 className="truncate text-sm font-semibold text-foreground">
              {activeThread?.title || "Texas Climate Policy Chat"}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEmailDialogOpen(true)}
              disabled={!activeThread || activeThread.messages.length === 0}
              className="gap-1.5"
            >
              <Mail className="h-3.5 w-3.5" />
              Email chat
            </Button>
          </div>
        </header>

        {activeThread && (
          <PolicyChatWindow
            key={activeThread.id}
            thread={activeThread}
            onMessagesChange={handleMessagesChange}
            pauseAutoFocus={emailDialogOpen}
          />
        )}
      </div>

      {activeThread && (
        <PolicyChatEmailDialog
          open={emailDialogOpen}
          onOpenChange={setEmailDialogOpen}
          thread={activeThread}
        />
      )}
    </div>
  );
}