import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionModificationGround } from "@/building-blocks/domain/concession-modification-ground";
import { ConcessionNoticeRegime } from "@/building-blocks/domain/concession-notice-regime";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { failureKind } from "@/building-blocks/domain/result";
import { TedPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    ConcessionPublication,
    type ConcessionPublicationRoutingCase,
    type CreateConcessionPublicationInput,
    type ResolveConcessionPublicationFormKeyInput,
    type ZkConcessionOrigin,
} from "../../domain/concession-publication";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";
import { ConcessionPublicationStatus } from "../../domain/concession-publication-status";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const deferredAt = new Date("2026-10-16T09:30:00.000Z");
const publicationFormId = "019ee082-1de6-7000-a92b-01af505a2bb7";
const standardRegimes: readonly ConcessionNoticeRegime[] = [
    ConcessionNoticeRegime.Standard,
];
const lightRegimes: readonly ConcessionNoticeRegime[] = [
    ConcessionNoticeRegime.Light,
];
const mixedRegimes: readonly ConcessionNoticeRegime[] = [
    ConcessionNoticeRegime.Light,
    ConcessionNoticeRegime.Standard,
];

function buildSubmittedAwardNotice(): ConcessionPublication {
    const createResult = ConcessionPublication.create({
        concessionId,
        publicationFormId,
        formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        isAboveEuropeanThreshold: false,
        regimes: standardRegimes,
    });
    expectSuccessResult(createResult);
    createResult.value.syncStatus(ConcessionPublicationStatus.Submitted);

    return createResult.value;
}

describe("ConcessionPublication.resolveConcessionPublicationFormKeys", () => {
    describe("success", () => {
        it("announces a ЗК concession above the European threshold on the TED award notice", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.TedAwardNotice,
            ]);
        });

        it.each<{
            readonly input: ResolveConcessionPublicationFormKeyInput;
            readonly expectedFormKey: ConcessionPublicationFormKey;
        }>([
            {
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                },
                expectedFormKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            },
            {
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zuchk,
                },
                expectedFormKey:
                    ConcessionPublicationFormKey.BgZuchkAwardNotice,
            },
            {
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zpb,
                },
                expectedFormKey:
                    ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
            },
            {
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zv,
                },
                expectedFormKey:
                    ConcessionPublicationFormKey.BgZvOpenConcessionLot,
            },
        ])(
            "announces a $input.law concession on its Bulgarian award notice",
            ({ input, expectedFormKey }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys(
                        input,
                    );

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual([expectedFormKey]);
                expect(result.value).not.toContain(
                    ConcessionPublicationFormKey.TedAwardNotice,
                );
            },
        );

        // The TED key is the eForms subtype the notice serializes to, so its
        // value is load-bearing rather than a label: a change to it changes the
        // notice type TED receives.
        it("routes the TED award notice to the eForms subtype-32 form key", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(["ted:can-32"]);
            expect(result.value).toEqual([
                TedPublicationFormKey.ConcessionAwardNotice,
            ]);
        });

        // Asserted case by case rather than through a shared table, so the
        // amendment-notice set cannot silently widen: every route is named here
        // and only here — including each of the six legal grounds, because the
        // two that oblige an Official Journal notice and the four that do not are
        // the whole of the rule Article 43(1) states.
        it.each<{
            readonly ground: ConcessionModificationGround;
        }>([
            {
                ground: ConcessionModificationGround.AdditionalWorksServices,
            },
            {
                ground: ConcessionModificationGround.UnforeseenCircumstances,
            },
        ])(
            "announces a ЗК amendment above the European threshold on the TED contract-modification notice for ground $ground",
            ({ ground }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AmendmentNotice,
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Procedure,
                        isAboveEuropeanThreshold: true,
                        regimes: standardRegimes,
                        modificationGround: ground,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual([
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ]);
                expect(result.value).toEqual(["ted:can-modif-40"]);
            },
        );

        it.each<{
            readonly ground: ConcessionModificationGround;
        }>([
            { ground: ConcessionModificationGround.ReviewClause },
            { ground: ConcessionModificationGround.NonSubstantial },
            { ground: ConcessionModificationGround.DeMinimis },
            {
                ground: ConcessionModificationGround.ConcessionaireReplacement,
            },
        ])(
            "announces a ЗК amendment above the European threshold on the Bulgarian amendment notice for ground $ground",
            ({ ground }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AmendmentNotice,
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Procedure,
                        isAboveEuropeanThreshold: true,
                        regimes: standardRegimes,
                        modificationGround: ground,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual([
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ]);
            },
        );

        it("announces a ЗК amendment below the European threshold on the Bulgarian amendment notice", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            ]);
        });

        // A migrated ЗК concession awarded after a procedure the previous
        // registry does not hold is routed exactly as a procedure-born one
        // (docs/adr/migration/migration-0007-legacy-concessions-migration.md).
        it("announces a migrated ЗК concession without its procedure on the Bulgarian award notice below the threshold", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.LegacyProcedure,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgZkAwardNotice,
            ]);
        });

        it("announces an amendment of a migrated ЗК concession without its procedure on the Bulgarian amendment notice", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.LegacyProcedure,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            ]);
        });

        it("routes an amendment of a migrated ЗК concession without its procedure above the threshold by its ground, as a procedure-born one", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.LegacyProcedure,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                    modificationGround:
                        ConcessionModificationGround.UnforeseenCircumstances,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.TedAmendmentNotice,
            ]);
        });

        it("announces a ЗУЧК amendment on the Bulgarian amendment notice", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zuchk,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            ]);
        });

        // A ЗПБ/ЗВ amendment reuses the opening Формуляр as a corrigendum, so
        // both families converge on the one open-lot key per law
        // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it("announces a ЗПБ amendment on the opening Формуляр's own key", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zpb,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
            ]);
        });

        it("announces a ЗВ amendment on the opening Формуляр's own key", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zv,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgZvOpenConcessionLot,
            ]);
        });
    });

    describe("failure", () => {
        it("refuses a ЗК amendment above the European threshold with no legal ground", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.amendmentModificationGroundMissing,
            );
        });

        it("refuses a ЗК concession whose European threshold is unresolved", () => {
            // Act — the union forbids this at compile time, so the runtime guard
            // is what protects a caller that reached the domain with raw data.
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: null,
                    regimes: standardRegimes,
                } as unknown as ResolveConcessionPublicationFormKeyInput);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionPublication.listCandidateFormKeys", () => {
    describe("success", () => {
        it("offers the two forms a ЗК amendment above the European threshold routes between", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expect(candidates).toEqual({
                officialJournal: [
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
                national: [
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ],
            });
        });

        it("returns null once the amendment holds a ground, because the routing decides", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
                modificationGround: ConcessionModificationGround.NonSubstantial,
            });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null for a ЗК amendment below the European threshold", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: false,
                regimes: standardRegimes,
            });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null for a special-law amendment, whose law routes to one form", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zuchk,
            });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null for an award notice, whose routing has one form per case", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expect(candidates).toBeNull();
        });
    });
});

