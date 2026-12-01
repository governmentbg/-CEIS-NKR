import { describe, expect, it } from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { signOut } from "@/tests/integration/test-auth";
import {
    attachPublishedZpbForm,
    createPublishedTerminationInfo,
    createReadyForSignTerminationInfo,
} from "../../../../../modules/concessions/features/concession-termination-info/tests/integration/concession-termination-info-initial-data-factory";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };

function get(terminationInfoId: string) {
    return GET(
        new Request(
            `http://localhost/concessions/termination-info/${terminationInfoId}`,
        ),
        { params: Promise.resolve({ terminationInfoId }) },
    );
}

describe("GET /concessions/termination-info/[terminationInfoId]", () => {
    describe("success", () => {
        it("redirects an anonymous request to the signed file of a published record", async () => {
            // Arrange
            const { terminationInfoId } =
                await createPublishedTerminationInfo();
            signOut();

            // Act
            const response = await get(terminationInfoId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).not.toBeNull();
            expect(response.headers.get("cache-control")).toBe("no-store");
        });
    });

    describe("failure", () => {
        it("answers 404 for an unpublished record", async () => {
            // Arrange
            const { concessionId, terminationInfoId } =
                await createReadyForSignTerminationInfo();
            await attachPublishedZpbForm({ concessionId, values: {} });
            signOut();

            // Act
            const request = get(terminationInfoId);

            // Assert
            await expect(request).rejects.toMatchObject(notFoundDigest);
        });

        it("answers 404 for an unknown record", async () => {
            // Arrange
            const terminationInfoId = createUuid();
            signOut();

            // Act
            const request = get(terminationInfoId);

            // Assert
            await expect(request).rejects.toMatchObject(notFoundDigest);
        });

        it("answers 404 for a malformed id", async () => {
            // Arrange
            const terminationInfoId = "not-a-uuid";
            signOut();

            // Act
            const request = get(terminationInfoId);

            // Assert
            await expect(request).rejects.toMatchObject(notFoundDigest);
        });
    });
});
