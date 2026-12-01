import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared";
import {
    publicationFormDocumentTitleKeyword,
    publicationFormTitleKeyword,
} from "../../application/publication-form-title-keyword";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";

describe("publicationFormTitleKeyword", () => {
    describe("success", () => {
        it("titles a notice by its form key", () => {
            // Arrange
            const formKey = TedPublicationFormKey.ConcessionNotice;

            // Act
            const keyword = publicationFormTitleKeyword(formKey);

            // Assert
            expect(keyword).toBe(str.procedures.publication.formNames.tedCn19);
        });

        it("titles the light-regime prior information notice by its form key", () => {
            // Arrange
            const formKey = TedPublicationFormKey.PriorInformationNotice;

            // Act
            const keyword = publicationFormTitleKeyword(formKey);

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames.tedPinCfcSocial14,
            );
        });

        it("titles a corrigendum of the prior information notice by its kind", () => {
            // Arrange
            const formKey = TedPublicationFormKey.PriorInformationNotice;

            // Act
            const keyword = publicationFormTitleKeyword(
                formKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames
                    .tedPinCfcSocial14Corrigendum,
            );
        });

        it("titles a corrigendum by its kind rather than the form key it shares with the notice", () => {
            // Arrange
            const formKey = BgPublicationFormKey.ProcedureOpeningNotice;

            // Act
            const keyword = publicationFormTitleKeyword(
                formKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames.bgp001CorrigendumNotice,
            );
        });

        it("titles the repeat procedure notice by its form key", () => {
            // Arrange
            const formKey = BgPublicationFormKey.RepeatProcedureNotice;

            // Act
            const keyword = publicationFormTitleKeyword(formKey);

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames.repeatProcedureNotice,
            );
        });

        it("titles a corrigendum of the repeat procedure notice by its kind", () => {
            // Arrange
            const formKey = BgPublicationFormKey.RepeatProcedureNotice;

            // Act
            const keyword = publicationFormTitleKeyword(
                formKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames
                    .repeatProcedureNoticeCorrigendum,
            );
        });

        it("falls back to the generic publication form title for an unknown form key", () => {
            // Arrange
            const unknownFormKey = "unknown:form";

            // Act
            const keyword = publicationFormTitleKeyword(unknownFormKey);

            // Assert
            expect(keyword).toBe(str.procedures.detail.nav.publicationForm);
        });

        it("falls back to the generic publication form title for an unknown corrigendum form key", () => {
            // Arrange
            const unknownFormKey = "unknown:form";

            // Act
            const keyword = publicationFormTitleKeyword(
                unknownFormKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(str.procedures.detail.nav.publicationForm);
        });
    });
});

describe("publicationFormDocumentTitleKeyword", () => {
    describe("success", () => {
        it("titles the whole-notice document of a below-threshold corrigendum as its consolidated version", () => {
            // Arrange
            const formKey = BgPublicationFormKey.ProcedureOpeningNotice;

            // Act
            const keyword = publicationFormDocumentTitleKeyword(
                formKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames
                    .bgp001CorrigendumConsolidated,
            );
        });

        it("titles the document of any other publication as the publication itself", () => {
            // Arrange
            const formKey = TedPublicationFormKey.ConcessionNotice;

            // Act
            const keyword = publicationFormDocumentTitleKeyword(
                formKey,
                ProcedurePublicationKind.Corrigendum,
            );

            // Assert
            expect(keyword).toBe(
                str.procedures.publication.formNames.tedCn19Corrigendum,
            );
        });
    });
});
