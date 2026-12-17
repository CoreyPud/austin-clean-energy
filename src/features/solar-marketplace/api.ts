import { supabase } from "@/integrations/supabase/client";
import { PAGE_SIZE, PHOTO_BUCKET, searchTerm, type Category, type Condition, type Inquiry, type Listing, type SortKey } from "./model";

export interface BrowseFilters { q: string; category: Category | ""; condition: Condition | ""; sort: SortKey; showSold: boolean }

const asListing = (row: Record<string, unknown>): Listing => ({ ...(row as unknown as Listing), price: Number(row.price) || 0, photos: (row.photos as string[]) ?? [] });

export async function fetchListings(filters: BrowseFilters, offset: number): Promise<Listing[]> {
  let query = supabase.from("marketplace_listings").select("*").eq("visible", true);
  const term = searchTerm(filters.q);
  if (term) query = query.or(`title.ilike.%${term}%,description.ilike.%${term}%,area.ilike.%${term}%`);
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.condition) query = query.eq("condition", filters.condition);
  if (!filters.showSold) query = query.neq("status", "sold");
  query = filters.sort === "newest" ? query.order("created_at", { ascending: false })
    : query.order("price", { ascending: filters.sort === "price_low" });
  const { data, error } = await query.order("id").range(offset, offset + PAGE_SIZE - 1);
  if (error) throw error;
  return (data ?? []).map(asListing);
}

export async function fetchMyListings(userId: string): Promise<Listing[]> {
  const { data, error } = await supabase.from("marketplace_listings").select("*").eq("seller_id", userId)
    .order("created_at", { ascending: false }).order("id").limit(200);
  if (error) throw error;
  return (data ?? []).map(asListing);
}

export async function fetchListing(id: string): Promise<Listing | null> {
  const { data, error } = await supabase.from("marketplace_listings").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? asListing(data) : null;
}

export interface InquiryWithListing extends Inquiry { listing: Pick<Listing, "id" | "title" | "seller_name"> | null }

export async function fetchInquiries(): Promise<InquiryWithListing[]> {
  const { data, error } = await supabase.from("marketplace_inquiries")
    .select("*, listing:marketplace_listings(id, title, seller_name)").order("created_at", { ascending: false }).order("id").limit(300);
  if (error) throw error;
  return (data ?? []) as unknown as InquiryWithListing[];
}

/** Temporary view links for stored photo paths; a path without a link is simply left out. */
export async function photoUrls(paths: string[]): Promise<Record<string, string>> {
  const unique = Array.from(new Set(paths));
  if (!unique.length) return {};
  const { data, error } = await supabase.storage.from(PHOTO_BUCKET).createSignedUrls(unique, 3600);
  if (error) throw error;
  const out: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
  return out;
}

/** Shrinks a photo to a web-sized JPEG. Redrawing it also drops the location data phones embed. */
async function shrinkPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob) throw new Error("This photo could not be read");
  return blob;
}

export async function uploadPhoto(userId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Only photos can be added");
  const blob = await shrinkPhoto(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
  return path;
}

export async function removePhotos(paths: string[]): Promise<void> {
  if (paths.length) await supabase.storage.from(PHOTO_BUCKET).remove(paths);
}
