import { describe, expect, it } from "vitest";

import {
    buildConcessionExecutionInfoConcedentOrganizationValues,
    buildConcessionExecutionInfoInitialAnswers,
    buildConcessionExecutionInfoReadOnlyNodeKeys,
} from "../../application/providers/bg/seeds/concession-execution-info.seed";
import type { ConcessionExecutionSeedData } from "../../domain";

const execution: ConcessionExecutionSeedData = {
    concessionaireName: "Морски плажове ЕООД",
    concessionaireRegistrationData: "ЕИК 205123456",
    concessionaireNationality: "BGR",
    worksVolume: "Изграждане на укрепително съоръжение",
    services: [
        {
            name: "Отдаване под наем на плажни принадлежности",
            cpvCode: "92330000",
        },
        { name: "Водно спасяване", cpvCode: "75252000" },
    ],
    economicActivities: [
        { description: "Търговска дейност с обекта на концесията" },
    ],
    investmentProgramAmountEur: "250000",
};

describe("buildConcessionExecutionInfoInitialAnswers", () => {
    describe("success", () => {
        it("seeds the concessionaire, the assigned groups with their rows, and the programme total", () => {
            // Act
            const { values, repeatableInstances } =
                buildConcessionExecutionInfoInitialAnswers({
                    concessionExecution: execution,
                });

            // Assert
            expect(values).toEqual({
                "concessionaire.name#0": execution.concessionaireName,
                "concessionaire.registrationId#0":
                    execution.concessionaireRegistrationData,
                "concessionaire.nationality#0":
                    execution.concessionaireNationality,
                "construction.applicable#0": "applicable",
                "construction.items.description#0.0": execution.worksVolume,
                "services.applicable#0": "applicable",
                "services.items.description#0.0": execution.services[0].name,
                "services.items.cpvCode#0.0": execution.services[0].cpvCode,
                "services.items.description#0.1": execution.services[1].name,
                "services.items.cpvCode#0.1": execution.services[1].cpvCode,
                "businessActivities.applicable#0": "applicable",
                "businessActivities.items.description#0.0":
                    execution.economicActivities[0].description,
                "investmentProgram.totalContracted#0":
                    execution.investmentProgramAmountEur,
            });
            expect(repeatableInstances).toEqual({
                "construction.items#0": 1,
                "services.items#0": 2,
                "businessActivities.items#0": 1,
            });
        });

        // An unassigned group is answered «не е приложимо» rather than left
        // open, so the author is not shown an empty row for work the contract
        // does not include.
        it("marks each of 3.3–3.5 not applicable when the register assigns nothing", () => {
            // Act
            const { values, repeatableInstances } =
                buildConcessionExecutionInfoInitialAnswers({
                    concessionExecution: {
                        services: [],
                        economicActivities: [],
                    },
                });

            // Assert
            expect(values).toEqual({
                "construction.applicable#0": "notApplicable",
                "services.applicable#0": "notApplicable",
                "businessActivities.applicable#0": "notApplicable",
            });
            expect(repeatableInstances).toEqual({});
        });

        it("treats a blank works volume as unassigned and skips blank scalar values", () => {
            // Act
            const { values, repeatableInstances } =
                buildConcessionExecutionInfoInitialAnswers({
                    concessionExecution: {
                        concessionaireName: "   ",
                        worksVolume: " ",
                        services: [],
                        economicActivities: [],
                        investmentProgramAmountEur: "",
                    },
                });

            // Assert
            expect(values["concessionaire.name#0"]).toBeUndefined();
            expect(values["construction.applicable#0"]).toBe("notApplicable");
            expect(
                values["construction.items.description#0.0"],
            ).toBeUndefined();
            expect(
                values["investmentProgram.totalContracted#0"],
            ).toBeUndefined();
            expect(repeatableInstances).toEqual({});
        });

        it("starts from nothing when the seed carries no concession block", () => {
            // Act
            const initial = buildConcessionExecutionInfoInitialAnswers({});

            // Assert
            expect(initial).toEqual({ values: {}, repeatableInstances: {} });
        });
    });
});

describe("buildConcessionExecutionInfoReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks nothing, since every seeded value is the author's to correct", () => {
            // Assert
            expect(buildConcessionExecutionInfoReadOnlyNodeKeys()).toEqual([]);
        });
    });
});

describe("buildConcessionExecutionInfoConcedentOrganizationValues", () => {
    describe("success", () => {
        it("owns no concedent-managed answer, since Section I is bound rather than seeded", () => {
            // Assert
            expect(
                buildConcessionExecutionInfoConcedentOrganizationValues({
                    name: "Община Варна",
                    email: "kmet@varna.bg",
                }),
            ).toEqual({});
        });
    });
});
