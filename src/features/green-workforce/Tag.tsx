import { SOURCES } from './data';
import type { Tag as TagT } from './data';

const NAME: Record<TagT, string> = { S: 'Sourced', D: 'Derived', A: 'Assumption' };

// Small label that says where a number comes from. Hover or focus for the note.
export function Tag({ t, src }: { t: TagT; src?: keyof typeof SOURCES }) {
  const note = src ? SOURCES[src] : undefined;
  const text = `${NAME[t]}${note ? `: ${note.label}. ${note.note}` : ''}`;
  return (
    <span className={`tag tag-${t}`} title={text} aria-label={text} tabIndex={0} role="note">
      {NAME[t]}
    </span>
  );
}
