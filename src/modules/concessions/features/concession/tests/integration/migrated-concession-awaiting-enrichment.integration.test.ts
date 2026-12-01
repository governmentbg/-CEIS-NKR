import { describe, expect, it } from "vitest";

import { keywords } from "@/building-blocks/domain/domain-keywords";
import type { Result } from "@/building-blocks/domain/result";
import { failureKind } from "@/building-blocks/domain/result";
import {
    expectFailureResult,
    expectSuccessResult,
} from "@/tests/default-assertions";

import {
    attachConcessionDocument,
    createOfficerWithMigratedOpenConcession,
} from "../../../../tests/integration/concession-initial-data-factory";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { createConcessionExecutionInfoAction } from "../../../concession-execution-info/application/create-concession-execution-info/create-concession-execution-info.action";
import { createConcessionAmendmentAction } from "../../application/create-concession-amendment/create-concession-amendment.action";
import { terminateConcession } from "../../application/terminate-concession/terminate-concession";
import { ConcessionStatus } from "../../domain/concession-status";
import { concessionRepository } from "../../infrastructure/concession-repository";
import { concessionTestingRepository } from "./concession-testing-repository";

const terminatedOn = new Date("2026-09-30T00:00:00.000Z");
const reportingYear = 2026;

describe("actions on a migrated concession awaiting enrichment", () => {
    describe("success", () => {
        it("lets an amendment start once the basic data is enriched", async () => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();
            await concessionTestingRepository.stampBasicDataEnriched(
                concessionId,
            );

            // Act
            const result = await createConcessionAmendmentAction({
                concessionId,
            });

            // Assert
            expectSuccessResult(result);
        });
    });

    describe("failure", () => {
        it.each([
            {
                action: "starting an amendment",
                act: (concessionId: string): Promise<Result<unknown>> =>
                    createConcessionAmendmentAction({ concessionId }),
            },
            {
                action: "creating execution information",
                act: (concessionId: string): Promise<Result<unknown>> =>
                    createConcessionExecutionInfoAction({
                        concessionId,
                        reportingYear,
                    }),
            },
            {
                action: "terminating the concession",
                act: async (concessionId: string): Promise<Result<unknown>> => {
                    await attachConcessionDocument({
                        concessionId,
                        type: ConcessionDocumentType.TerminationAct,
                    });

                    return (await terminateConcession(
                        concessionId,
                        terminatedOn,
                    )) as Result<unknown>;
                },
            },
        ])("refuses $action", async ({ act }) => {
            // Arrange
            const { concessionId } =
                await createOfficerWithMigratedOpenConcession();

            // Act
            const result = await act(concessionId);

            // Assert
            expectFailureResult(result, { kind: failureKind.state });
            expect(result.error.messageKeyword).toBe(
                keywords.migratedRecord.errors.awaitingEnrichment,
            );
            const concession =
                await concessionRepository.findById(concessionId);
            expect(concession?.status).toBe(ConcessionStatus.Open);
        });
    });
});
