export interface NameHistoryEntry {
    readonly oldName: string;
    readonly fromDate: Date;
    readonly toDate: Date;
}

export interface NameHistoryTimelineEntry {
    readonly name: string;
    readonly fromDate: Date;
    readonly toDate: Date | null;
}

export function serializeNameHistory(
    entries: readonly NameHistoryEntry[],
): string | null {
    return entries.length > 0
        ? JSON.stringify(
              entries.map((entry) => ({
                  oldName: entry.oldName,
                  fromDate: entry.fromDate.toISOString(),
                  toDate: entry.toDate.toISOString(),
              })),
          )
        : null;
}

export function deserializeNameHistory(raw: string | null): NameHistoryEntry[] {
    if (!raw) {
        return [];
    }

    const parsed = JSON.parse(raw) as Array<{
        oldName: string;
        fromDate: string;
        toDate: string;
    }>;

    return parsed.map((entry) => ({
        oldName: entry.oldName,
        fromDate: new Date(entry.fromDate),
        toDate: new Date(entry.toDate),
    }));
}

// `pastEntries` is chronological, oldest-first — the order persisted to and
// read back from the database (`deserializeNameHistory`'s output), and the
// order the domain entities' constructors expect when reconstituting. The
// current name has no `toDate` (still ongoing); its `fromDate` chains from
// the most recent rename (the last chronological entry), or `createdAt` if
// the name was never changed. The returned timeline is newest-first, for
// display.
export function buildNameHistoryTimeline(
    currentName: string,
    createdAt: Date,
    pastEntries: readonly NameHistoryEntry[],
): readonly NameHistoryTimelineEntry[] {
    return [
        {
            name: currentName,
            fromDate: pastEntries.at(-1)?.toDate ?? createdAt,
            toDate: null,
        },
        ...[...pastEntries].reverse().map((entry) => ({
            name: entry.oldName,
            fromDate: entry.fromDate,
            toDate: entry.toDate,
        })),
    ];
}

// The domain entities' `nameHistory` getters return newest-first (display
// order), but persistence needs chronological order (see
// `buildNameHistoryTimeline` above) — `recordNameChange` on the entity relies
// on the last stored element being the most recent rename once reconstituted.
// Reverse the getter's output before serializing it, so what round-trips
// through the database matches what the entity expects on reload.
export function toChronologicalOrder(
    displayOrderEntries: readonly NameHistoryEntry[],
): readonly NameHistoryEntry[] {
    return [...displayOrderEntries].reverse();
}
