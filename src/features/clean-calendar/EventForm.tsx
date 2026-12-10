import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CALENDAR_CATEGORIES, validateEventForm, type CalendarCategory, type EventFormValues } from "./model";

type Props = {
  initial: EventFormValues;
  displayName: string;
  saving: boolean;
  submitLabel: string;
  onSubmit: (values: EventFormValues, displayName: string) => void;
  onCancel: () => void;
};

export function EventForm({ initial, displayName, saving, submitLabel, onSubmit, onCancel }: Props) {
  const [values, setValues] = useState(initial);
  const [name, setName] = useState(displayName);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof EventFormValues>(key: K, value: EventFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const problem = validateEventForm(values) ?? (trimmedName.length < 2 || trimmedName.length > 80 ? "Your display name must be 2 to 80 characters." : null);
    setError(problem);
    if (!problem) onSubmit(values, trimmedName);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="cc-title">Event title</Label>
        <Input id="cc-title" value={values.title} maxLength={140} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Electric Utility Commission meeting" required />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cc-start-date">Starts</Label>
          <div className="flex gap-2">
            <Input id="cc-start-date" type="date" value={values.startDate} onChange={(e) => { const d = e.target.value; setValues((v) => ({ ...v, startDate: d, endDate: v.endDate < d ? d : v.endDate })); }} required />
            {!values.allDay && <Input aria-label="Start time" type="time" className="w-32 shrink-0" value={values.startTime} onChange={(e) => set("startTime", e.target.value)} required />}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cc-end-date">Ends</Label>
          <div className="flex gap-2">
            <Input id="cc-end-date" type="date" value={values.endDate} min={values.startDate} onChange={(e) => set("endDate", e.target.value)} required />
            {!values.allDay && <Input aria-label="End time" type="time" className="w-32 shrink-0" value={values.endTime} onChange={(e) => set("endTime", e.target.value)} required />}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="cc-all-day" checked={values.allDay} onCheckedChange={(c) => set("allDay", c === true)} />
        <Label htmlFor="cc-all-day" className="font-normal">All day (use this for multi-day campaigns and deadlines)</Label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="cc-category">Category</Label>
          <Select value={values.category} onValueChange={(c) => set("category", c as CalendarCategory)}>
            <SelectTrigger id="cc-category"><SelectValue /></SelectTrigger>
            <SelectContent>{CALENDAR_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="cc-location">Location (optional)</Label>
          <Input id="cc-location" value={values.location} maxLength={200} onChange={(e) => set("location", e.target.value)} placeholder="Address or “Online”" />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cc-link">Link (optional)</Label>
        <Input id="cc-link" type="url" value={values.link} maxLength={500} onChange={(e) => set("link", e.target.value)} placeholder="https://" />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cc-description">Details (optional)</Label>
        <Textarea id="cc-description" rows={3} value={values.description} maxLength={2000} onChange={(e) => set("description", e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="cc-name">Posted by</Label>
        <Input id="cc-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} required />
        <p className="text-xs text-muted-foreground">Shown publicly next to the event.</p>
      </div>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : submitLabel}</Button>
      </div>
    </form>
  );
}
