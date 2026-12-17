import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { photoUrls, removePhotos, uploadPhoto } from "./api";
import { CATEGORIES, CONDITIONS, MAX_PHOTOS, firstError, listingSchema, type Listing, type ListingFormValues } from "./model";

export function blankListing(sellerName: string): ListingFormValues {
  return { seller_name: sellerName, title: "", description: "", category: "panels", condition: "used_working", free: false, price: "", area: "", photos: [] };
}
export function listingToForm(l: Listing): ListingFormValues {
  return { seller_name: l.seller_name, title: l.title, description: l.description, category: l.category, condition: l.condition, free: l.price === 0, price: l.price ? String(l.price) : "", area: l.area, photos: l.photos };
}

interface Props {
  userId: string;
  initial: ListingFormValues;
  editing: boolean;
  saving: boolean;
  onSubmit: (values: ListingFormValues, removedPhotos: string[]) => void;
  onCancel: () => void;
}

export function ListingForm({ userId, initial, editing, saving, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const added = useRef<string[]>([]);
  const set = <K extends keyof ListingFormValues>(key: K, value: ListingFormValues[K]) => { setError(null); setValues((v) => ({ ...v, [key]: value })); };

  const urls = useQuery({ queryKey: ["marketplace-photo-urls", values.photos], queryFn: () => photoUrls(values.photos), staleTime: 30 * 60_000 });

  // Photos uploaded in this form but never saved are cleaned up when the form closes.
  const saved = useRef(false);
  useEffect(() => () => { if (!saved.current) void removePhotos(added.current); }, []);

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_PHOTOS - values.photos.length;
    const chosen = Array.from(files).slice(0, room);
    if (files.length > room) toast.info(`A listing can have ${MAX_PHOTOS} photos; the extra ones were skipped.`);
    setUploading(true);
    for (const file of chosen) {
      try {
        const path = await uploadPhoto(userId, file);
        added.current.push(path);
        setValues((v) => ({ ...v, photos: [...v.photos, path] }));
      } catch { toast.error(`“${file.name}” couldn't be added. Try a JPEG or PNG photo.`); }
    }
    setUploading(false);
    if (fileInput.current) fileInput.current.value = "";
  };

  const removePhoto = (path: string) => {
    set("photos", values.photos.filter((p) => p !== path));
    if (added.current.includes(path)) { added.current = added.current.filter((p) => p !== path); void removePhotos([path]); }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = firstError(listingSchema.safeParse(values));
    setError(problem);
    if (problem) return;
    saved.current = true;
    onSubmit(values, initial.photos.filter((p) => !values.photos.includes(p)));
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="space-y-1.5">
        <Label htmlFor="mk-title">Title</Label>
        <Input id="mk-title" value={values.title} maxLength={120} onChange={(e) => set("title", e.target.value)} placeholder="Ten 360W REC panels" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="mk-category">Category</Label>
          <Select value={values.category} onValueChange={(v) => set("category", v as ListingFormValues["category"])}>
            <SelectTrigger id="mk-category"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(CATEGORIES).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mk-condition">Condition</Label>
          <Select value={values.condition} onValueChange={(v) => set("condition", v as ListingFormValues["condition"])}>
            <SelectTrigger id="mk-condition"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(CONDITIONS).map(([k, label]) => <SelectItem key={k} value={k}>{label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mk-price">Price ($)</Label>
          <Input id="mk-price" inputMode="decimal" value={values.free ? "" : values.price} disabled={values.free} onChange={(e) => set("price", e.target.value)} placeholder={values.free ? "Free" : "250"} />
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={values.free} onCheckedChange={(c) => set("free", c === true)} />Giving it away for free</label>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="mk-area">Pickup area</Label>
          <Input id="mk-area" value={values.area} maxLength={80} onChange={(e) => set("area", e.target.value)} placeholder="South Austin / 78745" />
          <p className="text-xs text-muted-foreground">A neighborhood or ZIP is enough — don't post your street address.</p>
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mk-description">Description</Label>
        <Textarea id="mk-description" rows={5} value={values.description} maxLength={4000} onChange={(e) => set("description", e.target.value)} placeholder="Model, wattage, age, quantity, what's included, why you're selling…" />
      </div>
      <div className="space-y-2">
        <Label>Photos ({values.photos.length} of {MAX_PHOTOS})</Label>
        <div className="flex flex-wrap gap-2">
          {values.photos.map((path, i) => (
            <div key={path} className="relative h-20 w-20 overflow-hidden rounded-md border bg-muted">
              {urls.data?.[path] && <img src={urls.data[path]} alt={`Photo ${i + 1}`} className="h-full w-full object-cover" />}
              <button type="button" onClick={() => removePhoto(path)} aria-label={`Remove photo ${i + 1}`} className="absolute right-0.5 top-0.5 rounded-full bg-background/90 p-0.5 text-foreground shadow hover:bg-background"><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
          {values.photos.length < MAX_PHOTOS && (
            <Button type="button" variant="outline" className="h-20 w-20 flex-col gap-1 text-xs" disabled={uploading} onClick={() => fileInput.current?.click()}>
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}{uploading ? "Adding…" : "Add"}
            </Button>
          )}
        </div>
        <input ref={fileInput} type="file" accept="image/*" multiple className="sr-only" aria-label="Add photos" onChange={(e) => void addPhotos(e.target.files)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="mk-seller">Your name, as buyers will see it</Label>
        <Input id="mk-seller" value={values.seller_name} maxLength={80} onChange={(e) => set("seller_name", e.target.value)} />
        <p className="text-xs text-muted-foreground">Your email is never shown. Buyers message you privately and you choose whether to reply.</p>
      </div>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving || uploading}>{saving ? "Saving…" : editing ? "Save changes" : "Post listing"}</Button>
      </div>
    </form>
  );
}
