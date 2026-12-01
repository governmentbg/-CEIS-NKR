import { describe, expect, it } from "vitest";

import { expectSuccessResult } from "@/tests/default-assertions";
import { createPublicImageDocument } from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "../../../procedure/tests/integration/procedure-initial-data-factory";
import { createProcedureDocumentAction } from "../../application/create-procedure-document/create-procedure-document.action";
import { updateProcedureDocumentCurrentVersionAction } from "../../application/update-procedure-document-current-version/update-procedure-document-current-version.action";
import { ProcedureDocumentType } from "../../domain/procedure-document-type";
import { procedureDocumentTestingRepository } from "./procedure-document-testing-repository";

describe("updateProcedureDocumentCurrentVersionAction", () => {
    describe("success", () => {
        it("adds a new active version and archives the previous one", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Org"),
                concedentName: uniqueName("Concedent"),
            });
            const { procedureId } = await createProcedureForOfficer({
                concessionName: uniqueName("Concession"),
            });
            const initial = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const replacement = await createPublicImageDocument({
                scopeId: procedureId,
            });
            const createResult = await createProcedureDocumentAction({
                procedureId,
                documentId: initial.documentId,
                type: ProcedureDocumentType.ConcessionDocumentation,
                description: uniqueName("Documentation"),
            });
            expectSuccessResult(createResult);
            const { procedureDocumentId } = createResult.value;

            // Act
            const result = await updateProcedureDocumentCurrentVersionAction({
                procedureDocumentId,
                documentId: replacement.documentId,
            });

            // Assert
            expectSuccessResult(result);
            const entries =
                await procedureDocumentTestingRepository.findEntriesByProcedureDocumentId(
                    procedureDocumentId,
                );
            expect(entries).toHaveLength(2);
            const activeEntries = entries.filter(
                (entry) => entry.activeUntil === null,
            );
            expect(activeEntries).toHaveLength(1);
            expect(activeEntries[0]?.documentId).toBe(replacement.documentId);
        });
    });
});
