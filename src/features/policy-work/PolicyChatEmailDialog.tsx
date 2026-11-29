import { useState } from "react";
import { Mail, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getMessageText, type PolicyChatThread } from "./policy-chat-store";

interface PolicyChatEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  thread: PolicyChatThread;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function PolicyChatEmailDialog({ open, onOpenChange, thread }: PolicyChatEmailDialogProps) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setError(null);
      setSentTo(null);
    }
    onOpenChange(next);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!EMAIL_PATTERN.test(trimmed)) {
      setError("Please enter a valid email address.");
      return;
    }
    const turns = thread.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role as "user" | "assistant", content: getMessageText(m) }))
      .filter((t) => t.content.trim().length > 0);

    if (turns.length === 0) {
      setError("Ask at least one question before emailing the conversation.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setSentTo(null);

    try {
      const sentAt = new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
      const { error: invokeError } = await supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "policy-chat-transcript",
          recipientEmail: trimmed,
          idempotencyKey: `policy-chat-${thread.id}-${Date.now()}`,
          templateData: {
            title: thread.title,
            sentAt,
            turns,
          },
        },
      });
      if (invokeError) {
        throw invokeError;
      }
      setSentTo(trimmed);
    } catch (err) {
      console.error("Failed to email policy chat transcript:", err);
      setError("We couldn't send that email right now. Please check the address and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-primary" />
            Email this conversation
          </DialogTitle>
          <DialogDescription>
            Send a clean copy of “{thread.title}” ({thread.messages.length} messages) to your inbox.
          </DialogDescription>
        </DialogHeader>

        {sentTo ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm text-foreground">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="font-medium">Email queued for {sentTo}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your Texas Climate Policy chat notes should arrive shortly.
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSend} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="policy-chat-email">Email address</Label>
              <Input
                id="policy-chat-email"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={submitting}
                autoFocus
                required
              />
            </div>
            {error && (
              <div className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => handleOpenChange(false)} disabled={submitting}>
                Cancel
              </Button>
              <Button type="submit" disabled={submitting}>
                {submitting ? "Sending..." : "Send email"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}