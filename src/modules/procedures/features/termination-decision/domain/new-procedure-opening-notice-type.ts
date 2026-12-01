export const NewProcedureOpeningNoticeType = {
    ConcessionNotice: "CONCESSION_NOTICE",
    PriorInformationNotice: "PRIOR_INFORMATION_NOTICE",
    NationalNotice: "NATIONAL_NOTICE",
} as const;

export type NewProcedureOpeningNoticeType =
    (typeof NewProcedureOpeningNoticeType)[keyof typeof NewProcedureOpeningNoticeType];

export function isValidNewProcedureOpeningNoticeType(
    value: string,
): value is NewProcedureOpeningNoticeType {
    return Object.values(NewProcedureOpeningNoticeType).includes(
        value as NewProcedureOpeningNoticeType,
    );
}
