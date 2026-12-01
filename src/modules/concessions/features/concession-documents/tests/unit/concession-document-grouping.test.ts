import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";

import { ConcessionStatus } from "../../../concession";
import {
    ConcessionDocumentGroup,
    canDeleteConcessionDocument,
    findConcessionContractAnnexes,
    findConcessionContractDocument,
    getConcessionDocumentGroupLabel,
    toAvailableConcessionDocumentTypes,
    toConcessionDocumentGroups,
} from "../../components/concession-document-grouping";
import { ConcessionDocumentType } from "../../domain/concession-document-type";
import type { ConcessionDocumentListItem } from "../../infrastructure/concession-document-read-only-repository";

function buildDocument(
    type: ConcessionDocumentType,
    id = `${type}-1`,
): ConcessionDocumentListItem {
    return {
        id,
        type,
        description: `${type} description`,
        isPublic: true,
        sourceConcessionDocumentId: null,
        versions: [],
        createdAt: new Date("2026-03-12T10:00:00.000Z"),
        updatedAt: new Date("2026-03-12T10:00:00.000Z"),
    };
}

// The copy of an original's document that a repeat amendment starts from — for
// an amendment type, a previous amendment's applied act.
function buildCopiedDocument(
    type: ConcessionDocumentType,
    id = `${type}-copy-1`,
): ConcessionDocumentListItem {
    return {
        ...buildDocument(type, id),
        sourceConcessionDocumentId: `${type}-source-1`,
    };
}

describe("findConcessionContractDocument", () => {
    describe("success", () => {
        it("returns null when no contract is attached", () => {
            // Arrange
            const annex = buildDocument(ConcessionDocumentType.ContractAnnex);

            // Act
            const contract = findConcessionContractDocument([annex]);

            // Assert
            expect(contract).toBeNull();
        });

        it("returns the contract alongside documents of other types", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
            );
            const annex = buildDocument(ConcessionDocumentType.ContractAnnex);

            // Act
            const found = findConcessionContractDocument([annex, contract]);

            // Assert
            expect(found).toBe(contract);
        });
    });
});

describe("findConcessionContractAnnexes", () => {
    describe("success", () => {
        it("returns an empty list when only the contract is attached", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
            );

            // Act
            const annexes = findConcessionContractAnnexes([contract]);

            // Assert
            expect(annexes).toEqual([]);
        });

        it("returns every annex, leaving documents of other types out", () => {
            // Arrange
            const first = buildDocument(
                ConcessionDocumentType.ContractAnnex,
                "first",
            );
            const second = buildDocument(
                ConcessionDocumentType.ContractAnnex,
                "second",
            );
            const other = buildDocument(ConcessionDocumentType.Other);

            // Act
            const annexes = findConcessionContractAnnexes([
                first,
                other,
                second,
            ]);

            // Assert
            expect(annexes).toEqual([first, second]);
        });
    });
});

describe("toConcessionDocumentGroups", () => {
    describe("success", () => {
        it("never lists the contract or its annexes, which the contract section shows", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
            );
            const annex = buildDocument(ConcessionDocumentType.ContractAnnex);

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [contract, annex],
                false,
            );

            // Assert
            expect(groups).toEqual([]);
        });

        it("shows no group for a ЗК concession without documents, whose only required type is the contract", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                false,
            );

            // Assert
            expect(groups).toEqual([]);
        });

        it("lists the selection decision ЗВ requires as a missing block under Решения", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zv,
                ConcessionStatus.Draft,
                [],
                false,
            );

            // Assert
            expect(groups).toHaveLength(1);
            const decisions = groups[0];
            expect(decisions?.group).toBe(ConcessionDocumentGroup.Decisions);
            expect(decisions?.blocks).toHaveLength(1);
            expect(decisions?.blocks[0]?.type).toBe(
                ConcessionDocumentType.SelectionDecision,
            );
            expect(decisions?.blocks[0]?.isRequired).toBe(true);
            expect(decisions?.blocks[0]?.isMissingRequiredDocument).toBe(true);
            expect(decisions?.blocks[0]?.documents).toEqual([]);
        });

        it.each([ConcessionLaw.Zuchk, ConcessionLaw.Zpb])(
            "lists no decision block under %s while its optional awarding decision is not attached",
            (law) => {
                // Act
                const groups = toConcessionDocumentGroups(
                    law,
                    ConcessionStatus.Draft,
                    [],
                    false,
                );

                // Assert
                expect(groups).toEqual([]);
            },
        );

        it("omits a decision type the law does not know", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zuchk,
                ConcessionStatus.Draft,
                [],
                false,
            );

            // Assert
            const listedTypes = groups.flatMap((group) =>
                group.blocks.map((block) => block.type),
            );
            expect(listedTypes).not.toContain(
                ConcessionDocumentType.GrantDecision,
            );
        });

        it("buckets each remaining type under its own group", () => {
            // Arrange
            const subcontracting = buildDocument(
                ConcessionDocumentType.SubcontractingInfo,
            );
            const execution = buildDocument(
                ConcessionDocumentType.ContractExecutionInfo,
            );
            const other = buildDocument(ConcessionDocumentType.Other);

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [subcontracting, execution, other],
                false,
            );

            // Assert
            expect(
                groups.map((group) => [
                    group.group,
                    group.blocks.flatMap((block) => block.documents),
                ]),
            ).toEqual([
                [
                    ConcessionDocumentGroup.Information,
                    [subcontracting, execution],
                ],
                [ConcessionDocumentGroup.Other, [other]],
            ]);
        });

        it("collects every document of the same type into one block", () => {
            // Arrange
            const first = buildDocument(ConcessionDocumentType.Other, "first");
            const second = buildDocument(
                ConcessionDocumentType.Other,
                "second",
            );

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [first, second],
                false,
            );

            // Assert
            expect(groups[0]?.blocks[0]?.documents).toEqual([first, second]);
        });
    });
});

