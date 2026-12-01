export function terminationInfoPath(concession: {
    readonly id: string;
    readonly concedentOrganizationId: string;
}): string {
    return `/concedent/${concession.concedentOrganizationId}/concessions/${concession.id}/termination-info`;
}
