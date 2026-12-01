import { describe, expect, it } from "vitest";

import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ConstructionSubType } from "../../../procedure/domain/construction-sub-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { resolveProcedureOpeningNoticeForm } from "../../application/resolve-procedure-opening-notice-form";

function subject(overrides: {
    readonly isRepeat?: boolean;
    readonly isAboveEuropeanThreshold: boolean;
    readonly concessionSubjectType?: ConcessionSubjectType | null;
    readonly constructionSubTypes?: ConstructionSubType[];
    readonly servicesSubTypes?: ServicesSubType[];
}) {
    return {
        isRepeat: false,
        concessionSubjectType: null,
        constructionSubTypes: [],
        servicesSubTypes: [],
        ...overrides,
    };
}

describe("resolveProcedureOpeningNoticeForm", () => {
    describe("success", () => {
        it("names the Bulgarian national form below the threshold before the subject is answered", () => {
            // Arrange
            const procedure = subject({ isAboveEuropeanThreshold: false });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
            });
        });

        it("requires the subject above the threshold while the subject type is unanswered", () => {
            // Arrange
            const procedure = subject({ isAboveEuropeanThreshold: true });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({ kind: "subjectRequired" });
        });

        it("requires the subject above the threshold for a construction procedure without sub-types", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({ kind: "subjectRequired" });
        });

        it("requires the subject above the threshold for a services procedure without sub-types", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({ kind: "subjectRequired" });
        });

        it("names the prior information notice for a subject made only of social services", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: TedPublicationFormKey.PriorInformationNotice,
            });
        });

        it("asks the officer to choose, light regime first, for social services mixed with other services", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ServicesSubType.Business,
                    ServicesSubType.SocialAnnex3,
                ],
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "requiresRegimeChoice",
                candidateFormKeys: [
                    TedPublicationFormKey.PriorInformationNotice,
                    TedPublicationFormKey.ConcessionNotice,
                ],
            });
        });

        it("names the concession notice for services without social services", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.Business],
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: TedPublicationFormKey.ConcessionNotice,
            });
        });

        it("names the concession notice for a construction procedure with ancillary social services", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Construction,
                constructionSubTypes: [ConstructionSubType.SocialAnnex3],
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: TedPublicationFormKey.ConcessionNotice,
            });
        });

        it("names the concession notice for a legacy subject above the threshold, which has no sub-types to answer", () => {
            // Arrange
            const procedure = subject({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: TedPublicationFormKey.ConcessionNotice,
            });
        });

        it.each([true, false])(
            "names the repeat notice for a repeat procedure whatever its subject, above the threshold %p",
            (isAboveEuropeanThreshold: boolean) => {
                // Arrange
                const procedure = subject({
                    isRepeat: true,
                    isAboveEuropeanThreshold,
                });

                // Act
                const availability =
                    resolveProcedureOpeningNoticeForm(procedure);

                // Assert
                expect(availability).toEqual({
                    kind: "available",
                    formKey: BgPublicationFormKey.RepeatProcedureNotice,
                });
            },
        );

        it("names the repeat notice for a repeat of a mixed social-services subject instead of asking for a regime", () => {
            // Arrange
            const procedure = subject({
                isRepeat: true,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [
                    ServicesSubType.Business,
                    ServicesSubType.SocialAnnex3,
                ],
            });

            // Act
            const availability = resolveProcedureOpeningNoticeForm(procedure);

            // Assert
            expect(availability).toEqual({
                kind: "available",
                formKey: BgPublicationFormKey.RepeatProcedureNotice,
            });
        });
    });
});