describe("toAvailableConcessionDocumentTypes", () => {
    describe("success", () => {
        it.each([
            {
                law: ConcessionLaw.Zk,
                inapplicableTypes: [
                    ConcessionDocumentType.SelectionDecision,
                    ConcessionDocumentType.GrantDecision,
                ],
            },
            {
                law: ConcessionLaw.Zuchk,
                inapplicableTypes: [ConcessionDocumentType.GrantDecision],
            },
            {
                law: ConcessionLaw.Zv,
                inapplicableTypes: [ConcessionDocumentType.GrantDecision],
            },
            {
                law: ConcessionLaw.Zpb,
                inapplicableTypes: [ConcessionDocumentType.SelectionDecision],
            },
        ])(
            "never offers a type $law does not know",
            ({ law, inapplicableTypes }) => {
                // Act
                const availableTypes = toAvailableConcessionDocumentTypes(
                    law,
                    ConcessionStatus.Draft,
                    [],
                    false,
                );

                // Assert
                for (const type of inapplicableTypes) {
                    expect(availableTypes).not.toContain(type);
                }
                expect(availableTypes).toContain(
                    ConcessionDocumentType.ContractOriginal,
                );
            },
        );

        it("drops the contract once one is attached, since a second upload would only revise it", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
            );

            // Act
            const availableTypes = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [contract],
                false,
            );

            // Assert
            expect(availableTypes).not.toContain(
                ConcessionDocumentType.ContractOriginal,
            );
        });

        it("keeps a repeatable type that already holds a document", () => {
            // Arrange
            const annex = buildDocument(ConcessionDocumentType.ContractAnnex);

            // Act
            const availableTypes = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [annex],
                false,
            );

            // Assert
            expect(availableTypes).toContain(
                ConcessionDocumentType.ContractAnnex,
            );
        });
    });
});

describe("canDeleteConcessionDocument", () => {
    describe("success", () => {
        it("returns false for the contract, the one artifact the register records", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
            );

            // Act / Assert
            expect(
                canDeleteConcessionDocument(ConcessionLaw.Zk, contract, [
                    contract,
                ]),
            ).toBe(false);
        });

        it("returns true for the last document of a non-required type", () => {
            // Arrange
            const other = buildDocument(ConcessionDocumentType.Other);

            // Act / Assert
            expect(
                canDeleteConcessionDocument(ConcessionLaw.Zk, other, [other]),
            ).toBe(true);
        });

        it("returns true for a required type that still holds another document", () => {
            // Arrange
            const contract = buildDocument(
                ConcessionDocumentType.ContractOriginal,
                "contract-1",
            );
            const duplicate = buildDocument(
                ConcessionDocumentType.ContractOriginal,
                "contract-2",
            );

            // Act / Assert
            expect(
                canDeleteConcessionDocument(ConcessionLaw.Zk, contract, [
                    contract,
                    duplicate,
                ]),
            ).toBe(true);
        });

        it("returns false for the last selection decision ЗВ requires", () => {
            // Arrange
            const decision = buildDocument(
                ConcessionDocumentType.SelectionDecision,
            );

            // Act / Assert
            expect(
                canDeleteConcessionDocument(ConcessionLaw.Zv, decision, [
                    decision,
                ]),
            ).toBe(false);
        });

        it("returns true for the last selection decision under ЗУЧК, where it is optional", () => {
            // Arrange
            const decision = buildDocument(
                ConcessionDocumentType.SelectionDecision,
            );

            // Act / Assert
            expect(
                canDeleteConcessionDocument(ConcessionLaw.Zuchk, decision, [
                    decision,
                ]),
            ).toBe(true);
        });
    });
});

