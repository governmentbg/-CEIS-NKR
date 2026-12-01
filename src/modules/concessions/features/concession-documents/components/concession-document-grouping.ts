import { type Keyword, str } from "@/building-blocks/application/localization";
import type { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionStatus } from "../../concession";
import {
    ConcessionDocumentType,
    getConcessionDocumentTypeConfig,
    isAmendmentConcessionDocumentType,
    isPreviousAmendmentConcessionDocument,
    isRequiredConcessionDocumentType,
    isTerminationConcessionDocumentType,
} from "../domain/concession-document-type";
import type { ConcessionDocumentListItem } from "../infrastructure/concession-document-read-only-repository";

export const ConcessionDocumentGroup = {
    Decisions: "DECISIONS",
    Information: "INFORMATION",
    Other: "OTHER",
    // An amendment precedes a termination in the life of a contract, so it sits
    // after Other and before Termination. The решение stays in this family rather
    // than joining Decisions so the amendment's document set reads as one block;
    // on the original, after apply-back, that block is the record of what changed.
    Amendment: "AMENDMENT",
    Termination: "TERMINATION",
} as const;

export type ConcessionDocumentGroup =
    (typeof ConcessionDocumentGroup)[keyof typeof ConcessionDocumentGroup];

export type ConcessionDocumentTypeBlock = {
    readonly type: ConcessionDocumentType;
    readonly isRequired: boolean;
    readonly isMissingRequiredDocument: boolean;
    readonly documents: readonly ConcessionDocumentListItem[];
};

export type ConcessionDocumentGroupSection = {
    readonly group: ConcessionDocumentGroup;
    readonly blocks: readonly ConcessionDocumentTypeBlock[];
};

// The contract and its annexes are absent: both are rendered in the contract's
// own section above everything else, so a missing contract is visible rather
// than merely absent and an annex sits next to the document it amends.
type ContractSectionDocumentType =
    | typeof ConcessionDocumentType.ContractOriginal
    | typeof ConcessionDocumentType.ContractAnnex;

function isContractSectionType(
    type: ConcessionDocumentType,
): type is ContractSectionDocumentType {
    return (
        type === ConcessionDocumentType.ContractOriginal ||
        type === ConcessionDocumentType.ContractAnnex
    );
}

const groupByType: Readonly<
    Record<
        Exclude<ConcessionDocumentType, ContractSectionDocumentType>,
        ConcessionDocumentGroup
    >
> = {
    [ConcessionDocumentType.SelectionDecision]:
        ConcessionDocumentGroup.Decisions,
    [ConcessionDocumentType.GrantDecision]: ConcessionDocumentGroup.Decisions,
    [ConcessionDocumentType.SubcontractingInfo]:
        ConcessionDocumentGroup.Information,
    [ConcessionDocumentType.ContractExecutionInfo]:
        ConcessionDocumentGroup.Information,
    [ConcessionDocumentType.Other]: ConcessionDocumentGroup.Other,
    [ConcessionDocumentType.AmendmentAgreement]:
        ConcessionDocumentGroup.Amendment,
    [ConcessionDocumentType.AmendmentAgreementAnnex]:
        ConcessionDocumentGroup.Amendment,
    [ConcessionDocumentType.AmendmentDirectorateOpinion]:
        ConcessionDocumentGroup.Amendment,
    [ConcessionDocumentType.AmendmentRecommendationsReport]:
        ConcessionDocumentGroup.Amendment,
    [ConcessionDocumentType.AmendmentDecision]:
        ConcessionDocumentGroup.Amendment,
    [ConcessionDocumentType.TerminationAct]:
        ConcessionDocumentGroup.Termination,
    [ConcessionDocumentType.HandoverProtocol]:
        ConcessionDocumentGroup.Termination,
    [ConcessionDocumentType.TerminationOther]:
        ConcessionDocumentGroup.Termination,
};