describe("ConcessionPublication.create", () => {
    describe("success", () => {
        it("links a draft award notice to the concession and its form", () => {
            // Arrange
            const formKey = ConcessionPublicationFormKey.BgZuchkAwardNotice;

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                law: ConcessionLaw.Zuchk,
            });

            // Assert
            expectSuccessResult(result);
            const link = result.value;
            expect(link.concessionId).toBe(concessionId);
            expect(link.publicationFormId).toBe(publicationFormId);
            expect(link.formKey).toBe(formKey);
            expect(link.kind).toBe(ConcessionPublicationKind.AwardNotice);
            expect(link.status).toBe(ConcessionPublicationStatus.Draft);
            expect(link.publishedAt).toBeNull();
            expect(link.correctsPublicationId).toBeNull();
            expect(link.isAmendmentNotice).toBe(false);
        });

        it("links a draft amendment notice to the publication it follows", () => {
            // Arrange
            const formKey =
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice;
            const correctsPublicationId =
                "019ee082-1de6-7000-a92b-01af505a2bb8";

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                kind: ConcessionPublicationKind.AmendmentNotice,
                correctsPublicationId,
                law: ConcessionLaw.Zuchk,
            });

            // Assert
            expectSuccessResult(result);
            const link = result.value;
            expect(link.formKey).toBe(formKey);
            expect(link.kind).toBe(ConcessionPublicationKind.AmendmentNotice);
            expect(link.isAmendmentNotice).toBe(true);
            expect(link.correctsPublicationId).toBe(correctsPublicationId);
            expect(link.modificationGround).toBeNull();
        });

        it("records the ground that routed an amendment notice to the Official Journal", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                modificationGround:
                    ConcessionModificationGround.AdditionalWorksServices,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.modificationGround).toBe(
                ConcessionModificationGround.AdditionalWorksServices,
            );
        });

        it("records a ground that routed an amendment notice to the national form", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                modificationGround: ConcessionModificationGround.DeMinimis,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.modificationGround).toBe(
                ConcessionModificationGround.DeMinimis,
            );
        });

        it("leaves the ground unset on a national amendment notice whose routing had no choice", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: false,
                regimes: standardRegimes,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.modificationGround).toBeNull();
        });
    });

    describe("failure", () => {
        it("rejects a ground on an award notice, whose routing never asks for one", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        it("rejects a ground that routes nationally against the Official Journal form", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                modificationGround: ConcessionModificationGround.ReviewClause,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        it("rejects a ground that obliges an Official Journal notice against the national form", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                modificationGround:
                    ConcessionModificationGround.UnforeseenCircumstances,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        // An unknown ground is not in the Official Journal set, so without its
        // own gate it would route to the national form and persist — the
        // register recording a legal ground Article 43(1) does not state.
        it("rejects a ground outside the six Article 43(1) grounds", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                modificationGround:
                    "NOT_A_GROUND" as ConcessionModificationGround,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        it("rejects the Official Journal amendment form with no ground to have routed it there", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        it("rejects a link without a form key", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: "   " as ConcessionPublicationFormKey,
                law: ConcessionLaw.Zuchk,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects a link to a form key outside the supported award notices", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    "bg:zk-concession-termination-notice" as ConcessionPublicationFormKey,
                law: ConcessionLaw.Zuchk,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        // A key from the other notice family passes every ground check — both
        // families hold keys whose case asks for no ground — so the re-run
        // routing is its own gate: without it an award link could persist an
        // amendment form and publish the wrong notice type.
        it.each<{
            readonly kind: ConcessionPublicationKind;
            readonly formKey: ConcessionPublicationFormKey;
        }>([
            {
                kind: ConcessionPublicationKind.AwardNotice,
                formKey: ConcessionPublicationFormKey.TedAmendmentNotice,
            },
            {
                kind: ConcessionPublicationKind.AwardNotice,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            },
            {
                kind: ConcessionPublicationKind.AmendmentNotice,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
            },
            {
                kind: ConcessionPublicationKind.AmendmentNotice,
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            },
        ])(
            "rejects the $formKey form on a $kind link, whose routing cannot produce it",
            ({ kind, formKey }) => {
                // Act
                const result = ConcessionPublication.create({
                    concessionId,
                    publicationFormId,
                    formKey,
                    kind,
                    law: ConcessionLaw.Zuchk,
                });

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["formKey"]],
                });
            },
        );

        // The national amendment form also serves ЗК below the threshold and
        // ЗУЧК, whose routing asks no question — a valid national ground would
        // route a ЗК-above amendment to this very key, so only the law and
        // threshold expose that this case never asked for one.
        it.each<{
            readonly caseName: string;
            readonly routingCase: ConcessionPublicationRoutingCase;
        }>([
            {
                caseName: "a ЗУЧК amendment",
                routingCase: { law: ConcessionLaw.Zuchk },
            },
            {
                caseName: "a ЗК amendment below the European threshold",
                routingCase: {
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                },
            },
        ])(
            "rejects a ground on the national amendment form of $caseName, whose routing had no choice",
            ({ routingCase }) => {
                // Act — the union forbids the pair at compile time, so the runtime
                // guard is what protects a caller that reached the domain with raw
                // data.
                const result = ConcessionPublication.create({
                    concessionId,
                    publicationFormId,
                    formKey:
                        ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    ...routingCase,
                    modificationGround: ConcessionModificationGround.DeMinimis,
                } as unknown as CreateConcessionPublicationInput);

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["modificationGround"]],
                });
            },
        );

        it("rejects the national amendment form of a ЗК amendment above the threshold with no ground recorded", () => {
            // Act — the routing had two forms to choose between, so a notice on
            // either of them must carry the ground that chose it.
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["modificationGround"]],
            });
        });

        it("refuses a ЗК link whose European threshold is unresolved", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: null,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionPublication.syncStatus", () => {
    describe("success", () => {
        it("stamps the publication date the first time the notice is published", () => {
            // Arrange
            const createResult = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });
            expectSuccessResult(createResult);
            const link = createResult.value;
            const publishedAt = new Date("2026-07-11T09:00:00.000Z");
            const redeliveredPublishedAt = new Date("2026-08-01T09:00:00.000Z");

            // Act
            link.syncStatus(ConcessionPublicationStatus.Published, publishedAt);
            link.syncStatus(
                ConcessionPublicationStatus.Published,
                redeliveredPublishedAt,
            );

            // Assert — the first stamp wins, so a redelivered event cannot move it.
            expect(link.status).toBe(ConcessionPublicationStatus.Published);
            expect(link.publishedAt).toEqual(publishedAt);
        });
    });
});

