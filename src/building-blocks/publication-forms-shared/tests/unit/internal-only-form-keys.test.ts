import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import {
    internalOnlyPublicationFormKeys,
    isInternalOnlyPublicationFormKey,
} from "../../domain/internal-only-form-keys";

// The open-lot Формуляри publish nowhere: stored, finalized and exported like
// any other publication form, but never sent to a counterparty and never shown
// to the public (docs/adr/0014-zpb-zv-concession-lot-forms.md,
// docs/adr/0023-zk-annex4-exception-concessions.md). Every other key is
// asserted by name so a form cannot join the internal-only family by accident.
const internalOnlyFormKeys: readonly string[] = [
    BgPublicationFormKey.ZpbOpenConcessionLot,
    BgPublicationFormKey.ZvOpenConcessionLot,
    BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
];

describe("internalOnlyPublicationFormKeys", () => {
    describe("success", () => {
        it("holds exactly the three open-lot form keys", () => {
            // Assert
            expect(internalOnlyPublicationFormKeys.size).toBe(3);
            expect([...internalOnlyPublicationFormKeys].sort()).toEqual(
                [...internalOnlyFormKeys].sort(),
            );
        });
    });
});

describe("isInternalOnlyPublicationFormKey", () => {
    describe("success", () => {
        it("returns true for the ЗПБ open-lot form key", () => {
            // Act
            const isInternalOnly = isInternalOnlyPublicationFormKey(
                BgPublicationFormKey.ZpbOpenConcessionLot,
            );

            // Assert
            expect(isInternalOnly).toBe(true);
        });

        it("returns true for the ЗВ open-lot form key", () => {
            // Act
            const isInternalOnly = isInternalOnlyPublicationFormKey(
                BgPublicationFormKey.ZvOpenConcessionLot,
            );

            // Assert
            expect(isInternalOnly).toBe(true);
        });

        it("returns true for the Приложение № 4 open-lot form key", () => {
            // Act
            const isInternalOnly = isInternalOnlyPublicationFormKey(
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
            );

            // Assert
            expect(isInternalOnly).toBe(true);
        });

        it.each(
            Object.values(BgPublicationFormKey).filter(
                (formKey) => !internalOnlyFormKeys.includes(formKey),
            ),
        )("returns false for %s, which publishes for real", (formKey) => {
            // Act
            const isInternalOnly = isInternalOnlyPublicationFormKey(formKey);

            // Assert
            expect(isInternalOnly).toBe(false);
        });

        it("returns false for a form key no provider serves", () => {
            // Arrange
            const unknownFormKey = "bg:not-a-real-form";

            // Act
            const isInternalOnly =
                isInternalOnlyPublicationFormKey(unknownFormKey);

            // Assert
            expect(isInternalOnly).toBe(false);
        });
    });
});

// An amendment of an open-lot record IS a corrigendum — the whole record filled
// again, superseding without erasing — so every open-lot key opens the
// correction path.
describe("bgProvider.supportsCorrigendum", () => {
    describe("success", () => {
        it("returns true for the ЗПБ open-lot form key", () => {
            // Act
            const supported = bgProvider.supportsCorrigendum?.(
                BgPublicationFormKey.ZpbOpenConcessionLot,
            );

            // Assert
            expect(supported).toBe(true);
        });

        it("returns true for the ЗВ open-lot form key", () => {
            // Act
            const supported = bgProvider.supportsCorrigendum?.(
                BgPublicationFormKey.ZvOpenConcessionLot,
            );

            // Assert
            expect(supported).toBe(true);
        });

        it("returns true for the Приложение № 4 open-lot form key", () => {
            // Act
            const supported = bgProvider.supportsCorrigendum?.(
                BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
            );

            // Assert
            expect(supported).toBe(true);
        });
    });
});

// There is no Държавен вестник issue to wait for on a form that publishes
// nowhere, so an open-lot record completes at submit whether it is the original
// filing or the corrigendum an amendment files.
describe("bgProvider.awaitsPublicationConfirmation", () => {
    describe("success", () => {
        it.each(internalOnlyFormKeys)(
            "returns false for %s, original filing and corrigendum alike",
            (formKey) => {
                // Act
                const awaitsAsOriginal =
                    bgProvider.awaitsPublicationConfirmation?.(formKey);
                const awaitsAsCorrigendum =
                    bgProvider.awaitsPublicationConfirmation?.(formKey, {
                        isCorrigendum: true,
                    });

                // Assert
                expect(awaitsAsOriginal).toBe(false);
                expect(awaitsAsCorrigendum).toBe(false);
            },
        );
    });
});