describe("toConcessionDocumentGroups termination group", () => {
    describe("success", () => {
        it.each([ConcessionStatus.Draft, ConcessionStatus.PendingPublication])(
            "lists no termination block in status %s, where nothing can be terminated yet",
            (status) => {
                // Arrange
                const act = buildDocument(
                    ConcessionDocumentType.TerminationAct,
                );

                // Act
                const groups = toConcessionDocumentGroups(
                    ConcessionLaw.Zk,
                    status,
                    [act],
                    false,
                );

                // Assert
                expect(groups.map((group) => group.group)).not.toContain(
                    ConcessionDocumentGroup.Termination,
                );
            },
        );

        it("shows no termination group at Open until a document is attached", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [],
                false,
            );

            // Assert
            expect(groups.map((group) => group.group)).not.toContain(
                ConcessionDocumentGroup.Termination,
            );
        });

        it("lists only the termination blocks holding documents at Open", () => {
            // Arrange
            const act = buildDocument(ConcessionDocumentType.TerminationAct);

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [act],
                false,
            );

            // Assert
            const termination = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Termination,
            );
            expect(termination?.blocks.map((block) => block.type)).toEqual([
                ConcessionDocumentType.TerminationAct,
            ]);
            expect(termination?.blocks[0]?.documents).toEqual([act]);
        });

        it("keeps only the termination blocks holding documents once terminated", () => {
            // Arrange
            const act = buildDocument(ConcessionDocumentType.TerminationAct);

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Terminated,
                [act],
                false,
            );

            // Assert
            const termination = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Termination,
            );
            expect(termination?.blocks).toHaveLength(1);
            expect(termination?.blocks[0]?.type).toBe(
                ConcessionDocumentType.TerminationAct,
            );
            expect(termination?.blocks[0]?.documents).toEqual([act]);
        });

        it("renders the termination group last, after the registry groups", () => {
            // Arrange
            const other = buildDocument(ConcessionDocumentType.Other);
            const act = buildDocument(ConcessionDocumentType.TerminationAct);

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [other, act],
                false,
            );

            // Assert
            expect(groups.map((group) => group.group)).toEqual([
                ConcessionDocumentGroup.Other,
                ConcessionDocumentGroup.Termination,
            ]);
        });

        // The registry set is frozen at Open but still reports what it is
        // missing, and it is the only thing on screen until a termination
        // document is attached.
        it("still lists a required registry type as missing at Open", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zv,
                ConcessionStatus.Open,
                [],
                false,
            );

            // Assert
            expect(groups.map((group) => group.group)).toEqual([
                ConcessionDocumentGroup.Decisions,
            ]);
        });
    });
});

describe("toAvailableConcessionDocumentTypes by status", () => {
    describe("success", () => {
        it("offers only the other document and the three termination types at Open", () => {
            // Act
            const availableTypes = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [],
                false,
            );

            // Assert
            expect(availableTypes).toEqual([
                ConcessionDocumentType.Other,
                ConcessionDocumentType.TerminationAct,
                ConcessionDocumentType.HandoverProtocol,
                ConcessionDocumentType.TerminationOther,
            ]);
        });

        it("offers no termination type at Draft, where nothing can be terminated yet", () => {
            // Act
            const availableTypes = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                false,
            );

            // Assert
            expect(availableTypes).toEqual([
                ConcessionDocumentType.ContractOriginal,
                ConcessionDocumentType.ContractAnnex,
                ConcessionDocumentType.SubcontractingInfo,
                ConcessionDocumentType.ContractExecutionInfo,
                ConcessionDocumentType.Other,
            ]);
        });

        it.each([
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Terminated,
        ])("offers nothing at all in status %s", (status) => {
            // Act
            const availableTypes = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                status,
                [],
                false,
            );

            // Assert
            expect(availableTypes).toEqual([]);
        });
    });
});