describe("ConcessionPublication.stampPublishedIdentity", () => {
    function buildLink(): ConcessionPublication {
        const createResult = ConcessionPublication.create({
            concessionId,
            publicationFormId,
            formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            law: ConcessionLaw.Zk,
            origin: ConcessionOrigin.Procedure,
            isAboveEuropeanThreshold: false,
            regimes: standardRegimes,
        });
        expectSuccessResult(createResult);

        return createResult.value;
    }

    describe("success", () => {
        it("stamps the provider's own publication number when one is given", () => {
            // Arrange
            const link = buildLink();
            const noticeIdentifier = "0099887766-2026";
            const publicationNumber = "2026/S 123-456789";

            // Act — a mint sequence offered alongside a real one must be ignored.
            link.stampPublishedIdentity(noticeIdentifier, publicationNumber, 7);

            // Assert
            expect(link.noticeIdentifier).toBe(noticeIdentifier);
            expect(link.publicationNumber).toBe(publicationNumber);
        });

        it("mints a placeholder shaped F-XXXXXX when the provider gives none and none is stamped yet", () => {
            // Arrange
            const link = buildLink();

            // Act
            link.stampPublishedIdentity(null, null, 123);

            // Assert
            expect(link.publicationNumber).toBe("F-000123");
        });

        it("widens past six digits rather than truncating a sequence that exceeds it", () => {
            // Arrange
            const link = buildLink();

            // Act
            link.stampPublishedIdentity(null, null, 1_234_567);

            // Assert
            expect(link.publicationNumber).toBe("F-1234567");
        });

        it("does not mint a second time once a value is already stamped", () => {
            // Arrange
            const link = buildLink();
            link.stampPublishedIdentity(null, null, 1);

            // Act — a redelivery that finds the provider still silent must not
            // burn a second sequence value or move the number already stamped.
            link.stampPublishedIdentity(null, null, 999);

            // Assert
            expect(link.publicationNumber).toBe("F-000001");
        });

        it("does not mint when no sequence is offered", () => {
            // Arrange
            const link = buildLink();

            // Act
            link.stampPublishedIdentity(null, null);

            // Assert
            expect(link.publicationNumber).toBeNull();
        });
    });
});

