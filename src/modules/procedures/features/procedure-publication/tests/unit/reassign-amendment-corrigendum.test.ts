import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { createUuid } from "@/building-blocks/domain/ids";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared/domain";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";
import { reassignAmendmentCorrigendum } from "../../application/reassign-amendment-corrigendum/reassign-amendment-corrigendum";
import { ProcedurePublication } from "../../domain/procedure-publication";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import { procedurePublicationRepository } from "../../infrastructure/procedure-publication-repository";

const amendmentId = createUuid();
const targetProcedureId = createUuid();

let findCorrigendumSpy: MockInstance<
    typeof procedurePublicationRepository.findCorrigendumByProcedureId
>;
let reassignSpy: MockInstance<
    typeof procedurePublicationRepository.reassignToProcedure
>;
let stampDecisionSpy: MockInstance<
    typeof procedurePublicationRepository.stampAmendmentDecision
>;

function buildCorrigendum(): ProcedurePublication {
    const result = ProcedurePublication.create({
        procedureId: amendmentId,
        publicationFormId: createUuid(),
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        kind: ProcedurePublicationKind.Corrigendum,
        correctsPublicationId: createUuid(),
    });
    expectSuccessResult(result);

    return result.value;
}

beforeEach(() => {
    findCorrigendumSpy = vi
        .spyOn(procedurePublicationRepository, "findCorrigendumByProcedureId")
        .mockResolvedValue(null);
    reassignSpy = vi
        .spyOn(procedurePublicationRepository, "reassignToProcedure")
        .mockResolvedValue();
    stampDecisionSpy = vi
        .spyOn(procedurePublicationRepository, "stampAmendmentDecision")
        .mockResolvedValue();
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("reassignAmendmentCorrigendum", () => {
    describe("success", () => {
        it("reports nothing moved when the amendment owns no corrigendum", async () => {
            // Act
            const result = await reassignAmendmentCorrigendum({
                amendmentId,
                targetProcedureId,
                amendmentDecisionId: null,
            });

            // Assert
            expect(findCorrigendumSpy).toHaveBeenCalledWith(amendmentId);
            expectSuccessResult(result);
            expect(result.value).toEqual({ moved: false });
            expect(reassignSpy).not.toHaveBeenCalled();
        });

        it("moves the amendment's corrigendum onto the target procedure", async () => {
            // Arrange
            const corrigendum = buildCorrigendum();
            findCorrigendumSpy.mockResolvedValue(corrigendum);

            // Act
            const result = await reassignAmendmentCorrigendum({
                amendmentId,
                targetProcedureId,
                amendmentDecisionId: null,
            });

            // Assert
            expectSuccessResult(result);
            expect(result.value).toEqual({ moved: true });
            expect(reassignSpy).toHaveBeenCalledWith(
                corrigendum.id,
                targetProcedureId,
            );
            expect(stampDecisionSpy).not.toHaveBeenCalled();
        });

        it("links the corrigendum to the decision that moves with it", async () => {
            // Arrange
            const corrigendum = buildCorrigendum();
            const amendmentDecisionId = createUuid();
            findCorrigendumSpy.mockResolvedValue(corrigendum);

            // Act
            const result = await reassignAmendmentCorrigendum({
                amendmentId,
                targetProcedureId,
                amendmentDecisionId,
            });

            // Assert
            expectSuccessResult(result);
            expect(corrigendum.amendmentDecisionId).toBe(amendmentDecisionId);
            expect(stampDecisionSpy).toHaveBeenCalledWith(corrigendum);
            expect(reassignSpy).toHaveBeenCalled();
        });
    });

    describe("failure", () => {
        it("refuses a corrigendum already linked to another decision", async () => {
            // Arrange
            const corrigendum = buildCorrigendum();
            corrigendum.linkAmendmentDecision(createUuid());
            findCorrigendumSpy.mockResolvedValue(corrigendum);

            // Act
            const result = await reassignAmendmentCorrigendum({
                amendmentId,
                targetProcedureId,
                amendmentDecisionId: createUuid(),
            });

            // Assert
            expectFailureResult(result);
            expect(reassignSpy).not.toHaveBeenCalled();
            expect(stampDecisionSpy).not.toHaveBeenCalled();
        });
    });
});
