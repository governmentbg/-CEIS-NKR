import { revalidatePath } from "next/cache";
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { failure, failureKind, success } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import { concessionDocumentsPath } from "../../application/concession-documents-path";
import * as updateDescription from "../../application/update-concession-document-description/update-concession-document-description";
import { updateConcessionDocumentDescriptionAction } from "../../application/update-concession-document-description/update-concession-document-description.action";

const revalidatePathMock = vi.mocked(revalidatePath);

let canManageConcessionDocumentMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcessionDocument
>;
let updateDescriptionMock: MockInstance<
    typeof updateDescription.updateConcessionDocumentDescription
>;

const concessionDocumentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const concession = { id: "019ee082-1de6-7000-a92b-01af505a2bb6" };
const concessionDocument = { id: concessionDocumentId };
const description = "Актуализиран договор";
const input = { concessionDocumentId, description };

beforeEach(() => {
    canManageConcessionDocumentMock = vi.spyOn(
        concessionAuthorizationService,
        "canManageConcessionDocument",
    );
    updateDescriptionMock = vi.spyOn(
        updateDescription,
        "updateConcessionDocumentDescription",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("updateConcessionDocumentDescriptionAction", () => {
    describe("success", () => {
        it("updates the description for an authorized manager and revalidates the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            updateDescriptionMock.mockResolvedValue(success());

            // Act
            const result =
                await updateConcessionDocumentDescriptionAction(input);

            // Assert
            expectSuccessResult(result);
            expect(updateDescriptionMock).toHaveBeenCalledWith({
                concession,
                concessionDocument,
                description,
            });
            expect(revalidatePathMock).toHaveBeenCalledWith(
                concessionDocumentsPath(concession as never),
            );
        });
    });

    describe("failure", () => {
        it("rejects a blank description without checking authorization", async () => {
            // Arrange
            const invalidInput = { ...input, description: "   " };

            // Act
            const result =
                await updateConcessionDocumentDescriptionAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(canManageConcessionDocumentMock).not.toHaveBeenCalled();
        });

        it("returns the authorization failure without updating the description when the caller cannot manage the document", async () => {
            // Arrange
            const forbidden = failure({
                kind: failureKind.state,
                messageKeyword: "forbidden",
            });
            canManageConcessionDocumentMock.mockResolvedValue(
                forbidden as never,
            );

            // Act
            const result =
                await updateConcessionDocumentDescriptionAction(input);

            // Assert
            expect(result).toBe(forbidden);
            expect(updateDescriptionMock).not.toHaveBeenCalled();
        });

        it("returns the use case failure without revalidating the documents page", async () => {
            // Arrange
            canManageConcessionDocumentMock.mockResolvedValue(
                success({ concessionDocument, concession }) as never,
            );
            const notUpdated = failure({
                kind: failureKind.state,
                messageKeyword: "notEditable",
            });
            updateDescriptionMock.mockResolvedValue(notUpdated);

            // Act
            const result =
                await updateConcessionDocumentDescriptionAction(input);

            // Assert
            expect(result).toBe(notUpdated);
            expect(revalidatePathMock).not.toHaveBeenCalled();
        });
    });
});
