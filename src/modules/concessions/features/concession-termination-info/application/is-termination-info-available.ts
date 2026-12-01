import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionStatus } from "../../concession";
import { isTerminationInfoLaw } from "../domain/termination-info-law";

export interface TerminationInfoAvailabilityInput {
    readonly law: ConcessionLaw;
    readonly status: ConcessionStatus;
    readonly isAmendment: boolean;
}

export function isTerminationInfoAvailable({
    law,
    status,
    isAmendment,
}: TerminationInfoAvailabilityInput): boolean {
    return (
        isTerminationInfoLaw(law) &&
        !isAmendment &&
        (status === ConcessionStatus.Open ||
            status === ConcessionStatus.Terminated)
    );
}
