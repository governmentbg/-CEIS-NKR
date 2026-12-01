import { describe, expect, it } from "vitest";

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import {
    findEformsSubtype,
    listEformsSubtypes,
} from "../../application/providers/eforms/subtypes/registry";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const sdkVersion = "1.14.0";

describe("the eForms subtype registry", () => {
    describe("success", () => {
        it("resolves the concession notice form key to subtype 19 and its ContractNotice root", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(subtype?.noticeId).toBe("19");
            expect(subtype?.title).toBe(
                "Concession notice (eForms subtype 19)",
            );
            expect(subtype?.ublRootElement).toBe("ContractNotice");
        });

        it("resolves the award notice form key to subtype 32 and its ContractAwardNotice root", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.ConcessionAwardNotice,
            );

            // Assert
            expect(subtype?.noticeId).toBe("32");
            expect(subtype?.title).toBe(
                "Concession award notice (eForms subtype 32)",
            );
            expect(subtype?.ublRootElement).toBe("ContractAwardNotice");
        });

        // TED reads these four to select the notice type, and a wrong value is a
        // rejected submission rather than a validation warning — so each is a
        // named assertion that only a deliberate edit can change.
        it("declares the subtype-19 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "cn-standard",
                "BT-03-notice": "competition",
                "OPP-070-notice": "19",
            });
        });

        it("declares the subtype-32 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.ConcessionAwardNotice,
            );

            // Assert
            expect(subtype?.noticeHeader["BT-01-notice"]).toBe("32014L0023");
            expect(subtype?.noticeHeader["BT-02-notice"]).toBe("can-standard");
            expect(subtype?.noticeHeader["BT-03-notice"]).toBe("result");
            expect(subtype?.noticeHeader["OPP-070-notice"]).toBe("32");
        });

        it("declares the subtype-14 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.PriorInformationNotice,
            );

            // Assert
            expect(subtype?.noticeId).toBe("14");
            expect(subtype?.ublRootElement).toBe("PriorInformationNotice");
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "pin-cfc-social",
                "BT-03-notice": "competition",
                "OPP-070-notice": "14",
            });
        });

        it("declares the subtype-35 notice-selection header TED reads", () => {
            // Act
            const subtype = findEformsSubtype(
                TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
            );

            // Assert
            expect(subtype?.noticeId).toBe("35");
            expect(subtype?.ublRootElement).toBe("ContractAwardNotice");
            expect(subtype?.noticeHeader).toEqual({
                "BT-01-notice": "32014L0023",
                "BT-02-notice": "can-social",
                "BT-03-notice": "result",
                "OPP-070-notice": "35",
            });
        });

        it("keys every registered subtype by the form key it declares", () => {
            // Act
            const subtypes = listEformsSubtypes();

            // Assert
            expect(subtypes.map((subtype) => subtype.formKey)).toEqual([
                TedPublicationFormKey.ConcessionNotice,
                TedPublicationFormKey.PriorInformationNotice,
                TedPublicationFormKey.ConcessionAwardNotice,
                TedPublicationFormKey.ConcessionLightRegimeAwardNotice,
                TedPublicationFormKey.ConcessionAmendmentNotice,
            ]);
            for (const subtype of subtypes) {
                expect(findEformsSubtype(subtype.formKey)).toBe(subtype);
            }
        });

        it("derives the provider catalogue from the registry", async () => {
            // Act
            const forms = await eformsProvider.listForms();

            // Assert
            expect(forms).toEqual(
                listEformsSubtypes().map((subtype) => ({
                    formKey: subtype.formKey,
                    kind: PublicationFormKind.EformsTed,
                    providerVersion: sdkVersion,
                    title: subtype.title,
                })),
            );
        });

        it("serves bindings, read-only answers and seeds per subtype", () => {
            // Act
            const cn19Bindings = eformsProvider.listBindings?.(
                TedPublicationFormKey.ConcessionNotice,
            );
            const can32Bindings = eformsProvider.listBindings?.(
                TedPublicationFormKey.ConcessionAwardNotice,
            );
            const can32ReadOnly = eformsProvider.listReadOnlyNodeKeys?.(
                TedPublicationFormKey.ConcessionAwardNotice,
            );
            const can32Seed = eformsProvider.buildInitialAnswers?.(
                TedPublicationFormKey.ConcessionAwardNotice,
                {},
            );

            // Assert
            expect(cn19Bindings?.length).toBeGreaterThan(0);
            expect(can32Bindings?.length).toBeGreaterThan(0);
            expect(cn19Bindings).not.toEqual(can32Bindings);
            expect(can32ReadOnly).toContain("OPT-300-Tenderer#0.0.0");
            expect(can32Seed?.values["OPT-300-Tenderer#0.0.0"]).toBe(
                "ORG-0003",
            );
        });

        it("resolves no subtype for a form key no descriptor declares", () => {
            // Act
            const subtype = findEformsSubtype("ted:can-40");

            // Assert
            expect(subtype).toBeUndefined();
        });
    });

    describe("failure", () => {
        it("refuses to compile a schema for an unregistered form key", async () => {
            // Act + Assert
            await expect(
                eformsProvider.compileSchema("ted:can-40", sdkVersion),
            ).rejects.toThrow(/Unknown eForms form key/);
        });
    });
});