const amendmentDocumentTypes: ConcessionDocumentType[] = [
    ConcessionDocumentType.AmendmentAgreement,
    ConcessionDocumentType.AmendmentAgreementAnnex,
    ConcessionDocumentType.AmendmentDirectorateOpinion,
    ConcessionDocumentType.AmendmentRecommendationsReport,
    ConcessionDocumentType.AmendmentDecision,
];

const terminationDocumentTypes: ConcessionDocumentType[] = [
    ConcessionDocumentType.TerminationAct,
    ConcessionDocumentType.HandoverProtocol,
    ConcessionDocumentType.TerminationOther,
];

describe("ConcessionDocumentGroup ordering", () => {
    describe("success", () => {
        it("places the amendment group after Other and before Termination", () => {
            // Act
            const groups = Object.values(ConcessionDocumentGroup);

            // Assert — an amendment precedes a termination in the life of a
            // contract.
            expect(groups.indexOf(ConcessionDocumentGroup.Amendment)).toBe(
                groups.indexOf(ConcessionDocumentGroup.Other) + 1,
            );
            expect(groups.indexOf(ConcessionDocumentGroup.Termination)).toBe(
                groups.indexOf(ConcessionDocumentGroup.Amendment) + 1,
            );
        });
    });
});

describe("toConcessionDocumentGroups inside an amendment", () => {
    describe("success", () => {
        it("lists only the споразумение as missing before it is attached", () => {
            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                true,
            );
            const amendmentSection = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Amendment,
            );

            // Assert
            expect(amendmentSection?.blocks).toEqual([
                {
                    type: ConcessionDocumentType.AmendmentAgreement,
                    isRequired: true,
                    isMissingRequiredDocument: true,
                    documents: [],
                },
            ]);
        });

        it("adds an optional amendment block only once it holds a document", () => {
            // Arrange
            const opinion = buildDocument(
                ConcessionDocumentType.AmendmentDirectorateOpinion,
            );

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [opinion],
                true,
            );
            const amendmentSection = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Amendment,
            );

            // Assert
            expect(amendmentSection?.blocks.map((block) => block.type)).toEqual(
                [
                    ConcessionDocumentType.AmendmentAgreement,
                    ConcessionDocumentType.AmendmentDirectorateOpinion,
                ],
            );
        });

        it("keeps a required block missing while it holds only a previous amendment's copy", () => {
            // Arrange
            const copiedAgreement = buildCopiedDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [copiedAgreement],
                true,
            );
            const amendmentSection = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Amendment,
            );
            const agreementBlock = amendmentSection?.blocks.find(
                (block) =>
                    block.type === ConcessionDocumentType.AmendmentAgreement,
            );

            // Assert — the copy stays listed, but the current amendment's act
            // is still reported missing.
            expect(agreementBlock?.documents).toEqual([copiedAgreement]);
            expect(agreementBlock?.isMissingRequiredDocument).toBe(true);
        });

        it("clears the missing mark once the current amendment attaches its own act beside the copy", () => {
            // Arrange
            const copiedAgreement = buildCopiedDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );
            const ownAgreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
                "own-agreement",
            );

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [copiedAgreement, ownAgreement],
                true,
            );
            const amendmentSection = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Amendment,
            );
            const agreementBlock = amendmentSection?.blocks.find(
                (block) =>
                    block.type === ConcessionDocumentType.AmendmentAgreement,
            );

            // Assert
            expect(agreementBlock?.documents).toEqual([
                copiedAgreement,
                ownAgreement,
            ]);
            expect(agreementBlock?.isMissingRequiredDocument).toBe(false);
        });

        it("shows the merged amendment documents on the original without asking for the missing ones", () => {
            // Arrange
            const agreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const groups = toConcessionDocumentGroups(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [agreement],
                false,
            );
            const amendmentSection = groups.find(
                (group) => group.group === ConcessionDocumentGroup.Amendment,
            );

            // Assert — read-only history, so nothing is listed as missing.
            expect(amendmentSection?.blocks).toEqual([
                {
                    type: ConcessionDocumentType.AmendmentAgreement,
                    isRequired: false,
                    isMissingRequiredDocument: false,
                    documents: [agreement],
                },
            ]);
        });
    });
});

