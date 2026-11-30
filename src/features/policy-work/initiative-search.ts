import type { Initiative } from './policy-model';

/**
 * Every field an initiative search may match, in one place so the initiatives
 * list and its search box can never disagree about what is searchable.
 */
export function initiativeSearchText(item: Initiative): string {
  return [
    item.title,
    item.policyArea,
    item.venue,
    item.timeline ?? '',
    item.problem,
    item.solution,
    item.whoItHelps,
  ]
    .join(' ')
    .toLowerCase();
}

/**
 * Narrow the initiative list by free-text query.
 * Blank queries return the list untouched; otherwise every whitespace-separated
 * term must appear somewhere in the searchable text (all terms must match).
 */
export function filterInitiativesByQuery(items: Initiative[], query: string): Initiative[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items;
  return items.filter((item) => {
    const haystack = initiativeSearchText(item);
    return terms.every((term) => haystack.includes(term));
  });
}