describe("ConcessionPublication.ensureReadyToSubmit", () => {
    describe("success", () => {
        it("accepts a link whose last synced status is ReadyToSubmit", () => {
            // Arrange
            const createResult = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });
            expectSuccessResult(createResult);
            createResult.value.syncStatus(
                ConcessionPublicationStatus.ReadyToSubmit,
            );

            // Act
            const result = createResult.value.ensureReadyToSubmit();

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it("refuses a link whose last synced status is still Draft", () => {
            // Arrange
            const createResult = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });
            expectSuccessResult(createResult);

            // Act
            const result = createResult.value.ensureReadyToSubmit();

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
        });
    });
});

describe("ConcessionPublication.recordStateGazetteIssue", () => {
    function buildLink(
        status: ConcessionPublicationStatus = ConcessionPublicationStatus.Submitted,
    ): ConcessionPublication {
        const createResult = ConcessionPublication.create({
            concessionId,
            publicationFormId,
            formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
            law: ConcessionLaw.Zk,
            origin: ConcessionOrigin.Procedure,
            isAboveEuropeanThreshold: false,
            regimes: standardRegimes,
        });
        expectSuccessResult(createResult);
        createResult.value.syncStatus(status);

        return createResult.value;
    }

    describe("success", () => {
        it("records the issue that carried the notice", () => {
            // Arrange
            const link = buildLink();
            const stateGazetteIssueNumber = "бр. 62 от 2026 г.";
            const stateGazetteIssueDate = new Date("2026-07-28T00:00:00.000Z");

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(link.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
            expect(link.stateGazetteIssueDate).toEqual(stateGazetteIssueDate);
        });

        it("trims the issue number", () => {
            // Arrange
            const link = buildLink();
            const stateGazetteIssueNumber = "бр. 62";

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: `  ${stateGazetteIssueNumber}  `,
                stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
            });

            // Assert
            expectSuccessResult(result);
            expect(link.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
        });

        // The notice reaches the Gazette out of band, so a lawful issue may
        // predate both the confirmation and the submission by any margin.
        it("accepts an issue dated years before the confirmation", () => {
            // Arrange
            const link = buildLink();
            const stateGazetteIssueDate = new Date("2019-02-01T00:00:00.000Z");

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 10 от 2019 г.",
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(link.stateGazetteIssueDate).toEqual(stateGazetteIssueDate);
        });
    });

    describe("failure", () => {
        it.each(["", "   "])(
            "rejects the blank issue number %p",
            (stateGazetteIssueNumber) => {
                // Arrange
                const link = buildLink();

                // Act
                const result = link.recordStateGazetteIssue({
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
                });

                // Assert
                expectFailureResult(result, {
                    kind: failureKind.validation,
                    issuePaths: [["stateGazetteIssueNumber"]],
                });
            },
        );

        // The unanswered date reaches the entity rather than being stopped at the
        // wire, so the officer gets the same localized required message under the
        // field that a blank issue number gets, against that field's own path.
        it("rejects a missing issue date", () => {
            // Arrange
            const link = buildLink();

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                stateGazetteIssueDate: null,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(link.stateGazetteIssueNumber).toBeNull();
            expect(link.stateGazetteIssueDate).toBeNull();
        });

        it("rejects an issue number longer than the specification allows", () => {
            // Arrange
            const link = buildLink();
            const stateGazetteIssueNumber = "1".repeat(21);

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueNumber"]],
            });
        });

        it.each([
            ConcessionPublicationStatus.Draft,
            ConcessionPublicationStatus.ReadyToSubmit,
            ConcessionPublicationStatus.Submitting,
            ConcessionPublicationStatus.Published,
            ConcessionPublicationStatus.PublicationFailed,
        ])("refuses a notice whose status is %p", (status) => {
            // Arrange
            const link = buildLink(status);

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(link.stateGazetteIssueNumber).toBeNull();
            expect(link.stateGazetteIssueDate).toBeNull();
        });

        it("refuses a notice already published without its issue", () => {
            // Arrange
            const link = buildLink();
            expectSuccessResult(link.deferStateGazetteIssue(deferredAt));

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(link.stateGazetteIssueNumber).toBeNull();
        });

        it("rejects an issue dated in the future", () => {
            // Arrange
            const link = buildLink();
            const stateGazetteIssueDate = new Date(Date.now() + 86_400_000);

            // Act
            const result = link.recordStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(link.stateGazetteIssueNumber).toBeNull();
        });
    });
});

