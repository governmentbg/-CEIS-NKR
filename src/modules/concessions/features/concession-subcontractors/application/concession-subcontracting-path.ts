import "server-only";

import type { Concession } from "../../concession";

export function concessionSubcontractingPath(concession: Concession): string {
    return `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}/subcontractors`;
}
