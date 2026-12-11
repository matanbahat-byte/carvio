type ListingDates = { postedAt?: string | null; firstSeenAt?: string | null; verifiedAt?: string | null };

// Only a persisted per-listing verification may be called verified. The index
// build timestamp is deliberately not an input or fallback for any label.
export function indexedJobDates(job: ListingDates, asOf: number) {
  const known = (value: string | null | undefined) => {
    const ms = Date.parse(value || '');
    return Number.isFinite(ms) && ms > 0 && ms <= asOf ? new Date(ms).toISOString() : null;
  };
  return { published: known(job.postedAt), firstSeen: known(job.firstSeenAt), verified: known(job.verifiedAt) };
}