describe("toAvailableConcessionDocumentTypes inside an amendment", () => {
    describe("success", () => {
        it("offers the amendment types and withholds the termination ones", () => {
            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                true,
            );

            // Assert
            for (const type of amendmentDocumentTypes) {
                expect(types).toContain(type);
            }
            for (const type of terminationDocumentTypes) {
                expect(types).not.toContain(type);
            }
        });

        it("still offers the contract and the other registry types, which the amendment is where an open concession changes", () => {
            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                true,
            );

            // Assert
            expect(types).toContain(ConcessionDocumentType.ContractOriginal);
            expect(types).toContain(ConcessionDocumentType.Other);
        });

        it("drops a single-instance amendment type once it holds a document", () => {
            // Arrange
            const agreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [agreement],
                true,
            );

            // Assert
            expect(types).not.toContain(
                ConcessionDocumentType.AmendmentAgreement,
            );
            expect(types).toContain(
                ConcessionDocumentType.AmendmentAgreementAnnex,
            );
        });

        it("still offers a single-instance amendment type holding only a previous amendment's copy", () => {
            // Arrange
            const copiedAgreement = buildCopiedDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [copiedAgreement],
                true,
            );

            // Assert — the current amendment must be able to attach its own act.
            expect(types).toContain(ConcessionDocumentType.AmendmentAgreement);
        });

        it("keeps holding back the contract whose copy stands in for the original inside the amendment", () => {
            // Arrange
            const contractCopy = buildCopiedDocument(
                ConcessionDocumentType.ContractOriginal,
            );

            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [contractCopy],
                true,
            );

            // Assert — a second upload revises the copy instead of creating a
            // sibling, so the type stays out of the dialog.
            expect(types).not.toContain(
                ConcessionDocumentType.ContractOriginal,
            );
        });

        it("withholds the amendment types from a draft concession that is not an amendment", () => {
            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Draft,
                [],
                false,
            );

            // Assert
            for (const type of amendmentDocumentTypes) {
                expect(types).not.toContain(type);
            }
        });

        it("offers no amendment type on a concession in force", () => {
            // Act
            const types = toAvailableConcessionDocumentTypes(
                ConcessionLaw.Zk,
                ConcessionStatus.Open,
                [],
                false,
            );

            // Assert
            expect(types).toEqual([
                ConcessionDocumentType.Other,
                ...terminationDocumentTypes,
            ]);
        });
    });
});

describe("canDeleteConcessionDocument for an amendment type", () => {
    describe("success", () => {
        it("returns false for the last споразумение inside an amendment", () => {
            // Arrange
            const agreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const canDelete = canDeleteConcessionDocument(
                ConcessionLaw.Zk,
                agreement,
                [agreement],
                true,
            );

            // Assert
            expect(canDelete).toBe(false);
        });

        it("returns true for an annex to the споразумение, which may be several", () => {
            // Arrange
            const annex = buildDocument(
                ConcessionDocumentType.AmendmentAgreementAnnex,
            );

            // Act
            const canDelete = canDeleteConcessionDocument(
                ConcessionLaw.Zk,
                annex,
                [annex],
                true,
            );

            // Assert
            expect(canDelete).toBe(true);
        });

        it("returns true for a previous amendment's copied споразумение, which is merged history", () => {
            // Arrange
            const copiedAgreement = buildCopiedDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );
            const ownAgreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
                "own-agreement",
            );

            // Act
            const canDelete = canDeleteConcessionDocument(
                ConcessionLaw.Zk,
                copiedAgreement,
                [copiedAgreement, ownAgreement],
                true,
            );

            // Assert
            expect(canDelete).toBe(true);
        });

        it("returns false for the amendment's own споразумение when only a previous amendment's copy would remain", () => {
            // Arrange
            const copiedAgreement = buildCopiedDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );
            const ownAgreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
                "own-agreement",
            );

            // Act
            const canDelete = canDeleteConcessionDocument(
                ConcessionLaw.Zk,
                ownAgreement,
                [copiedAgreement, ownAgreement],
                true,
            );

            // Assert — the copy cannot carry the current amendment's
            // requirement, so the own act is held back like the last one.
            expect(canDelete).toBe(false);
        });

        it("returns true for the same споразумение on a concession that is not an amendment", () => {
            // Arrange
            const agreement = buildDocument(
                ConcessionDocumentType.AmendmentAgreement,
            );

            // Act
            const canDelete = canDeleteConcessionDocument(
                ConcessionLaw.Zk,
                agreement,
                [agreement],
                false,
            );

            // Assert
            expect(canDelete).toBe(true);
        });
    });
});

describe("getConcessionDocumentGroupLabel", () => {
    describe("success", () => {
        it("returns the localized heading keyword of the group", () => {
            // Arrange
            const group = ConcessionDocumentGroup.Amendment;

            // Act
            const label = getConcessionDocumentGroupLabel(group);

            // Assert
            expect(label).toBe(str.concessions.documents.groups.amendment);
        });
    });
});
