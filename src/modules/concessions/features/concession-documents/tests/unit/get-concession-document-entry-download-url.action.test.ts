import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import * as getDownloadUrl from "../../application/get-concession-document-entry-download-url/get-concession-document-entry-download-url";
import { getConcessionDocumentEntryDownloadUrlAction } from "../../application/get-concession-document-entry-download-url/get-concession-document-entry-download-url.action";

let canManageConcessionMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcession
>;
let getDownloadUrlMock: MockInstance<
    typeof getDownloadUrl.getConcessionDocumentEntryDownloadUrl
>;

const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const concessionDocumentEntryId = "019ee082-3000-7000-a92b-03af505a2bb6";
const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const downloadUrl = { url: "https://storage.example.test/entry.pdf" };
const input = { concessionDocumentId, concessionDocumentEntryId };

beforeEach(() => {
    canManageConcessionMock = vi.spyOn(
        concessionAuthorizationService,
        "canManageConcession",
    );
    getDownloadUrlMock = vi.spyOn(
        getDownloadUrl,
        "getConcessionDocumentEntryDownloadUrl",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getConcessionDocumentEntryDownloadUrlAction", () => {
    describe("success", () => {
        it("returns the download url from the use case and authorizes management through the concession", async () => {
            // Arrange
            getDownloadUrlMock.mockImplementation(
                async ({ authorizeManagement }) => {
                    await authorizeManagement(concessionId);
                    return success(downloadUrl) as never;
                },
            );
            canManageConcessionMock.mockResolvedValue(success() as never);

            // Act
            const result =
                await getConcessionDocumentEntryDownloadUrlAction(input);

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual(downloadUrl);
            expect(getDownloadUrlMock).toHaveBeenCalledWith({
                concessionDocumentId,
                concessionDocumentEntryId,
                authorizeManagement: expect.any(Function),
            });
            expect(canManageConcessionMock).toHaveBeenCalledWith(concessionId);
        });
    });

    describe("failure", () => {
        it("rejects an invalid entry id without reaching the use case", async () => {
            // Arrange
            const invalidInput = {
                concessionDocumentId,
                concessionDocumentEntryId: "not-a-uuid",
            };

            // Act
            const result =
                await getConcessionDocumentEntryDownloadUrlAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getDownloadUrlMock).not.toHaveBeenCalled();
        });
    });
});
