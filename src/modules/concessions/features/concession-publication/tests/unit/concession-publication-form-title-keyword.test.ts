import { describe, expect, it } from "vitest";

import { str } from "@/building-blocks/application/localization";
import { concessionPublicationFormTitleKeyword } from "../../application/concession-publication-form-title-keyword";
import { ConcessionPublicationFormKey } from "../../domain/concession-publication-form-key";
import { ConcessionPublicationKind } from "../../domain/concession-publication-kind";

describe("concessionPublicationFormTitleKeyword", () => {
    describe("success", () => {
        it.each([
            {
                formKey: ConcessionPublicationFormKey.TedAwardNotice,
                expected: str.concessions.publication.formNames.tedCan32,
            },
            {
                formKey: ConcessionPublicationFormKey.TedLightRegimeAwardNotice,
                expected: str.concessions.publication.formNames.tedCanSocial35,
            },
            {
                formKey: ConcessionPublicationFormKey.BgZkAwardNotice,
                expected: str.concessions.publication.formNames.bgAwardNotice,
            },
            {
                formKey: ConcessionPublicationFormKey.BgZuchkAwardNotice,
                expected: str.concessions.publication.formNames.bgAwardNotice,
            },
            {
                formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot,
                expected:
                    str.concessions.publication.formNames.zpbOpenConcessionLot,
            },
            {
                formKey: ConcessionPublicationFormKey.BgZvOpenConcessionLot,
                expected:
                    str.concessions.publication.formNames.zvOpenConcessionLot,
            },
        ])(
            "titles the $formKey award notice by its own key",
            ({ formKey, expected }) => {
                // Act
                const keyword = concessionPublicationFormTitleKeyword(
                    formKey,
                    ConcessionPublicationKind.AwardNotice,
                );

                // Assert
                expect(keyword).toBe(expected);
            },
        );

        // An amendment reuses the opening Формуляр's key as a corrigendum, so
        // the two instances are told apart by kind rather than key
        // (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it.each([
            { formKey: ConcessionPublicationFormKey.BgZpbOpenConcessionLot },
            { formKey: ConcessionPublicationFormKey.BgZvOpenConcessionLot },
        ])(
            "titles the $formKey amendment instance as the shared lot-form amendment",
            ({ formKey }) => {
                // Act
                const keyword = concessionPublicationFormTitleKeyword(
                    formKey,
                    ConcessionPublicationKind.AmendmentNotice,
                );

                // Assert
                expect(keyword).toBe(
                    str.concessions.publication.formNames.lotFormAmendment,
                );
            },
        );

        it("keeps the shared amendment-notice title for the Bulgarian amendment notice on either kind", () => {
            // Act
            const keyword = concessionPublicationFormTitleKeyword(
                ConcessionPublicationFormKey.BgConcessionAmendmentNotice,
                ConcessionPublicationKind.AmendmentNotice,
            );

            // Assert
            expect(keyword).toBe(
                str.concessions.publication.formNames.bgAmendmentNotice,
            );
        });

        it("defaults an unknown key to the step title", () => {
            // Act
            const keyword =
                concessionPublicationFormTitleKeyword("bg:unknown-form");

            // Assert
            expect(keyword).toBe(
                str.concessions.detail.steps.publicationFormTitle,
            );
        });
    });
});
