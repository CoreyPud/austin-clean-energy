import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { notifyOwner } from 'npm:@lovable.dev/email-js@0.12.0';
import { ownerInstallNotification } from './owner-notification.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

// Emails the seller about a buyer's private message. The seller's address is looked up here so it
// never reaches the browser, and only the buyer who wrote the message can trigger its one email.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return json({ error: 'Sign in first.' }, 401);
    const { data: auth, error: authError } = await createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '').auth.getUser(token);
    if (authError || !auth.user) return json({ error: 'Sign in first.' }, 401);

    const input = z.object({ inquiryId: z.string().uuid() }).safeParse(await req.json().catch(() => null));
    if (!input.success) return json({ error: input.error.flatten().fieldErrors }, 400);

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data: inquiry, error } = await admin.from('marketplace_inquiries')
      .select('id, seller_id, buyer_name, buyer_email, buyer_phone, message, wants_install_help, install_notes, notified_at, listing:marketplace_listings(title)')
      .eq('id', input.data.inquiryId).eq('buyer_id', auth.user.id).maybeSingle();
    if (error) throw error;
    if (!inquiry) return json({ error: 'Message not found.' }, 404);
    if (inquiry.notified_at) return json({ ok: true, notified: true });

    // Claim the send first so two quick calls cannot email the seller twice.
    const { data: claimed } = await admin.from('marketplace_inquiries').update({ notified_at: new Date().toISOString() })
      .eq('id', inquiry.id).is('notified_at', null).select('id');
    if (!claimed?.length) return json({ ok: true, notified: true });

    const { data: seller } = await admin.auth.admin.getUserById(inquiry.seller_id);
    const sellerEmail = seller?.user?.email;
    const listing = inquiry.listing as { title?: string } | null;
    let sent = false;
    if (sellerEmail) {
      const res = await admin.functions.invoke('send-transactional-email', {
        body: {
          templateName: 'marketplace-inquiry',
          recipientEmail: sellerEmail,
          idempotencyKey: `marketplace-inquiry-${inquiry.id}`,
          templateData: {
            listingTitle: listing?.title ?? '', buyerName: inquiry.buyer_name, buyerEmail: inquiry.buyer_email, buyerPhone: inquiry.buyer_phone,
            message: inquiry.message, wantsInstallHelp: inquiry.wants_install_help, installNotes: inquiry.install_notes,
            inboxUrl: 'https://austincleanenergy.net/used-solar-equipment-austin?view=messages',
          },
        },
      });
      sent = !res.error;
      if (res.error) console.error('Seller email failed:', res.error.message);
    }

    const ownerNotification = ownerInstallNotification({
      id: inquiry.id,
      listingTitle: listing?.title ?? '',
      buyerName: inquiry.buyer_name,
      buyerEmail: inquiry.buyer_email,
      buyerPhone: inquiry.buyer_phone,
      message: inquiry.message,
      wantsInstallHelp: inquiry.wants_install_help,
      installNotes: inquiry.install_notes,
    });
    let ownerNotified: boolean | null = null;
    if (ownerNotification) {
      const { idempotencyKey, ...notification } = ownerNotification;
      const result = await notifyOwner(notification, {
        apiKey: Deno.env.get('LOVABLE_API_KEY'),
        idempotencyKey,
      });
      ownerNotified = result.sent;
      console.log('owner notification', JSON.stringify(result));
    }

    // The message itself is already saved in the seller's inbox; release the claim so a retry can email.
    if (!sent) await admin.from('marketplace_inquiries').update({ notified_at: null }).eq('id', inquiry.id);
    return json({ ok: true, notified: sent, ownerNotified });
  } catch (e) {
    console.error('marketplace-notify-seller error:', e instanceof Error ? e.message : e);
    return json({ error: 'Unexpected error' }, 500);
  }
});
