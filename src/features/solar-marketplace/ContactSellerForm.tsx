import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Lock, Wrench } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { INSTALL_NOTICE, firstError, inquiryPayload, inquirySchema, type InquiryFormValues, type Listing } from "./model";

interface Props { listing: Listing; userId: string; defaultName: string; defaultEmail: string }

export function ContactSellerForm({ listing, userId, defaultName, defaultEmail }: Props) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<InquiryFormValues>({ buyer_name: defaultName, buyer_email: defaultEmail, buyer_phone: "", message: "", wants_install_help: false, install_notes: "" });
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const set = <K extends keyof InquiryFormValues>(key: K, value: InquiryFormValues[K]) => { setError(null); setValues((v) => ({ ...v, [key]: value })); };

  const send = useMutation({
    mutationFn: async () => {
      const { data, error: insertError } = await supabase.from("marketplace_inquiries")
        .insert({ ...inquiryPayload(values), listing_id: listing.id, seller_id: listing.seller_id, buyer_id: userId }).select("id").single();
      if (insertError) throw insertError;
      // The message is already in the seller's inbox; the email alert is a best-effort extra.
      const alert = await supabase.functions.invoke("marketplace-notify-seller", { body: { inquiryId: data.id } });
      return Boolean(!alert.error && alert.data?.notified);
    },
    onSuccess: (emailed) => {
      setSent(true);
      toast.success(emailed ? "Message sent. The seller was emailed." : "Message sent to the seller's inbox.");
      void queryClient.invalidateQueries({ queryKey: ["marketplace-inquiries"] });
    },
    onError: () => setError("Your message couldn't be sent. Please try again."),
  });

  if (sent) return <p role="status" className="rounded-md border bg-muted p-4 text-sm">Your message was sent privately to {listing.seller_name}. They'll reply to <b>{values.buyer_email}</b>. You can review it under <b>Messages</b>.</p>;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = firstError(inquirySchema.safeParse(values));
    setError(problem);
    if (!problem) send.mutate();
  };

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <h3 className="flex items-center gap-2 font-semibold"><Lock className="h-4 w-4" />Message the seller privately</h3>
      <p className="text-xs text-muted-foreground">Only {listing.seller_name} sees this message and your contact details.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label htmlFor="mk-buyer-name">Your name</Label><Input id="mk-buyer-name" value={values.buyer_name} maxLength={80} onChange={(e) => set("buyer_name", e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="mk-buyer-email">Email for the reply</Label><Input id="mk-buyer-email" type="email" value={values.buyer_email} maxLength={255} onChange={(e) => set("buyer_email", e.target.value)} /></div>
      </div>
      <div className="space-y-1.5"><Label htmlFor="mk-buyer-phone">Phone (optional)</Label><Input id="mk-buyer-phone" type="tel" value={values.buyer_phone} maxLength={30} onChange={(e) => set("buyer_phone", e.target.value)} /></div>
      <div className="space-y-1.5"><Label htmlFor="mk-message">Message</Label><Textarea id="mk-message" rows={4} value={values.message} maxLength={2000} onChange={(e) => set("message", e.target.value)} placeholder="Is this still available? When could I pick it up?" /></div>
      <div className="space-y-2 rounded-md border p-3">
        <label className="flex items-start gap-2 text-sm font-medium"><Checkbox className="mt-0.5" checked={values.wants_install_help} onCheckedChange={(c) => set("wants_install_help", c === true)} /><span className="flex items-center gap-1.5"><Wrench className="h-4 w-4" />I'd like help installing it</span></label>
        <p className="text-xs text-muted-foreground">{INSTALL_NOTICE}</p>
        <p className="text-xs text-muted-foreground">When you choose this, the site owner is also emailed this message and your contact details so they can help connect you with an installer.</p>
        {values.wants_install_help && (
          <div className="space-y-1.5"><Label htmlFor="mk-install-notes">What do you need installed? (optional)</Label><Textarea id="mk-install-notes" rows={2} value={values.install_notes} maxLength={1000} onChange={(e) => set("install_notes", e.target.value)} placeholder="Roof type, where it's going, timing…" /></div>
        )}
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={send.isPending}>{send.isPending ? "Sending…" : "Send private message"}</Button>
    </form>
  );
}