const groupLabels: Readonly<Record<ConcessionDocumentGroup, Keyword>> = {
    [ConcessionDocumentGroup.Decisions]:
        str.concessions.documents.groups.decisions,
    [ConcessionDocumentGroup.Information]:
        str.concessions.documents.groups.information,
    [ConcessionDocumentGroup.Other]: str.concessions.documents.groups.other,
    [ConcessionDocumentGroup.Amendment]:
        str.concessions.documents.groups.amendment,
    [ConcessionDocumentGroup.Termination]:
        str.concessions.documents.groups.termination,
};

const orderedGroups = Object.values(ConcessionDocumentGroup);
const orderedTypes = Object.values(ConcessionDocumentType);

export function getConcessionDocumentGroupLabel(
    group: ConcessionDocumentGroup,
): Keyword {
    return groupLabels[group];
}

/**
 * The single contract row, or null when none is attached yet. Read from the
 * documents table rather than a column on the concession, so the two can never
 * disagree.
 */
export function findConcessionContractDocument(
    documents: readonly ConcessionDocumentListItem[],
): ConcessionDocumentListItem | null {
    return (
        documents.find(
            (document) =>
                document.type === ConcessionDocumentType.ContractOriginal,
        ) ?? null
    );
}

/**
 * The annexes to the contract, which are listed under it rather than among the
 * remaining documents. Optional under every law, so an empty list simply
 * renders nothing.
 */
export function findConcessionContractAnnexes(
    documents: readonly ConcessionDocumentListItem[],
): readonly ConcessionDocumentListItem[] {
    return documents.filter(
        (document) => document.type === ConcessionDocumentType.ContractAnnex,
    );
}

/**
 * Everything the contract's own section does not already show, bucketed into
 * the remaining groups. A type the law does not know never appears; a required
 * type is always listed so the operator can see what is still missing, and the
 * rest appear only once they hold a document.
 */
export function toConcessionDocumentGroups(
    law: ConcessionLaw,
    status: ConcessionStatus,
    documents: readonly ConcessionDocumentListItem[],
    isAmendment: boolean,
): readonly ConcessionDocumentGroupSection[] {
    return orderedGroups.flatMap((group) => {
        const blocks = orderedTypes.flatMap((type) => {
            if (isContractSectionType(type)) {
                return [];
            }

            if (groupByType[type] !== group) {
                return [];
            }

            const config = getConcessionDocumentTypeConfig(law, type);
            if (!config.isApplicable) {
                return [];
            }

            const documentsOfType = documents.filter(
                (document) => document.type === type,
            );

            if (isTerminationConcessionDocumentType(type)) {
                return isTerminationBlockListed(status, documentsOfType)
                    ? [
                          {
                              type,
                              isRequired: false,
                              isMissingRequiredDocument: false,
                              documents: documentsOfType,
                          },
                      ]
                    : [];
            }

            // Outside an amendment the amendment types are history: the block is
            // shown once it holds something and never as an outstanding
            // requirement, because the original can no longer attach one.
            const isRequired = isRequiredConcessionDocumentType({
                law,
                type,
                isAmendment,
            });

            if (!isRequired && documentsOfType.length === 0) {
                return [];
            }

            // A required amendment type is satisfied only by an act attached in
            // the current amendment: the copies a repeat amendment inherits are
            // the previous amendments' acts, so the block keeps reporting the
            // current one as missing while still listing them.
            const isMissingRequiredDocument =
                isRequired &&
                documentsOfType.every((document) =>
                    isPreviousAmendmentConcessionDocument({
                        type: document.type,
                        sourceConcessionDocumentId:
                            document.sourceConcessionDocumentId,
                        isAmendment,
                    }),
                );

            return [
                {
                    type,
                    isRequired,
                    isMissingRequiredDocument,
                    documents: documentsOfType,
                },
            ];
        });

        return blocks.length === 0 ? [] : [{ group, blocks }];
    });
}

