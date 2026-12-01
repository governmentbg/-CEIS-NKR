import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { buildAmendmentProcedureDocumentCopies } from "../../application/copy-procedure-documents-to-amendment/copy-procedure-documents-to-amendment";

describe("buildAmendmentProcedureDocumentCopies", () => {
    describe("success", () => {
        it("produces no copies when the source procedure has no active documents", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Documentless Municipality"),
                concedentName: uniqueName("Documentless Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Documentless Concession"),
            });
            const amendmentProcedureId = globalThis.crypto.randomUUID();

            // Act
            const result = await buildAmendmentProcedureDocumentCopies({
                sourceProcedureId: procedureId,
                amendmentProcedureId,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value.documents).toHaveLength(0);
        });
    });
});
