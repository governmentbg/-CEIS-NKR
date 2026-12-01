import { describe, expect, it, vi } from "vitest";

vi.mock(
    "../../application/providers/eforms/sdk/load-notice-type",
    async (importOriginal) => {
        const actual =
            await importOriginal<
                typeof import("../../application/providers/eforms/sdk/load-notice-type")
            >();

        return {
            ...actual,
            loadNoticeType: (version: string, noticeId: string) => {
                const noticeType = actual.loadNoticeType(version, noticeId);

                return noticeType && { ...noticeType, metadata: undefined };
            },
        };
    },
);

import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import type { PublicationFormAnswers } from "../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

const answers: PublicationFormAnswers = {
    formKey: TedPublicationFormKey.ConcessionNotice,
    providerVersion: "1.14.0",
    repeatableInstances: {},
    values: {
        "BT-24-Procedure#0": "Concession de service public",
        "BT-24-Procedure-Language#0": "FRA",
    },
};

describe("eformsProvider.serializeOutput for an SDK notice type without metadata", () => {
    describe("success", () => {
        it("still serializes the notice header and the answered fields", async () => {
            // Arrange
            const serializeOutput = eformsProvider.serializeOutput;
            if (!serializeOutput) {
                throw new Error(
                    "Expected the eForms provider to serialize output.",
                );
            }

            // Act
            const output = await serializeOutput(answers);

            // Assert
            expect(output.content).toContain(
                '<cbc:SubTypeCode listName="notice-subtype">19</cbc:SubTypeCode>',
            );
            expect(output.content).toContain(
                "<cbc:CustomizationID>eforms-sdk-1.14</cbc:CustomizationID>",
            );
            expect(output.content).toContain("Concession de service public");
        });
    });
});
