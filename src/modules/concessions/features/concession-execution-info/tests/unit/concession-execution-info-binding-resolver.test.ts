import { beforeEach, describe, expect, it, vi } from "vitest";

// The concedent identity comes from another module's contract and is stubbed
// rather than reached; the procedure complement is never asked for by a
// special-law concession.
vi.mock("@/modules/core/contract", async () => {
    const actual = await vi.importActual<
        typeof import("@/modules/core/contract")
    >("@/modules/core/contract");

    return {
        ...actual,
        getConcedentOrganizationNameAndType: vi.fn(),
    };
});
vi.mock("@/modules/procedures/contract", async () => {
    const actual = await vi.importActual<
        typeof import("@/modules/procedures/contract")
    >("@/modules/procedures/contract");

    return {
        ...actual,
        getProcedureAwardNoticeSource: vi.fn(),
    };
});

import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { getConcedentOrganizationNameAndType } from "@/modules/core/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import { Concession } from "../../../concession/domain/concession";
import {
    createConcessionExecutionInfoBindingResolver,
    preloadConcessionExecutionInfoBindingResolver,
} from "../../application/concession-execution-info-binding-resolver";

const concedentOrganizationId = createUuid();
const concedentName = "Кмет на община Варна";
const snapshotConcedentName = "Кмет на община Варна към сключването";
const reportingYear = 2025;

const getConcedentMock = vi.mocked(getConcedentOrganizationNameAndType);

function buildConcession(
    law: typeof ConcessionLaw.Zuchk | typeof ConcessionLaw.Zpb,
) {
    const result = Concession.create({
        concedentOrganizationId,
        law,
        concessionName: "Концесия за морски плаж „Офицерски“",
        concedentName: snapshotConcedentName,
        concedentType: ConcedentType.State,
    });
    expectSuccessResult(result);

    return result.value.concession;
}

describe("createConcessionExecutionInfoBindingResolver", () => {
    beforeEach(() => {
        getConcedentMock.mockReset();
        getConcedentMock.mockResolvedValue({
            organizationName: "Община Варна",
            concedentName,
            concedentType: "municipal",
        });
    });

    describe("success", () => {
        it.each([ConcessionLaw.Zuchk, ConcessionLaw.Zpb])(
            "answers the law code verbatim for a %s concession",
            async (law) => {
                // Arrange
                const resolver = createConcessionExecutionInfoBindingResolver(
                    buildConcession(law),
                    { reportingYear },
                );

                // Act
                const resolved = await resolver.resolve(["concession.lawCode"]);

                // Assert
                expect(resolved["concession.lawCode"]).toBe(law);
            },
        );

        it("answers the report's year alongside the concession's own facts", async () => {
            // Arrange
            const resolver = createConcessionExecutionInfoBindingResolver(
                buildConcession(ConcessionLaw.Zuchk),
                { reportingYear },
            );

            // Act
            const resolved = await resolver.resolve([
                "executionInfo.reportingYear",
                "concession.lawCode",
            ]);

            // Assert
            expect(resolved["executionInfo.reportingYear"]).toBe(
                String(reportingYear),
            );
            expect(resolved["concession.lawCode"]).toBe(ConcessionLaw.Zuchk);
        });

        it("answers the grantor type from the owning concedent and its name from the concession", async () => {
            // Arrange
            const resolver = createConcessionExecutionInfoBindingResolver(
                buildConcession(ConcessionLaw.Zuchk),
                { reportingYear },
            );

            // Act
            const resolved = await resolver.resolve([
                "concedent.grantorTypeCode",
                "concession.concedentName",
            ]);

            // Assert
            expect(resolved["concedent.grantorTypeCode"]).toBe("mayor");
            expect(resolved["concession.concedentName"]).toBe(
                snapshotConcedentName,
            );
            expect(resolved["concession.concedentName"]).not.toBe(
                concedentName,
            );
            expect(getConcedentMock).toHaveBeenCalledWith(
                concedentOrganizationId,
            );
        });

        it("answers the same values when preloaded", async () => {
            // Arrange
            const resolver =
                await preloadConcessionExecutionInfoBindingResolver(
                    buildConcession(ConcessionLaw.Zpb),
                    { reportingYear },
                );

            // Act
            const resolved = await resolver.resolve([
                "executionInfo.reportingYear",
                "concession.lawCode",
                "concession.concedentName",
            ]);

            // Assert
            expect(resolved).toEqual({
                "executionInfo.reportingYear": String(reportingYear),
                "concession.lawCode": ConcessionLaw.Zpb,
                "concession.concedentName": snapshotConcedentName,
            });
        });

        it("omits a source id no resolver answers", async () => {
            // Arrange
            const resolver = createConcessionExecutionInfoBindingResolver(
                buildConcession(ConcessionLaw.Zuchk),
                { reportingYear },
            );

            // Act
            const resolved = await resolver.resolve(["unknown.source"]);

            // Assert
            expect(resolved).toEqual({});
        });
    });
});
