import { useState } from "react";
import { format } from "date-fns";
import { ChevronDown, MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { KpiComment } from "./model";

interface Props {
  itemId: string;
  label: string;
  comments: KpiComment[];
  name: string;
  onNameChange: (name: string) => void;
  onPost: (itemId: string, body: string) => Promise<string | null>;
  notes?: React.ReactNode;
}

export function CommentThread({ itemId, label, comments, name, onNameChange, onPost, notes }: Props) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosting(true);
    const problem = await onPost(itemId, body);
    setPosting(false);
    setError(problem);
    if (!problem) setBody("");
  };

  return (
    <details className="min-w-0" data-testid={`thread-${itemId}`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded px-1 py-2 text-sm text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <MessageSquare className="h-4 w-4 shrink-0" /> {comments.length} comments <ChevronDown className="ml-auto h-4 w-4 shrink-0" />
      </summary>
      <div className="mt-2 space-y-3 border-t pt-3">
      {notes}
      {comments.length > 0 && (
        <ul className="space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="rounded-md bg-muted/50 px-3 py-2 text-sm">
              <p className="text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">{c.authorName}</span> · {format(new Date(c.createdAt), "MMM d, yyyy h:mm a")}
              </p>
              <p className="mt-1 whitespace-pre-wrap break-words text-foreground">{c.body}</p>
            </li>
          ))}
        </ul>
      )}
      {open ? (
        <form onSubmit={submit} className="mt-2 space-y-2">
          <Input value={name} onChange={(e) => onNameChange(e.target.value)} placeholder="Your name" aria-label={`Your name, for ${label}`} maxLength={80} className="max-w-xs" />
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Add to the conversation…" aria-label={`Comment on ${label}`} maxLength={2000} rows={2} />
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={posting}>{posting ? "Posting…" : "Post comment"}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => { setOpen(false); setError(null); }}>Cancel</Button>
          </div>
        </form>
      ) : (
        <Button variant="ghost" size="sm" className="mt-1 -ml-2 text-muted-foreground" onClick={() => setOpen(true)} aria-label={`${comments.length ? "Reply" : "Comment"} on ${label}`}>
          <MessageSquare className="mr-1 h-4 w-4" /> {comments.length ? "Reply" : "Comment"}
        </Button>
      )}
      </div>
    </details>
  );
}
