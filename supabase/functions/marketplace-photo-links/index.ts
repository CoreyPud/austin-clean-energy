import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { allowedMarketplacePhotoPaths } from './photo-access.ts';

const PhotoPath = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{1,120}$/);
const BodySchema = z.object({ paths: z.array(PhotoPath).min(1).max(200) });

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const parsed = BodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
  const paths = Array.from(new Set(parsed.data.paths));

  try {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: listings, error: listingError } = await admin
      .from('marketplace_listings')
      .select('photos')
      .eq('visible', true)
      .overlaps('photos', paths);
    if (listingError) throw listingError;

    let userId: string | undefined;
    const authorization = req.headers.get('Authorization') ?? '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (token && token !== Deno.env.get('SUPABASE_ANON_KEY')) {
      const { data } = await admin.auth.getUser(token);
      userId = data.user?.id;
    }

    const allowed = allowedMarketplacePhotoPaths(paths, listings ?? [], userId);
    if (!allowed.length) return json({ urls: {} });

    const { data: signed, error: signError } = await admin.storage
      .from('marketplace-photos')
      .createSignedUrls(allowed, 3600);
    if (signError) throw signError;

    const urls: Record<string, string> = {};
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) urls[item.path] = item.signedUrl;
    }
    return json({ urls });
  } catch (error) {
    console.error('Marketplace photo link error:', error instanceof Error ? error.message : 'Unknown error');
    return json({ error: 'Photo links could not be created' }, 500);
  }
});
