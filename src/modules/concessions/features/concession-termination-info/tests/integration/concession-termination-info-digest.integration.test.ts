import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";

import { concessionReadOnlyRepository } from "../../../concession/infrastructure/concession-read-only-repository";
import { concessionRepository } from "../../../concession/infrastructure/concession-repository";
import { attachConcessionTerminationInfoSignedDocumentAction } from "../../application/attach-concession-termination-info-signed-document/attach-concession-termination-info-signed-document.action";
import { publishConcessionTerminationInfo } from "../../application/publish-concession-termination-info/publish-concession-termination-info";
import { concessionTerminationInfoRepository } from "../../infrastructure/concession-termination-info-repository";
import {
    attachPublishedZpbForm,
    createReadyForSignTerminationInfo,
    uploadSignedDocument,
} from "./concession-termination-info-initial-data-factory";

// Published at an instant far past every other write of the fixture, so only
// the termination information can fall inside the digest window.
const publishedAt = new Date("2031-01-15T10:00:00.000Z");

async function createSignedPublicTerminationInfo(): Promise<{
    readonly concessionId: string;
    readonly terminationInfoId: string;
}> {
    const { concessionId, terminationInfoId } =
        await createReadyForSignTerminationInfo();
    await attachPublishedZpbForm({ concessionId, values: {} });
    const signedDocumentId = await uploadSignedDocument({
        scopeId: terminationInfoId,
    });
    expectSuccessResult(
        await attachConcessionTerminationInfoSignedDocumentAction({
            terminationInfoId,
            signedDocumentId,
        }),
    );

    return { concessionId, terminationInfoId };
}

async function publishAt(terminationInfoId: string, now: Date): Promise<void> {
    const terminationInfo =
        await concessionTerminationInfoRepository.findById(terminationInfoId);
    if (!terminationInfo) {
        throw new Error(
            `Expected termination information ${terminationInfoId}.`,
        );
    }

    const concession = await concessionRepository.findById(
        terminationInfo.concessionId,
    );
    if (!concession) {
        throw new Error(`Expected concession ${terminationInfo.concessionId}.`);
    }

    expectSuccessResult(
        await publishConcessionTerminationInfo(
            terminationInfo,
            concession,
            now,
        ),
    );
}

describe("concessionReadOnlyRepository.findChangedPubliclyVisible", () => {
    describe("success", () => {
        it("reports a concession whose termination information was published in the window", async () => {
            // Arrange
            const { concessionId, terminationInfoId } =
                await createSignedPublicTerminationInfo();
            await publishAt(terminationInfoId, publishedAt);
            const updatedFrom = new Date("2031-01-15T00:00:00.000Z");
            const updatedBefore = new Date("2031-01-16T00:00:00.000Z");

            // Act
            const result =
                await concessionReadOnlyRepository.findChangedPubliclyVisible(
                    [concessionId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result.map((concession) => concession.id)).toEqual([
                concessionId,
            ]);
        });

        it("ignores a termination information published outside the window", async () => {
            // Arrange
            const { concessionId, terminationInfoId } =
                await createSignedPublicTerminationInfo();
            await publishAt(terminationInfoId, publishedAt);
            const updatedFrom = new Date("2031-01-16T00:00:00.000Z");
            const updatedBefore = new Date("2031-01-17T00:00:00.000Z");

            // Act
            const result =
                await concessionReadOnlyRepository.findChangedPubliclyVisible(
                    [concessionId],
                    updatedFrom,
                    updatedBefore,
                );

            // Assert
            expect(result).toEqual([]);
        });
    });
});
