import { z } from "zod";

export const MARKETPLACE_PATH = "/used-solar-equipment-austin";
export const PHOTO_BUCKET = "marketplace-photos";
export const MAX_PHOTOS = 6;
export const PAGE_SIZE = 24;

export const CATEGORIES = {
  panels: "Solar panels",
  inverters: "Inverters & optimizers",
  batteries: "Batteries",
  racking: "Racking & mounts",
  charge_controllers: "Charge controllers",
  ev_chargers: "EV chargers",
  wiring_hardware: "Wiring & hardware",
  other: "Other",
} as const;
export const CONDITIONS = {
  new_surplus: "New / surplus",
  like_new: "Like new",
  used_working: "Used, working",
  for_parts: "For parts / not working",
} as const;
export const STATUSES = { active: "Available", pending: "Sale pending", sold: "Sold" } as const;
export const SORTS = { newest: "Newest first", price_low: "Price: low to high", price_high: "Price: high to low" } as const;

export type Category = keyof typeof CATEGORIES;
export type Condition = keyof typeof CONDITIONS;
export type ListingStatus = keyof typeof STATUSES;
export type SortKey = keyof typeof SORTS;

export interface Listing {
  id: string; seller_id: string; seller_name: string; title: string; description: string;
  category: Category; condition: Condition; price: number; area: string; status: ListingStatus;
  photos: string[]; created_at: string; updated_at: string;
}
export interface Inquiry {
  id: string; listing_id: string; seller_id: string; buyer_id: string; buyer_name: string; buyer_email: string;
  buyer_phone: string; message: string; wants_install_help: boolean; install_notes: string; created_at: string;
}

const keysOf = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Price is typed as text so an empty box can mean "free" only when the seller ticks Free. */
export const listingSchema = z.object({
  seller_name: z.string().trim().min(2, "Enter the name buyers should see").max(80, "Name must be 80 characters or fewer"),
  title: z.string().trim().min(3, "Give the item a title").max(120, "Title must be 120 characters or fewer"),
  description: z.string().trim().max(4000, "Description must be 4,000 characters or fewer"),
  category: z.enum(keysOf(CATEGORIES), { errorMap: () => ({ message: "Choose a category" }) }),
  condition: z.enum(keysOf(CONDITIONS), { errorMap: () => ({ message: "Choose a condition" }) }),
  free: z.boolean(),
  price: z.string().trim(),
  area: z.string().trim().max(80, "Pickup area must be 80 characters or fewer"),
  photos: z.array(z.string()).max(MAX_PHOTOS, `Add at most ${MAX_PHOTOS} photos`),
}).superRefine((v, ctx) => {
  if (v.free) return;
  const n = Number(v.price.replace(/[$,\s]/g, ""));
  if (!v.price || !Number.isFinite(n) || n <= 0) ctx.addIssue({ code: "custom", path: ["price"], message: "Enter a price, or mark the item as free" });
  else if (n > 1_000_000) ctx.addIssue({ code: "custom", path: ["price"], message: "Price must be $1,000,000 or less" });
});
// Written out by hand: with strict mode off, zod infers every field as optional.
export interface ListingFormValues {
  seller_name: string; title: string; description: string; category: Category; condition: Condition;
  free: boolean; price: string; area: string; photos: string[];
}

export function listingPrice(v: Pick<ListingFormValues, "free" | "price">): number {
  return v.free ? 0 : Math.round(Number(v.price.replace(/[$,\s]/g, "")) * 100) / 100;
}

export const inquirySchema = z.object({
  buyer_name: z.string().trim().min(2, "Enter your name").max(80, "Name must be 80 characters or fewer"),
  buyer_email: z.string().trim().email("Enter a valid email so the seller can reply").max(255),
  buyer_phone: z.string().trim().max(30, "Phone must be 30 characters or fewer"),
  message: z.string().trim().min(1, "Write a message to the seller").max(2000, "Message must be 2,000 characters or fewer"),
  wants_install_help: z.boolean(),
  install_notes: z.string().trim().max(1000, "Installation notes must be 1,000 characters or fewer"),
});
export interface InquiryFormValues {
  buyer_name: string; buyer_email: string; buyer_phone: string; message: string; wants_install_help: boolean; install_notes: string;
}

/** Installation notes are only kept when the buyer actually asked for help. */
export function inquiryPayload(values: InquiryFormValues): InquiryFormValues {
  const v = inquirySchema.parse(values) as InquiryFormValues;
  return { ...v, install_notes: v.wants_install_help ? v.install_notes : "" };
}

export function firstError(result: z.SafeParseReturnType<unknown, unknown>): string | null {
  return result.success ? null : result.error.issues[0]?.message ?? "Check the form and try again";
}

export function formatPrice(price: number): string {
  if (!price) return "Free";
  return price.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: Number.isInteger(price) ? 0 : 2 });
}

/** Buyers can message about anything not sold, except their own listing. */
export function canContact(listing: Pick<Listing, "seller_id" | "status">, userId: string | null): boolean {
  return listing.status !== "sold" && listing.seller_id !== userId;
}

/** Text safe to place inside a PostgREST or() ilike filter. */
export function searchTerm(q: string): string {
  return q.replace(/[,()%*\\"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

export const INSTALL_NOTICE = "Installation isn't part of this sale. It is a separate service, from a separate provider, at a separate cost.";
