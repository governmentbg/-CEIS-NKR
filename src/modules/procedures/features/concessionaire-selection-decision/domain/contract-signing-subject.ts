export const ContractSigningSubject = {
    AwardedParticipant: "AWARDED_PARTICIPANT",
    ProjectCompanyArt21: "PROJECT_COMPANY_ART21",
    PublicPrivateCompanyArt22: "PUBLIC_PRIVATE_COMPANY_ART22",
} as const;

export type ContractSigningSubject =
    (typeof ContractSigningSubject)[keyof typeof ContractSigningSubject];

export function isValidContractSigningSubject(
    value: string,
): value is ContractSigningSubject {
    return Object.values(ContractSigningSubject).includes(
        value as ContractSigningSubject,
    );
}
