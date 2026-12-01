import { describe, expect, it } from "vitest";
import { supportsCorrigendum } from "../../application/catalog/supports-corrigendum";
import { bgProvider } from "../../application/providers/bg/bg-provider";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

// Asserted key by key rather than over a list, so a form the providers serve
// cannot join the corrigendum set by accident: opening a correction path for a
// notice is a decision, not a side effect of adding a form.
describe("supportsCorrigendum", () => {
    describe("success", () => {
        it("returns true for the Bulgarian procedure opening notice", () => {
            // Act
            const supported = supportsCorrigendum(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );

            // Assert
            expect(supported).toBe(true);
        });

        it("returns false for the ЗК concession award notice", () => {
            // Act
            const supported = supportsCorrigendum(
                BgPublicationFormKey.ZkConcessionAwardNotice,
            );

            // Assert
            expect(supported).toBe(false);
        });

        it("returns false for the ЗУЧК concession award notice", () => {
            // Act
            const supported = supportsCorrigendum(
                BgPublicationFormKey.ZuchkConcessionAwardNotice,
            );

            // Assert
            expect(supported).toBe(false);
        });

        it("returns true for the eForms concession notice", () => {
            // Act
            const supported = supportsCorrigendum(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(supported).toBe(true);
        });

        it("returns false for the eForms concession award notice", () => {
            // Act
            const supported = supportsCorrigendum(
                TedPublicationFormKey.ConcessionAwardNotice,
            );

            // Assert
            expect(supported).toBe(false);
        });

        it("returns true for the eForms light-regime prior information notice", () => {
            // Act
            const supported = supportsCorrigendum(
                TedPublicationFormKey.PriorInformationNotice,
            );

            // Assert
            expect(supported).toBe(true);
        });

        it("returns false for the eForms light-regime award notice", () => {
            // Act
            const supported = supportsCorrigendum(
                TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
            );

            // Assert
            expect(supported).toBe(false);
        });

        it("returns false for a form key matching no provider", () => {
            // Act
            const supported = supportsCorrigendum("xx:unknown");

            // Assert
            expect(supported).toBe(false);
        });
    });
});

describe("provider corrigendum capability", () => {
    describe("success", () => {
        it("answers every form the Bulgarian provider serves", async () => {
            // Arrange
            const servedFormKeys = (await bgProvider.listForms()).map(
                (form) => form.formKey,
            );

            // Act
            const supportedFormKeys = servedFormKeys.filter((formKey) =>
                bgProvider.supportsCorrigendum?.(formKey),
            );

            // Assert
            expect(supportedFormKeys).toEqual([
                BgPublicationFormKey.ProcedureOpeningNotice,
                BgPublicationFormKey.RepeatProcedureNotice,
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                BgPublicationFormKey.ZpbOpenConcessionLot,
                BgPublicationFormKey.ZvOpenConcessionLot,
            ]);
        });

        it("answers every form the eForms provider serves", async () => {
            // Arrange
            const servedFormKeys = (await eformsProvider.listForms()).map(
                (form) => form.formKey,
            );

            // Act
            const supportedFormKeys = servedFormKeys.filter((formKey) =>
                eformsProvider.supportsCorrigendum?.(formKey),
            );

            // Assert
            expect(supportedFormKeys).toEqual([
                TedPublicationFormKey.ConcessionNotice,
                TedPublicationFormKey.PriorInformationNotice,
            ]);
        });
    });
});
