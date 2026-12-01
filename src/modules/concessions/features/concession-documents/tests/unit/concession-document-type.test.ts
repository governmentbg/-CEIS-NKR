import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import { ConcessionDocument } from "../../domain/concession-document";
import {
    ConcessionDocumentType,
    getApplicableConcessionDocumentTypes,
    getConcessionDocumentTypeConfig,
    getRequiredConcessionAmendmentDocumentTypes,
    getRequiredConcessionDocumentTypes,
    isAmendmentConcessionDocumentType,
    isPreviousAmendmentConcessionDocument,
    isRequiredConcessionDocumentType,
    isTerminationConcessionDocumentType,
} from "../../domain/concession-document-type";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const description = "Концесионен договор";

describe("getRequiredConcessionDocumentTypes", () => {
    describe("success", () => {
        it("requires only the contract under ЗК, whose award decision stays on the procedure", () => {
            // Act
            const requiredTypes = getRequiredConcessionDocumentTypes(
                ConcessionLaw.Zk,
            );

            // Assert
            expect(requiredTypes).toEqual([
                ConcessionDocumentType.ContractOriginal,
            ]);
        });

        it("requires the contract and the selection decision under ЗВ", () => {
            // Act
            const requiredTypes = getRequiredConcessionDocumentTypes(
                ConcessionLaw.Zv,
            );

            // Assert
            expect(requiredTypes).toEqual([
                ConcessionDocumentType.ContractOriginal,
                ConcessionDocumentType.SelectionDecision,
            ]);
        });

        it.each([ConcessionLaw.Zuchk, ConcessionLaw.Zpb])(
            "requires only the contract under %s, whose awarding decision is optional",
            (law) => {
                // Act
                const requiredTypes = getRequiredConcessionDocumentTypes(law);

                // Assert
                expect(requiredTypes).toEqual([
                    ConcessionDocumentType.ContractOriginal,
                ]);
            },
        );
    });
});

describe("getApplicableConcessionDocumentTypes", () => {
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
            "leaves the decision types $law does not know out of the offered set",
            ({ law, inapplicableTypes }) => {
                // Act
                const applicableTypes =
                    getApplicableConcessionDocumentTypes(law);

                // Assert
                for (const type of inapplicableTypes) {
                    expect(applicableTypes).not.toContain(type);
                }
                expect(applicableTypes).toContain(
                    ConcessionDocumentType.ContractOriginal,
                );
                expect(applicableTypes).toContain(ConcessionDocumentType.Other);
            },
        );
    });
});

describe("getConcessionDocumentTypeConfig", () => {
    describe("success", () => {
        it("holds the contract to a single document per concession", () => {
            // Act
            const config = getConcessionDocumentTypeConfig(
                ConcessionLaw.Zk,
                ConcessionDocumentType.ContractOriginal,
            );

            // Assert
            expect(config).toEqual({
                isApplicable: true,
                isRequired: true,
                isMultiple: false,
            });
        });

        it("returns the «условно» types as optional and repeatable", () => {
            // Arrange
            const conditionalTypes = [
                ConcessionDocumentType.ContractAnnex,
                ConcessionDocumentType.SubcontractingInfo,
                ConcessionDocumentType.ContractExecutionInfo,
            ];

            // Act & Assert
            for (const type of conditionalTypes) {
                expect(
                    getConcessionDocumentTypeConfig(ConcessionLaw.Zk, type),
                ).toEqual({
                    isApplicable: true,
                    isRequired: false,
                    isMultiple: true,
                });
            }
        });
    });
});

describe("ConcessionDocument.create", () => {
    describe("success", () => {
        it("opens the document with its first active version", () => {
            // Act
            const result = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.ContractOriginal,
                description,
                documentId,
            });

            // Assert
            expectSuccessResult(result);
            const concessionDocument = result.value;
            expect(concessionDocument.concessionId).toBe(concessionId);
            expect(concessionDocument.type).toBe(
                ConcessionDocumentType.ContractOriginal,
            );
            expect(concessionDocument.description).toBe(description);
            expect(concessionDocument.isPublic).toBe(true);
            expect(concessionDocument.isPersisted).toBe(false);
            expect(concessionDocument.activeEntry?.documentId).toBe(documentId);
        });
    });

    describe("failure", () => {
        it("rejects a type the concession's law does not know", () => {
            // Act
            const result = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.GrantDecision,
                description,
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["type"]],
            });
        });

        it("rejects an empty description", () => {
            // Act
            const result = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zuchk,
                type: ConcessionDocumentType.SelectionDecision,
                description: "   ",
                documentId,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["description"]],
            });
        });
    });
});

