import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { SOURCES } from './data';
import type { Tag as TagT } from './data';

const NAME: Record<TagT, string> = { S: 'Sourced', D: 'Derived', A: 'Assumption' };
const EXPLANATION: Record<TagT, string> = {
  S: 'A published reference from the supplied source notes. This is a benchmark, not your personal result.',
  D: 'Calculated in this tool from your inputs, source amounts and the stated assumptions. It is an estimate, not a separate published statistic.',
  A: 'An editable planning assumption or your own input, not a measured fact or a guaranteed outcome.',
};

type TagSource = { label: string; url?: string; note?: string };

// Open on hover, keyboard focus or tap; source links remain clickable.
export function Tag({ t, src, source, detail }: { t: TagT; src?: keyof typeof SOURCES; source?: TagSource; detail?: string }) {
  const [open, setOpen] = useState(false);
  const note = source ?? (src ? SOURCES[src] : undefined);
  const name = `Source: ${note?.label ?? NAME[t]}`;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={`tag tag-${t}`}
          aria-label={name}
          onPointerEnter={event => { if (event.pointerType === 'mouse') setOpen(true); }}
          onFocus={() => setOpen(true)}
          onClick={event => { event.preventDefault(); setOpen(true); }}
        >
          {NAME[t]} <span aria-hidden="true">ⓘ</span>
        </button>
      </PopoverTrigger>
      <PopoverContent onOpenAutoFocus={e => e.preventDefault()} className="max-w-[calc(100vw-2rem)] text-sm" side="top">
        <strong>{note?.label ?? NAME[t]}</strong>
        <p className="mt-2">{EXPLANATION[t]}</p>
        {detail && <p className="mt-2">{detail}</p>}
        {note?.note && <p className="mt-2">{note.note}</p>}
        {note?.url && <a className="mt-3 inline-block text-primary underline" href={note.url} target="_blank" rel="noopener noreferrer">View original source</a>}
        {note && !note.url && <p className="mt-2 text-muted-foreground">No public source link was supplied.</p>}
      </PopoverContent>
    </Popover>
  );
}
