import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { documentService } from "@/building-blocks/document";
import { failureKind } from "@/building-blocks/domain/result";
import { expectFailureResult } from "@/tests/default-assertions";
import { concessionAuthorizationService } from "../../../../concession-authorization-service";
import * as concession from "../../../concession";
import { createConcessionDocumentAction } from "../../application/create-concession-document/create-concession-document.action";
import { ConcessionDocumentType } from "../../domain/concession-document-type";

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const documentId = "019ee082-4000-7000-a92b-04af505a2bb6";
const input = {
    concessionId,
    documentId,
    type: ConcessionDocumentType.ContractOriginal,
    description: "Договор за концесия",
};

let getConcessionMock: MockInstance<typeof concession.getConcession>;
let canManageConcessionMock: MockInstance<
    typeof concessionAuthorizationService.canManageConcession
>;
let validateForAttachMock: MockInstance<
    typeof documentService.validateForAttach
>;

beforeEach(() => {
    getConcessionMock = vi.spyOn(concession, "getConcession");
    canManageConcessionMock = vi.spyOn(
        concessionAuthorizationService,
        "canManageConcession",
    );
    validateForAttachMock = vi.spyOn(documentService, "validateForAttach");
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("createConcessionDocumentAction", () => {
    describe("failure", () => {
        it("rejects an invalid concession id without loading the concession", async () => {
            // Arrange
            const invalidInput = { ...input, concessionId: "not-a-uuid" };

            // Act
            const result = await createConcessionDocumentAction(invalidInput);

            // Assert
            expectFailureResult(result);
            expect(getConcessionMock).not.toHaveBeenCalled();
        });

        it("returns a not-found failure without attaching a document when the concession does not exist", async () => {
            // Arrange
            getConcessionMock.mockResolvedValue(null);

            // Act
            const result = await createConcessionDocumentAction(input);

            // Assert
            expectFailureResult(result, { kind: failureKind.notFound });
            expect(canManageConcessionMock).not.toHaveBeenCalled();
            expect(validateForAttachMock).not.toHaveBeenCalled();
        });
    });
});