describe("ConcessionPublication.deferStateGazetteIssue", () => {
    describe("success", () => {
        it("stamps the deferral on a submitted notice", () => {
            // Arrange
            const link = buildSubmittedAwardNotice();

            // Act
            const result = link.deferStateGazetteIssue(deferredAt);

            // Assert
            expectSuccessResult(result);
            expect(link.stateGazetteIssueDeferredAt).toEqual(deferredAt);
            expect(link.stateGazetteIssueNumber).toBeNull();
            expect(link.stateGazetteIssueDate).toBeNull();
        });
    });

    describe("failure", () => {
        it.each([
            ConcessionPublicationStatus.Draft,
            ConcessionPublicationStatus.ReadyToSubmit,
            ConcessionPublicationStatus.Submitting,
            ConcessionPublicationStatus.Published,
            ConcessionPublicationStatus.PublicationFailed,
        ])("refuses a notice whose status is %p", (status) => {
            // Arrange
            const link = buildSubmittedAwardNotice();
            link.syncStatus(status);

            // Act
            const result = link.deferStateGazetteIssue(deferredAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(link.stateGazetteIssueDeferredAt).toBeNull();
        });

        it("refuses a notice already published without its issue", () => {
            // Arrange
            const link = buildSubmittedAwardNotice();
            expectSuccessResult(link.deferStateGazetteIssue(deferredAt));

            // Act
            const result = link.deferStateGazetteIssue(
                new Date("2026-10-17T09:30:00.000Z"),
            );

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(link.stateGazetteIssueDeferredAt).toEqual(deferredAt);
        });

        it("refuses a notice whose issue is already recorded", () => {
            // Arrange
            const link = buildSubmittedAwardNotice();
            expectSuccessResult(
                link.recordStateGazetteIssue({
                    stateGazetteIssueNumber: "бр. 62 от 2026 г.",
                    stateGazetteIssueDate: new Date("2026-07-28T00:00:00.000Z"),
                }),
            );

            // Act
            const result = link.deferStateGazetteIssue(deferredAt);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.publicationNotAwaitingConfirmation,
            );
            expect(link.stateGazetteIssueDeferredAt).toBeNull();
        });
    });
});

describe("ConcessionPublication.recordDeferredStateGazetteIssue", () => {
    const stateGazetteIssueNumber = "бр. 84 от 2026 г.";
    const stateGazetteIssueDate = new Date("2026-10-14T00:00:00.000Z");

    function buildDeferred(): ConcessionPublication {
        const link = buildSubmittedAwardNotice();
        expectSuccessResult(link.deferStateGazetteIssue(deferredAt));
        link.syncStatus(ConcessionPublicationStatus.Published);

        return link;
    }

    describe("success", () => {
        it("records the issue of a notice published without one", () => {
            // Arrange
            const link = buildDeferred();

            // Act
            const result = link.recordDeferredStateGazetteIssue({
                stateGazetteIssueNumber: `  ${stateGazetteIssueNumber}  `,
                stateGazetteIssueDate,
            });

            // Assert
            expectSuccessResult(result);
            expect(link.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
            expect(link.stateGazetteIssueDate).toEqual(stateGazetteIssueDate);
        });
    });

    describe("failure", () => {
        it("refuses a notice that was not published without its issue", () => {
            // Arrange
            const link = buildSubmittedAwardNotice();

            // Act
            const result = link.recordDeferredStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.stateGazetteIssueNotPending,
            );
            expect(link.stateGazetteIssueNumber).toBeNull();
        });

        it("refuses a second recording of the issue", () => {
            // Arrange
            const link = buildDeferred();
            expectSuccessResult(
                link.recordDeferredStateGazetteIssue({
                    stateGazetteIssueNumber,
                    stateGazetteIssueDate,
                }),
            );

            // Act
            const result = link.recordDeferredStateGazetteIssue({
                stateGazetteIssueNumber: "бр. 85 от 2026 г.",
                stateGazetteIssueDate,
            });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.stateGazetteIssueNotPending,
            );
            expect(link.stateGazetteIssueNumber).toBe(stateGazetteIssueNumber);
        });

        it("rejects a missing issue date", () => {
            // Arrange
            const link = buildDeferred();

            // Act
            const result = link.recordDeferredStateGazetteIssue({
                stateGazetteIssueNumber,
                stateGazetteIssueDate: null,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["stateGazetteIssueDate"]],
            });
            expect(link.stateGazetteIssueNumber).toBeNull();
        });
    });
});

