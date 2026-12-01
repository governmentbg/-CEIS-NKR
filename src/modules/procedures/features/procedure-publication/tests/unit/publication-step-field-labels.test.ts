import { describe, expect, it } from "vitest";

import { expectFailureResult } from "@/tests/default-assertions";
import { basicDataFieldLabels } from "../../../procedure/components/procedure-basic-data/procedure-basic-data-labels";
import {
    Procedure,
    type ProcedureProps,
} from "../../../procedure/domain/procedure";
import { ProcedureStatus } from "../../../procedure/domain/procedure-status";

// An all-null draft fails every required check at once, so the issues it
// produces are the full set of field paths the publication step can be asked to
// label. Anything the validator gains later shows up here as an unlabelled path
// rather than reaching the operator as a raw identifier like "objectNutsCode".
function buildEmptyDraft(): Procedure {
    return new Procedure({
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        status: ProcedureStatus.Draft,
        deletedAt: null,
        concessionName: "",
        isMigrated: false,
        basicDataEnrichedAt: null,
        legacyOjsNumber: null,
        estimatedValueBgn: null,
        isAboveEuropeanThreshold: false,
        concessionSubjectType: null,
        constructionSubTypes: [],
        servicesSubTypes: [],
        isSectorActivity: null,
        isReservedConcession: null,
        subjectShortDescription: null,
        cpvMain: null,
        cpvAdditional: [],
        businessActivities: [],
        objectSettlement: null,
        objectMunicipality: null,
        objectNutsCode: null,
        objectShortDescription: null,
        concessionTerritory: null,
        hasAccessories: null,
        accessoriesDescription: null,
        geoLat: null,
        geoLng: null,
        estimatedValueEur: null,
        maxDurationMonths: null,
        durationCanChangeByOffer: null,
        procedureType: null,
        submissionDeadline: null,
        awardCriteria: null,
        euFunded: null,
        euProjectInfo: null,
        batchId: null,
        concedentName: "Кмет на община Тестово",
        jointConcedents: [],
        amendmentOfProcedureId: null,
        repeatOfProcedureId: null,
        finishedAt: null,
        suspendedAt: null,
        resumptionAt: null,
        originalSubmissionDeadline: null,
    } satisfies ProcedureProps);
}

describe("basicDataFieldLabels", () => {
    describe("failure", () => {
        it("labels every field path validateForPublication can report", () => {
            // Arrange
            const procedure = buildEmptyDraft();

            // Act
            const result = procedure.validateForPublication();

            // Assert
            expectFailureResult(result);
            const reportedPaths = (result.error.issues ?? []).map((issue) =>
                issue.path.join("."),
            );
            expect(reportedPaths.length).toBeGreaterThan(0);
            const unlabelled = [...new Set(reportedPaths)].filter(
                (path) =>
                    !basicDataFieldLabels[path] &&
                    !basicDataFieldLabels[path.split(".")[0] as string],
            );
            expect(unlabelled).toEqual([]);
        });
    });
});
