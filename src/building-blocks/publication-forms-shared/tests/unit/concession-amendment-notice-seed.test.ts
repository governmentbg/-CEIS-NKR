import { describe, expect, it } from "vitest";

import { buildConcessionAmendmentNoticeInitialAnswers } from "../../application/providers/bg/seeds/concession-amendment-notice.seed";
import type {
    ConcedentOrganizationSeedData,
    ConcessionIdentificationSeedData,
} from "../../domain";

const organization: ConcedentOrganizationSeedData = {
    name: "Община Варна",
    email: "obshtina@varna.bg",
};

const identification: ConcessionIdentificationSeedData = {
    awardDecisionNumber: "РД-01-01",
    awardDecisionDate: "2025-12-01",
    subjectShortDescription:
        "Предоставяне на концесия за услуга върху морски плаж „Варна - централен“.",
    mainCpvCode: "98351000",
    additionalCpvCodes: ["92610000", "55410000"],
    euFundedProject: "yes",
    euProjectInformation: "ОП „Развитие на регионите“",
};

describe("buildConcessionAmendmentNoticeInitialAnswers", () => {
    describe("success", () => {
        it("seeds the concession's identification as answers the author can change", () => {
            // Act
            const answers = buildConcessionAmendmentNoticeInitialAnswers({
                concedentOrganization: organization,
                concessionIdentification: identification,
            });

            // Assert
            expect(answers).toEqual({
                values: {
                    "grantor.email#0": organization.email,
                    "awardDecision.number#0":
                        identification.awardDecisionNumber,
                    "awardDecision.date#0": identification.awardDecisionDate,
                    "concessionSubject.shortDescription#0":
                        identification.subjectShortDescription,
                    "concessionSubject.mainCpvCode#0":
                        identification.mainCpvCode,
                    "concessionSubject.additionalCpvCodes.code#0.0":
                        identification.additionalCpvCodes?.[0],
                    "concessionSubject.additionalCpvCodes.code#0.1":
                        identification.additionalCpvCodes?.[1],
                    "euFundedProject#0": identification.euFundedProject,
                    "euFundedProject.info#0":
                        identification.euProjectInformation,
                },
                repeatableInstances: {
                    "concessionSubject.additionalCpvCodes#0": 2,
                },
            });
        });

        it("leaves an identification value no earlier notice stated for the author to enter", () => {
            // Arrange
            const blankIdentification: ConcessionIdentificationSeedData = {
                awardDecisionNumber: "РД-01-01",
                awardDecisionDate: "",
                subjectShortDescription: "  ",
                mainCpvCode: "",
                additionalCpvCodes: [],
                euFundedProject: "",
                euProjectInformation: "",
            };

            // Act
            const answers = buildConcessionAmendmentNoticeInitialAnswers({
                concessionIdentification: blankIdentification,
            });

            // Assert
            expect(answers).toEqual({
                values: {
                    "awardDecision.number#0":
                        blankIdentification.awardDecisionNumber,
                },
                repeatableInstances: {},
            });
        });

        it("seeds only the concedent block when no identification is given", () => {
            // Act
            const answers = buildConcessionAmendmentNoticeInitialAnswers({
                concedentOrganization: organization,
            });

            // Assert
            expect(answers).toEqual({
                values: { "grantor.email#0": organization.email },
                repeatableInstances: {},
            });
        });
    });
});
