export const OpeningDecisionAnnouncementType = {
    ConcessionNotice: "CN_CAR",
    PriorInformation: "PRIOR_INFO",
    National: "NATIONAL",
} as const;

export type OpeningDecisionAnnouncementType =
    (typeof OpeningDecisionAnnouncementType)[keyof typeof OpeningDecisionAnnouncementType];

export function isValidOpeningDecisionAnnouncementType(
    value: string,
): value is OpeningDecisionAnnouncementType {
    return Object.values(OpeningDecisionAnnouncementType).includes(
        value as OpeningDecisionAnnouncementType,
    );
}

export function getAllowedAnnouncementTypes(
    isForProcedureAboveEuropeanThreshold: boolean,
): readonly OpeningDecisionAnnouncementType[] {
    return isForProcedureAboveEuropeanThreshold
        ? [
              OpeningDecisionAnnouncementType.ConcessionNotice,
              OpeningDecisionAnnouncementType.PriorInformation,
          ]
        : [OpeningDecisionAnnouncementType.National];
}

export function isAnnouncementTypeAllowedForThreshold(
    value: OpeningDecisionAnnouncementType,
    isForProcedureAboveEuropeanThreshold: boolean,
): boolean {
    return getAllowedAnnouncementTypes(
        isForProcedureAboveEuropeanThreshold,
    ).includes(value);
}
