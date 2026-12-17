export interface ListingPhotos {
  photos: string[] | null;
}

/** Only visible-listing photos and the verified seller's own uploads may be signed. */
export function allowedMarketplacePhotoPaths(
  requested: string[],
  visibleListings: ListingPhotos[],
  userId?: string,
): string[] {
  const requestedSet = new Set(requested);
  const allowed = new Set<string>();

  for (const listing of visibleListings) {
    for (const path of listing.photos ?? []) {
      if (requestedSet.has(path)) allowed.add(path);
    }
  }

  if (userId) {
    for (const path of requested) {
      if (path.startsWith(`${userId}/`)) allowed.add(path);
    }
  }

  return requested.filter((path) => allowed.has(path));
}