describe("ConcessionPublication routing under Приложение № 4", () => {
    describe("success", () => {
        it.each<{
            readonly caseName: string;
            readonly input: ResolveConcessionPublicationFormKeyInput;
            readonly expectedFormKeys: readonly ConcessionPublicationFormKey[];
        }>([
            {
                caseName:
                    "opens a concession above the threshold with its Формуляр and the TED award notice",
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                },
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAwardNotice,
                ],
            },
            {
                caseName:
                    "opens a concession below the threshold with its Формуляр alone",
                input: {
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                },
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
            {
                caseName:
                    "announces an amendment above the threshold on an Official Journal ground with a corrigendum and the TED modification notice",
                input: {
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                    modificationGround:
                        ConcessionModificationGround.AdditionalWorksServices,
                },
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
            },
            {
                caseName:
                    "announces an amendment above the threshold on a national ground with a corrigendum alone",
                input: {
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                    modificationGround:
                        ConcessionModificationGround.NonSubstantial,
                },
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
            {
                caseName:
                    "announces an amendment below the threshold with a corrigendum alone",
                input: {
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: false,
                    regimes: standardRegimes,
                },
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
        ])("$caseName", ({ input, expectedFormKeys }) => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys(
                    input,
                );

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(expectedFormKeys);
            expect(result.value).not.toContain(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            );
        });

        it("offers the two sets an amendment above the threshold routes between", () => {
            // Act
            const candidates = ConcessionPublication.listCandidateFormKeys({
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expect(candidates).toEqual({
                officialJournal: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
                national: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            });
        });

        it.each([
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ConcessionPublicationFormKey.TedAwardNotice,
        ])(
            "accepts %s as a member of the opening set above the threshold",
            (formKey) => {
                // Act
                const result = ConcessionPublication.create({
                    concessionId,
                    publicationFormId,
                    formKey,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: standardRegimes,
                });

                // Assert
                expectSuccessResult(result);
                expect(result.value.formKey).toBe(formKey);
                expect(result.value.kind).toBe(
                    ConcessionPublicationKind.AwardNotice,
                );
            },
        );
    });

    describe("failure", () => {
        it("refuses the TED award notice for a concession below the threshold, whose set is the Формуляр alone", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: false,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("refuses the national amendment notice for an amendment below the threshold", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey:
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                kind: ConcessionPublicationKind.AmendmentNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Annex4Exception,
                isAboveEuropeanThreshold: false,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });
    });
});

describe("ConcessionPublication routing by regime", () => {
    describe("success", () => {
        // The award table re-asserted per case and regime: above the threshold
        // the subject decides between the standard-regime notice and the
        // light-regime one, and a concession under Приложение № 4 announces its
        // Формуляр first beside either
        // (docs/adr/0032-zk-light-regime-social-services-notices.md).
        it.each<{
            readonly caseName: string;
            readonly origin: ZkConcessionOrigin;
            readonly regimes: readonly ConcessionNoticeRegime[];
            readonly expectedFormKeys: readonly ConcessionPublicationFormKey[];
        }>([
            {
                caseName:
                    "a procedure-born concession under the standard regime",
                origin: ConcessionOrigin.Procedure,
                regimes: standardRegimes,
                expectedFormKeys: [ConcessionPublicationFormKey.TedAwardNotice],
            },
            {
                caseName: "a procedure-born concession under the light regime",
                origin: ConcessionOrigin.Procedure,
                regimes: lightRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            },
            {
                caseName:
                    "a concession under Приложение № 4 under the standard regime",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: standardRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAwardNotice,
                ],
            },
            {
                caseName:
                    "a concession under Приложение № 4 under the light regime",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: lightRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            },
        ])(
            "announces $caseName above the European threshold on its own award set",
            ({ origin, regimes, expectedFormKeys }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AwardNotice,
                        law: ConcessionLaw.Zk,
                        origin,
                        isAboveEuropeanThreshold: true,
                        regimes,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual(expectedFormKeys);
            },
        );

        it("routes the light-regime award notice to the eForms subtype-35 form key", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: lightRegimes,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(["ted:can-social-35"]);
            expect(result.value).toEqual([
                TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
            ]);
        });

        it.each<{
            readonly caseName: string;
            readonly origin: ZkConcessionOrigin;
            readonly regimes: readonly ConcessionNoticeRegime[];
            readonly expectedFormKeys: readonly ConcessionPublicationFormKey[];
        }>([
            {
                caseName: "a procedure-born light-regime concession",
                origin: ConcessionOrigin.Procedure,
                regimes: lightRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAwardNotice,
                ],
            },
            {
                caseName: "a procedure-born mixed-subject concession",
                origin: ConcessionOrigin.Procedure,
                regimes: mixedRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAwardNotice,
                ],
            },
            {
                caseName: "a light-regime concession under Приложение № 4",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: lightRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
            {
                caseName: "a mixed-subject concession under Приложение № 4",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: mixedRegimes,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
        ])(
            "keeps the national award set of $caseName below the European threshold whatever its regimes",
            ({ origin, regimes, expectedFormKeys }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AwardNotice,
                        law: ConcessionLaw.Zk,
                        origin,
                        isAboveEuropeanThreshold: false,
                        regimes,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual(expectedFormKeys);
            },
        );

        it("takes the one regime a subject admits without a regime being given", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: lightRegimes,
                    regime: null,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
            ]);
        });

        it.each<{
            readonly regime: ConcessionNoticeRegime;
            readonly expectedFormKeys: readonly ConcessionPublicationFormKey[];
        }>([
            {
                regime: ConcessionNoticeRegime.Standard,
                expectedFormKeys: [ConcessionPublicationFormKey.TedAwardNotice],
            },
            {
                regime: ConcessionNoticeRegime.Light,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            },
        ])(
            "takes the chosen $regime regime where the subject admits both",
            ({ regime, expectedFormKeys }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AwardNotice,
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Procedure,
                        isAboveEuropeanThreshold: true,
                        regimes: mixedRegimes,
                        regime,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual(expectedFormKeys);
            },
        );

        // The regimes do not enter the amendment routing: ЗК чл. 141, ал. 4
        // sends a modification above the threshold to the Official Journal
        // with no carve-out for social services, so a light-regime concession
        // is modified on the same forms as a standard-regime one.
        it.each<{
            readonly caseName: string;
            readonly origin: ZkConcessionOrigin;
            readonly regimes: readonly ConcessionNoticeRegime[];
            readonly ground: ConcessionModificationGround;
            readonly expectedFormKeys: readonly ConcessionPublicationFormKey[];
        }>([
            {
                caseName:
                    "a procedure-born light-regime concession on an Official Journal ground",
                origin: ConcessionOrigin.Procedure,
                regimes: lightRegimes,
                ground: ConcessionModificationGround.AdditionalWorksServices,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
            },
            {
                caseName:
                    "a procedure-born light-regime concession on a national ground",
                origin: ConcessionOrigin.Procedure,
                regimes: lightRegimes,
                ground: ConcessionModificationGround.NonSubstantial,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ],
            },
            {
                caseName:
                    "a procedure-born standard-regime concession on an Official Journal ground",
                origin: ConcessionOrigin.Procedure,
                regimes: standardRegimes,
                ground: ConcessionModificationGround.UnforeseenCircumstances,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
            },
            {
                caseName:
                    "a light-regime concession under Приложение № 4 on an Official Journal ground",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: lightRegimes,
                ground: ConcessionModificationGround.AdditionalWorksServices,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
            },
            {
                caseName:
                    "a light-regime concession under Приложение № 4 on a national ground",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: lightRegimes,
                ground: ConcessionModificationGround.DeMinimis,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                ],
            },
            {
                caseName:
                    "a mixed-subject concession under Приложение № 4 on an Official Journal ground",
                origin: ConcessionOrigin.Annex4Exception,
                regimes: mixedRegimes,
                ground: ConcessionModificationGround.UnforeseenCircumstances,
                expectedFormKeys: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAmendmentNotice,
                ],
            },
        ])(
            "keeps the amendment set of $caseName unchanged by its regimes",
            ({ origin, regimes, ground, expectedFormKeys }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AmendmentNotice,
                        law: ConcessionLaw.Zk,
                        origin,
                        isAboveEuropeanThreshold: true,
                        regimes,
                        modificationGround: ground,
                    });

                // Assert
                expectSuccessResult(result);
                expect(result.value).toEqual(expectedFormKeys);
                expect(result.value).not.toContain(
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                );
            },
        );

        it("asks no regime of a ЗК amendment above the threshold for a mixed subject", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                    modificationGround:
                        ConcessionModificationGround.ReviewClause,
                });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual([
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
            ]);
        });
    });

    describe("failure", () => {
        it("refuses an award notice for a mixed subject above the threshold with no regime chosen", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
        });

        it.each<{
            readonly regimes: readonly ConcessionNoticeRegime[];
            readonly regime: ConcessionNoticeRegime;
        }>([
            { regimes: standardRegimes, regime: ConcessionNoticeRegime.Light },
            { regimes: lightRegimes, regime: ConcessionNoticeRegime.Standard },
        ])(
            "refuses the $regime regime where the subject admits $regimes alone",
            ({ regimes, regime }) => {
                // Act
                const result =
                    ConcessionPublication.resolveConcessionPublicationFormKeys({
                        kind: ConcessionPublicationKind.AwardNotice,
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Procedure,
                        isAboveEuropeanThreshold: true,
                        regimes,
                        regime,
                    });

                // Assert
                expectFailureResult(result, { kind: failureKind.state });
                expect(result.error.messageKeyword).toBe(
                    keywords.concessions.errors.awardNoticeRegimeNotApplicable,
                );
            },
        );

        it("refuses an award notice above the threshold whose subject admits no regime at all", () => {
            // Act
            const result =
                ConcessionPublication.resolveConcessionPublicationFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: [],
                });

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
        });
    });
});