describe("ConcessionDocument.addVersion", () => {
    describe("success", () => {
        it("supersedes the previous version and leaves exactly one active", () => {
            // Arrange
            const createResult = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.ContractOriginal,
                description,
                documentId,
            });
            expectSuccessResult(createResult);
            const concessionDocument = createResult.value;
            const nextDocumentId = "019ee082-1de6-7000-a92b-01af505a2bb8";

            // Act
            const result = concessionDocument.addVersion(nextDocumentId);

            // Assert
            expectSuccessResult(result);
            expect(concessionDocument.entries).toHaveLength(2);
            expect(
                concessionDocument.entries.filter((entry) => entry.isActive),
            ).toHaveLength(1);
            expect(concessionDocument.activeEntry?.documentId).toBe(
                nextDocumentId,
            );
        });

        it("keeps an entry added before persistence out of the updated set", () => {
            // Arrange
            const createResult = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.ContractOriginal,
                description,
                documentId,
            });
            expectSuccessResult(createResult);
            const concessionDocument = createResult.value;

            // Act
            expectSuccessResult(
                concessionDocument.addVersion(
                    "019ee082-1de6-7000-a92b-01af505a2bba",
                ),
            );
            expectSuccessResult(
                concessionDocument.addVersion(
                    "019ee082-1de6-7000-a92b-01af505a2bbb",
                ),
            );

            // Assert — an entry the repository still has to insert must never
            // also be queued for an update of a row that does not exist yet.
            const addedIds = concessionDocument.addedEntries.map(
                (entry) => entry.id,
            );
            const updatedIds = concessionDocument.updatedEntries.map(
                (entry) => entry.id,
            );
            expect(addedIds).toHaveLength(3);
            expect(updatedIds).toHaveLength(0);
        });
    });

    describe("failure", () => {
        it("refuses a deleted document", () => {
            // Arrange
            const createResult = ConcessionDocument.create({
                concessionId,
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.Other,
                description,
                documentId,
            });
            expectSuccessResult(createResult);
            const concessionDocument = createResult.value;
            expectSuccessResult(concessionDocument.delete());

            // Act
            const result = concessionDocument.addVersion(
                "019ee082-1de6-7000-a92b-01af505a2bb9",
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

const allLaws = [
    ConcessionLaw.Zk,
    ConcessionLaw.Zuchk,
    ConcessionLaw.Zpb,
    ConcessionLaw.Zv,
];

const terminationTypes = [
    ConcessionDocumentType.TerminationAct,
    ConcessionDocumentType.HandoverProtocol,
    ConcessionDocumentType.TerminationOther,
];

describe("isTerminationConcessionDocumentType", () => {
    describe("success", () => {
        it("returns true for the three types that evidence a termination", () => {
            // Act & Assert
            for (const type of terminationTypes) {
                expect(isTerminationConcessionDocumentType(type)).toBe(true);
            }
        });

        it("returns false for «Друг документ», which the family does not replace", () => {
            // Act & Assert
            expect(
                isTerminationConcessionDocumentType(
                    ConcessionDocumentType.Other,
                ),
            ).toBe(false);
        });
    });
});

describe("termination document types", () => {
    describe("success", () => {
        it.each(allLaws)(
            "offers all three as applicable, optional and repeatable under %s",
            (law) => {
                // Act & Assert
                for (const type of terminationTypes) {
                    expect(getConcessionDocumentTypeConfig(law, type)).toEqual({
                        isApplicable: true,
                        isRequired: false,
                        isMultiple: true,
                    });
                }
            },
        );

        // A termination type marked required would make every concession
        // unpublishable until it held its own termination act, since
        // isRequired feeds the publish gate alone.
        it.each(allLaws)(
            "never requires a termination type for publishing under %s",
            (law) => {
                // Act
                const requiredTypes = getRequiredConcessionDocumentTypes(law);

                // Assert
                for (const type of terminationTypes) {
                    expect(requiredTypes).not.toContain(type);
                }
            },
        );

        it.each(allLaws)(
            "lists all three among the applicable types under %s",
            (law) => {
                // Act
                const applicableTypes =
                    getApplicableConcessionDocumentTypes(law);

                // Assert
                for (const type of terminationTypes) {
                    expect(applicableTypes).toContain(type);
                }
            },
        );
    });
});

const amendmentTypes: ConcessionDocumentType[] = [
    ConcessionDocumentType.AmendmentAgreement,
    ConcessionDocumentType.AmendmentAgreementAnnex,
    ConcessionDocumentType.AmendmentDirectorateOpinion,
    ConcessionDocumentType.AmendmentRecommendationsReport,
    ConcessionDocumentType.AmendmentDecision,
];

const zkOnlyAmendmentTypes = [
    ConcessionDocumentType.AmendmentDirectorateOpinion,
    ConcessionDocumentType.AmendmentRecommendationsReport,
];

const specialLaws = [ConcessionLaw.Zuchk, ConcessionLaw.Zpb, ConcessionLaw.Zv];

describe("isAmendmentConcessionDocumentType", () => {
    describe("success", () => {
        it("returns true for the five types that evidence an amendment", () => {
            // Act & Assert
            for (const type of amendmentTypes) {
                expect(isAmendmentConcessionDocumentType(type)).toBe(true);
            }
        });

        it("returns false for every other type, termination included", () => {
            // Arrange
            const otherTypes = Object.values(ConcessionDocumentType).filter(
                (type) => !amendmentTypes.includes(type),
            );

            // Act & Assert
            for (const type of otherTypes) {
                expect(isAmendmentConcessionDocumentType(type)).toBe(false);
            }
        });
    });
});

describe("concessionDocumentTypeConfig for the amendment types", () => {
    describe("success", () => {
        it.each(allLaws)(
            "holds the споразумение and the решение to one row each under %s",
            (law) => {
                // Act
                const agreement = getConcessionDocumentTypeConfig(
                    law,
                    ConcessionDocumentType.AmendmentAgreement,
                );
                const decision = getConcessionDocumentTypeConfig(
                    law,
                    ConcessionDocumentType.AmendmentDecision,
                );

                // Assert — a second upload of the same act is a new version, not a
                // sibling.
                expect(agreement).toEqual({
                    isApplicable: true,
                    isRequired: false,
                    isMultiple: false,
                });
                expect(decision).toEqual({
                    isApplicable: true,
                    isRequired: false,
                    isMultiple: false,
                });
            },
        );

        it.each(allLaws)(
            "allows several annexes to the споразумение under %s",
            (law) => {
                // Act
                const config = getConcessionDocumentTypeConfig(
                    law,
                    ConcessionDocumentType.AmendmentAgreementAnnex,
                );

                // Assert
                expect(config).toEqual({
                    isApplicable: true,
                    isRequired: false,
                    isMultiple: true,
                });
            },
        );

        // Applicable whatever the threshold: «при концесия над прага» is a
        // condition the matrix deliberately does not model, and both types are
        // optional in any case.
        it("offers the становище and the справка under ЗК regardless of the threshold", () => {
            // Act & Assert
            for (const type of zkOnlyAmendmentTypes) {
                expect(
                    getConcessionDocumentTypeConfig(ConcessionLaw.Zk, type),
                ).toEqual({
                    isApplicable: true,
                    isRequired: false,
                    isMultiple: true,
                });
            }
        });

        it.each(specialLaws)(
            "withholds the ЗК-only становище and справка under %s",
            (law) => {
                // Act & Assert
                for (const type of zkOnlyAmendmentTypes) {
                    expect(
                        getConcessionDocumentTypeConfig(law, type).isApplicable,
                    ).toBe(false);
                }
            },
        );

        // isRequired feeds the award notice's publish gate alone, where neither
        // act can possibly exist yet.
        it.each(allLaws)(
            "never requires an amendment type for publishing under %s",
            (law) => {
                // Act
                const requiredTypes = getRequiredConcessionDocumentTypes(law);

                // Assert
                for (const type of amendmentTypes) {
                    expect(requiredTypes).not.toContain(type);
                }
            },
        );
    });
});

describe("getRequiredConcessionAmendmentDocumentTypes", () => {
    describe("success", () => {
        it("requires only the споразумение", () => {
            // Act
            const requiredTypes = getRequiredConcessionAmendmentDocumentTypes();

            // Assert
            expect(requiredTypes).toEqual([
                ConcessionDocumentType.AmendmentAgreement,
            ]);
        });
    });
});

describe("isPreviousAmendmentConcessionDocument", () => {
    describe("success", () => {
        it("returns true for a copied amendment type inside an amendment", () => {
            // Act
            const isPrevious = isPreviousAmendmentConcessionDocument({
                type: ConcessionDocumentType.AmendmentAgreement,
                sourceConcessionDocumentId: documentId,
                isAmendment: true,
            });

            // Assert
            expect(isPrevious).toBe(true);
        });

        it("returns false for an act attached inside the amendment itself", () => {
            // Act
            const isPrevious = isPreviousAmendmentConcessionDocument({
                type: ConcessionDocumentType.AmendmentAgreement,
                sourceConcessionDocumentId: null,
                isAmendment: true,
            });

            // Assert
            expect(isPrevious).toBe(false);
        });

        it("returns false for a copied non-amendment type, which the copy stands in for", () => {
            // Act
            const isPrevious = isPreviousAmendmentConcessionDocument({
                type: ConcessionDocumentType.ContractOriginal,
                sourceConcessionDocumentId: documentId,
                isAmendment: true,
            });

            // Assert
            expect(isPrevious).toBe(false);
        });

        it("returns false outside an amendment, where the merged acts are plain history", () => {
            // Act
            const isPrevious = isPreviousAmendmentConcessionDocument({
                type: ConcessionDocumentType.AmendmentAgreement,
                sourceConcessionDocumentId: documentId,
                isAmendment: false,
            });

            // Assert
            expect(isPrevious).toBe(false);
        });
    });
});

describe("isRequiredConcessionDocumentType", () => {
    describe("success", () => {
        it.each(allLaws)(
            "requires the споразумение inside an amendment under %s",
            (law) => {
                // Act
                const isRequired = isRequiredConcessionDocumentType({
                    law,
                    type: ConcessionDocumentType.AmendmentAgreement,
                    isAmendment: true,
                });

                // Assert
                expect(isRequired).toBe(true);
            },
        );

        it.each(allLaws)(
            "does not require the решение inside an amendment under %s",
            (law) => {
                // Act
                const isRequired = isRequiredConcessionDocumentType({
                    law,
                    type: ConcessionDocumentType.AmendmentDecision,
                    isAmendment: true,
                });

                // Assert
                expect(isRequired).toBe(false);
            },
        );

        it("returns false for the same type on a concession that is not an amendment, where it is merged history", () => {
            // Act
            const isRequired = isRequiredConcessionDocumentType({
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.AmendmentAgreement,
                isAmendment: false,
            });

            // Assert
            expect(isRequired).toBe(false);
        });

        it("returns false for an optional amendment type inside an amendment", () => {
            // Act
            const isRequired = isRequiredConcessionDocumentType({
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.AmendmentAgreementAnnex,
                isAmendment: true,
            });

            // Assert
            expect(isRequired).toBe(false);
        });

        it("still requires the contract inside an amendment, which the matrix answers", () => {
            // Act
            const isRequired = isRequiredConcessionDocumentType({
                law: ConcessionLaw.Zk,
                type: ConcessionDocumentType.ContractOriginal,
                isAmendment: true,
            });

            // Assert
            expect(isRequired).toBe(true);
        });
    });
});
