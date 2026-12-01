import "server-only";

import type { Concession } from "../../concession";

export function concessionDocumentsPath(concession: Concession): string {
    return `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}/documents`;
}