describe("ConcessionPublication.listCandidateRegimeFormKeys", () => {
    describe("success", () => {
        it("offers the two award sets a procedure-born mixed subject routes between", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                });

            // Assert
            expect(candidates).toEqual({
                standard: [ConcessionPublicationFormKey.TedAwardNotice],
                light: [ConcessionPublicationFormKey.TedLightRegimeAwardNotice],
            });
        });

        it("offers the two award sets of a mixed subject under Приложение № 4 with the Формуляр first in both", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                });

            // Assert
            expect(candidates).toEqual({
                standard: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedAwardNotice,
                ],
                light: [
                    ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
                    ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                ],
            });
        });

        it.each<{
            readonly caseName: string;
            readonly regimes: readonly ConcessionNoticeRegime[];
        }>([
            { caseName: "the standard regime", regimes: standardRegimes },
            { caseName: "the light regime", regimes: lightRegimes },
        ])(
            "returns null where the subject admits $caseName alone, because the routing decides",
            ({ regimes }) => {
                // Act
                const candidates =
                    ConcessionPublication.listCandidateRegimeFormKeys({
                        kind: ConcessionPublicationKind.AwardNotice,
                        law: ConcessionLaw.Zk,
                        origin: ConcessionOrigin.Procedure,
                        isAboveEuropeanThreshold: true,
                        regimes,
                    });

                // Assert
                expect(candidates).toBeNull();
            },
        );

        it("returns null for an amendment notice, whose routing never asks for a regime", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AmendmentNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null for a mixed subject below the European threshold", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: false,
                    regimes: mixedRegimes,
                });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null once the regime is chosen, because the routing decides", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Procedure,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                    regime: ConcessionNoticeRegime.Light,
                });

            // Assert
            expect(candidates).toBeNull();
        });

        it("returns null for a special-law concession, whose law routes to one form", () => {
            // Act
            const candidates =
                ConcessionPublication.listCandidateRegimeFormKeys({
                    kind: ConcessionPublicationKind.AwardNotice,
                    law: ConcessionLaw.Zuchk,
                });

            // Assert
            expect(candidates).toBeNull();
        });
    });
});

