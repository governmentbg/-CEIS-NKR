import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { signInAsSeededSystemAdministrator } from "@/tests/integration/test-auth";

import { publicationFormService } from "../../application/publication-form-service";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { publicationFormTestingRepository } from "./publication-form-testing-repository";

const legacyNoticeXml = "<Announcement><Amount>1000000</Amount></Announcement>";

async function createDraftFormId(): Promise<string> {
    await signInAsSeededSystemAdministrator();
    const createResult = await publicationFormService.createForm({
        formKey: TedPublicationFormKey.ConcessionNotice,
    });
    expectSuccessResult(createResult);

    return createResult.value.formId;
}

describe("publication_form_legacy_notice_currency_check", () => {
    describe("success", () => {
        it("accepts a legacy notice XML stored with its currency", async () => {
            // Arrange
            const formId = await createDraftFormId();
            const legacyNoticeCurrency = "BGN";

            // Act
            await publicationFormTestingRepository.stampLegacyNotice(formId, {
                legacyNoticeXml,
                legacyNoticeCurrency,
            });

            // Assert
            const form =
                await publicationFormTestingRepository.findById(formId);
            expect(form?.legacyNoticeXml).toBe(legacyNoticeXml);
            expect(form?.legacyNoticeCurrency).toBe(legacyNoticeCurrency);
        });
    });

    describe("failure", () => {
        it("refuses a legacy notice XML without its currency", async () => {
            // Arrange
            const formId = await createDraftFormId();

            // Act & Assert
            await expect(
                publicationFormTestingRepository.stampLegacyNotice(formId, {
                    legacyNoticeXml,
                    legacyNoticeCurrency: null,
                }),
            ).rejects.toThrow();
        });

        it("refuses a currency without a legacy notice XML", async () => {
            // Arrange
            const formId = await createDraftFormId();

            // Act & Assert
            await expect(
                publicationFormTestingRepository.stampLegacyNotice(formId, {
                    legacyNoticeXml: null,
                    legacyNoticeCurrency: "EUR",
                }),
            ).rejects.toThrow();
        });
    });
});
