import { ConcessionLaw } from "@/building-blocks/domain/concession-law";

export const terminationInfoLaws = [
    ConcessionLaw.Zpb,
    ConcessionLaw.Zuchk,
] as const;

export type TerminationInfoLaw = (typeof terminationInfoLaws)[number];

export function isTerminationInfoLaw(
    law: ConcessionLaw,
): law is TerminationInfoLaw {
    return terminationInfoLaws.includes(law as TerminationInfoLaw);
}