function isTerminationBlockListed(
    status: ConcessionStatus,
    documentsOfType: readonly ConcessionDocumentListItem[],
): boolean {
    if (documentsOfType.length === 0) {
        return false;
    }

    return (
        status === ConcessionStatus.Open ||
        status === ConcessionStatus.Terminated
    );
}

/**
 * Only the types the concession's law knows are offered, and single-instance
 * types drop out once they hold a document, because uploading another would
 * silently replace it with a new version instead of creating a sibling. The
 * editable set is the same one `ensureConcessionDocumentsEditable` enforces, so
 * the dialog offers exactly what the write path would accept.
 */
export function toAvailableConcessionDocumentTypes(
    law: ConcessionLaw,
    status: ConcessionStatus,
    documents: readonly ConcessionDocumentListItem[],
    isAmendment: boolean,
): readonly ConcessionDocumentType[] {
    // A previous amendment's copied act does not use up its single-instance
    // amendment type: the current amendment must still be able to attach an act
    // of its own, as a sibling of the copy.
    const usedTypes = new Set(
        documents
            .filter(
                (document) =>
                    !isPreviousAmendmentConcessionDocument({
                        type: document.type,
                        sourceConcessionDocumentId:
                            document.sourceConcessionDocumentId,
                        isAmendment,
                    }),
            )
            .map((document) => document.type),
    );
    const isEditableType = toEditableTypePredicate(status, isAmendment);

    return orderedTypes.filter((type) => {
        if (!isEditableType(type)) {
            return false;
        }

        const config = getConcessionDocumentTypeConfig(law, type);
        return (
            config.isApplicable && (config.isMultiple || !usedTypes.has(type))
        );
    });
}

function toEditableTypePredicate(
    status: ConcessionStatus,
    isAmendment: boolean,
): (type: ConcessionDocumentType) => boolean {
    if (status === ConcessionStatus.Draft) {
        // Inside an amendment the amendment types join the editable set; the
        // termination types stay out of it either way, because a draft has
        // nothing to terminate yet and a working copy never will.
        return (type) =>
            !isTerminationConcessionDocumentType(type) &&
            (isAmendment || !isAmendmentConcessionDocumentType(type));
    }

    // An amendment never reaches OPEN, so the open window belongs to the
    // original alone.
    if (status === ConcessionStatus.Open && !isAmendment) {
        return (type) =>
            type === ConcessionDocumentType.Other ||
            isTerminationConcessionDocumentType(type);
    }

    return () => false;
}

/**
 * The last remaining document of a required type cannot be deleted, so the menu
 * hides the action instead of offering a call that always fails. `isAmendment`
 * defaults to false because the contract and termination sections pass types
 * whose required-ness never depends on the amendment context; only the generic
 * group list, which can render an amendment type, has to state it. A previous
 * amendment's copied act neither carries the current amendment's requirement nor
 * counts toward keeping it satisfied — the same line the delete use case draws.
 */
export function canDeleteConcessionDocument(
    law: ConcessionLaw,
    document: ConcessionDocumentListItem,
    documentsOfSameType: readonly ConcessionDocumentListItem[],
    isAmendment = false,
): boolean {
    if (
        !isRequiredConcessionDocumentType({
            law,
            type: document.type,
            isAmendment,
        })
    ) {
        return true;
    }

    if (
        isPreviousAmendmentConcessionDocument({
            type: document.type,
            sourceConcessionDocumentId: document.sourceConcessionDocumentId,
            isAmendment,
        })
    ) {
        return true;
    }

    const requirementCarriers = documentsOfSameType.filter(
        (candidate) =>
            !isPreviousAmendmentConcessionDocument({
                type: candidate.type,
                sourceConcessionDocumentId:
                    candidate.sourceConcessionDocumentId,
                isAmendment,
            }),
    );

    return requirementCarriers.length > 1;
}
