import "server-only";

import { revalidatePath } from "next/cache";

import type { ProcedureBatchView } from "../../procedure";

// Every procedure of the file shows the report on its batch page, so a change
// to it — and the close, which also flips each workspace's menu icon — is
// revalidated across the whole file; the list shows the file's status too.
export function revalidateBatchPages(
    batch: Pick<ProcedureBatchView, "concedentOrganizationId" | "procedures">,
    { includeWorkspaces = false } = {},
): void {
    const proceduresPath = `/concedent/${batch.concedentOrganizationId}/procedures`;

    for (const procedure of batch.procedures) {
        if (includeWorkspaces) {
            revalidatePath(`${proceduresPath}/${procedure.id}`, "layout");
        } else {
            revalidatePath(`${proceduresPath}/${procedure.id}/batch`);
        }
    }

    if (includeWorkspaces) {
        revalidatePath(proceduresPath);
    }
}
