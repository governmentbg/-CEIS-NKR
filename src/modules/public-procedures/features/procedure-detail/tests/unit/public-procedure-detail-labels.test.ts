import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import {
    publicationKeyword,
    publicationKindKeywords,
    publicProcedureDocumentTypeKeywords,
    signedDecisionKeyword,
    signedDecisionKindKeywords,
} from "../../components/public-procedure-detail-labels";
import {
    PublicProcedureDocumentType,
    PublicProcedurePublicationKind,
    PublicSignedDecisionKind,
    PublicTerminationDecisionType,
} from "../../domain/public-procedure-detail-query";

describe("public procedure detail labels", () => {
    describe("success", () => {
        it("maps every signed decision kind to its own keyword", () => {
            // Act
            const keywords = Object.values(PublicSignedDecisionKind).map(
                (kind) => signedDecisionKindKeywords[kind],
            );

            // Assert
            expect(keywords).not.toContain(undefined);
            expect(new Set(keywords).size).toBe(keywords.length);
        });

        it.each([
            {
                terminationDecisionType: null,
                keyword:
                    str.procedures.publicDetail.signedDecisions
                        .terminationDecision,
            },
            {
                terminationDecisionType:
                    PublicTerminationDecisionType.TerminateOnly,
                keyword:
                    str.procedures.publicDetail.signedDecisions
                        .terminationDecision,
            },
            {
                terminationDecisionType:
                    PublicTerminationDecisionType.TerminateAndRepeatProcedure,
                keyword:
                    str.procedures.publicDetail.signedDecisions
                        .terminationAndRepeatDecision,
            },
            {
                terminationDecisionType:
                    PublicTerminationDecisionType.TerminateAndNewProcedure,
                keyword:
                    str.procedures.publicDetail.signedDecisions
                        .terminationAndNewProcedureDecision,
            },
        ])(
            "names a termination decision of type $terminationDecisionType by its type",
            ({ terminationDecisionType, keyword }) => {
                // Act
                const result = signedDecisionKeyword({
                    kind: PublicSignedDecisionKind.Termination,
                    terminationDecisionType,
                });

                // Assert
                expect(result).toBe(keyword);
            },
        );

        it("names any other signed decision by its kind", () => {
            // Act
            const keyword = signedDecisionKeyword({
                kind: PublicSignedDecisionKind.Amendment,
                terminationDecisionType: null,
            });

            // Assert
            expect(keyword).toBe(
                str.procedures.publicDetail.signedDecisions.amendmentDecision,
            );
        });

        it("maps every publication kind to its own keyword", () => {
            // Act
            const keywords = Object.values(PublicProcedurePublicationKind).map(
                (kind) => publicationKindKeywords[kind],
            );

            // Assert
            expect(keywords).not.toContain(undefined);
            expect(new Set(keywords).size).toBe(keywords.length);
        });

        it("names a repeat procedure's opening notice for what it is", () => {
            // Act
            const keyword = publicationKeyword({
                kind: PublicProcedurePublicationKind.ConcessionNotice,
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
            });

            // Assert
            expect(keyword).toBe(
                str.procedures.publicDetail.publications.repeatProcedureNotice,
            );
        });

        it.each([
            BgPublicationFormKey.ProcedureOpeningNotice,
            TedPublicationFormKey.ConcessionNotice,
        ])("names any other opening notice by its kind for %s", (formKey) => {
            // Act
            const keyword = publicationKeyword({
                kind: PublicProcedurePublicationKind.ConcessionNotice,
                formKey,
            });

            // Assert
            expect(keyword).toBe(
                str.procedures.publicDetail.publications.concessionNotice,
            );
        });

        it("names a corrigendum of the repeat notice by its kind", () => {
            // Act
            const keyword = publicationKeyword({
                kind: PublicProcedurePublicationKind.Corrigendum,
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
            });

            // Assert
            expect(keyword).toBe(
                str.procedures.publicDetail.publications.corrigendum,
            );
        });

        it("maps every public document type to its own keyword", () => {
            // Act
            const keywords = Object.values(PublicProcedureDocumentType).map(
                (type) => publicProcedureDocumentTypeKeywords[type],
            );

            // Assert
            expect(keywords).not.toContain(undefined);
            expect(new Set(keywords).size).toBe(keywords.length);
        });
    });
});
