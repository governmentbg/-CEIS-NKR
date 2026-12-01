import { listConcessionNoticeRegimes } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionSubjectType, type Procedure } from "../../procedure";
import {
    ProcedurePublication,
    type ProcedurePublicationFormKey,
} from "../domain/procedure-publication";

export type ProcedureOpeningNoticeAvailability =
    // The routing names one form, so the notice is minted on it with one click.
    | {
          readonly kind: "available";
          readonly formKey: ProcedurePublicationFormKey;
      }
    // The routing has a question for the officer before it has a form: a
    // services procedure above the threshold whose Приложение № 3 services
    // share the subject with other services is announced under the light or
    // the standard regime depending on a comparison of estimated values the
    // register does not hold (ЗК чл. 8, ал. 3). The candidates are the two
    // forms, light regime first.
    | {
          readonly kind: "requiresRegimeChoice";
          readonly candidateFormKeys: readonly ProcedurePublicationFormKey[];
      }
    // Above the threshold the subject decides the form, and it is not answered
    // yet: minting a notice now would route a services procedure with no
    // sub-type to the standard regime and lock it there.
    | { readonly kind: "subjectRequired" };

type OpeningNoticeRoutingSubject = Pick<
    Procedure,
    | "isRepeat"
    | "isAboveEuropeanThreshold"
    | "concessionSubjectType"
    | "constructionSubTypes"
    | "servicesSubTypes"
>;

function isSubjectAnswered(procedure: OpeningNoticeRoutingSubject): boolean {
    switch (procedure.concessionSubjectType) {
        case null:
            return false;
        case ConcessionSubjectType.Construction:
            return procedure.constructionSubTypes.length > 0;
        case ConcessionSubjectType.Services:
            return procedure.servicesSubTypes.length > 0;
        default:
            return true;
    }
}

// Which form a procedure's opening notice is minted on, or what stands in the
// way. Read off the same routing `ProcedurePublication.create` re-runs, so the
// affordance a screen offers and the key the create accepts never disagree
// (docs/adr/0032-zk-light-regime-social-services-notices.md). A repeat's notice
// does not turn on its subject, so a repeat is never held up by one
// (docs/adr/0033-repeat-procedure-notice.md).
export function resolveProcedureOpeningNoticeForm(
    procedure: OpeningNoticeRoutingSubject,
): ProcedureOpeningNoticeAvailability {
    if (
        !procedure.isRepeat &&
        procedure.isAboveEuropeanThreshold &&
        !isSubjectAnswered(procedure)
    ) {
        return { kind: "subjectRequired" };
    }

    const candidateFormKeys =
        ProcedurePublication.resolveConcessionPublicationFormKeys(
            procedure,
            listConcessionNoticeRegimes(procedure),
        );
    const [formKey] = candidateFormKeys;

    if (formKey !== undefined && candidateFormKeys.length === 1) {
        return { kind: "available", formKey };
    }

    return { kind: "requiresRegimeChoice", candidateFormKeys };
}