describe("ConcessionPublication.create by regime", () => {
    describe("success", () => {
        it("records the light-regime award notice for a mixed subject announced under the light regime", () => {
            // Arrange
            const formKey =
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice;
            const regime = ConcessionNoticeRegime.Light;

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: mixedRegimes,
                regime,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
            expect(result.value.kind).toBe(
                ConcessionPublicationKind.AwardNotice,
            );
            expect(result.value.modificationGround).toBeNull();
        });

        it("records the standard award notice for a mixed subject announced under the standard regime", () => {
            // Arrange
            const formKey = ConcessionPublicationFormKey.TedAwardNotice;
            const regime = ConcessionNoticeRegime.Standard;

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: mixedRegimes,
                regime,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
        });

        it("records the light-regime award notice for an only-social subject with no regime given", () => {
            // Arrange
            const formKey =
                ConcessionPublicationFormKey.TedLightRegimeAwardNotice;

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: lightRegimes,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
        });

        it.each([
            ConcessionPublicationFormKey.BgZkAnnex4OpenConcessionLot,
            ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
        ])(
            "accepts %s as a member of the light-regime opening set of a mixed subject under Приложение № 4",
            (formKey) => {
                // Act
                const result = ConcessionPublication.create({
                    concessionId,
                    publicationFormId,
                    formKey,
                    law: ConcessionLaw.Zk,
                    origin: ConcessionOrigin.Annex4Exception,
                    isAboveEuropeanThreshold: true,
                    regimes: mixedRegimes,
                    regime: ConcessionNoticeRegime.Light,
                });

                // Assert
                expectSuccessResult(result);
                expect(result.value.formKey).toBe(formKey);
            },
        );

        // A migrated concession holds no services sub-types, so its subject
        // admits the standard regime alone and routes to subtype 32 with no
        // special case.
        it("lands a migrated-style concession, whose subject admits the standard regime alone, on the standard award notice", () => {
            // Arrange
            const formKey = ConcessionPublicationFormKey.TedAwardNotice;

            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.formKey).toBe(formKey);
            expect(result.value.formKey).toBe("ted:can-32");
        });
    });

    describe("failure", () => {
        it("rejects a mixed subject's award notice with no regime chosen", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: mixedRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["regime"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.awardNoticeRegimeChoiceMissing,
            );
        });

        it("rejects a regime where the subject admits one alone, whose routing asks for none", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
                regime: ConcessionNoticeRegime.Standard,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["regime"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.awardNoticeRegimeNotApplicable,
            );
        });

        it("rejects the standard award notice against the light regime, which routes to the other set", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: mixedRegimes,
                regime: ConcessionNoticeRegime.Light,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["regime"]],
            });
            expect(result.error.messageKeyword).toBe(
                keywords.concessions.errors.awardNoticeRegimeNotApplicable,
            );
        });

        it("rejects the light-regime award notice for a subject that admits the standard regime alone", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: standardRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });

        it("rejects a regime outside the two the directive names", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: true,
                regimes: mixedRegimes,
                regime: "NOT_A_REGIME" as ConcessionNoticeRegime,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["regime"]],
            });
        });

        it("rejects the light-regime award notice below the threshold, whose set is national whatever the regime", () => {
            // Act
            const result = ConcessionPublication.create({
                concessionId,
                publicationFormId,
                formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                isAboveEuropeanThreshold: false,
                regimes: lightRegimes,
            });

            // Assert
            expectFailureResult(result, {
                kind: failureKind.validation,
                issuePaths: [["formKey"]],
            });
        });
    });
});
