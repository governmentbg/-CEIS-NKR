import "server-only";

import { createHash } from "node:crypto";

// canonicalFilterKey participates in a unique PostgreSQL B-tree index
// (@@unique([emailSubscriptionId, type, canonicalFilterKey])), which rejects
// values beyond a few kilobytes. A canonical filter's JSON representation
// grows with the number of selected values (concession kinds, procedure
// types, subject types, statuses), so hashing it to a fixed-size digest keeps
// the indexed value safely within that limit regardless of filter size.
export function hashCanonicalFilterKey(canonicalFilterKey: string): string {
    return createHash("sha256")
        .update(canonicalFilterKey, "utf8")
        .digest("hex");
}
