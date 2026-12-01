import { describe, expect, it } from "vitest";

import {
    cpvCodes,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import { expectSuccessResult } from "@/tests/default-assertions";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedurePublicationAction } from "../../../procedure-publication";
import { getPublishedProceduresForMap } from "../../application/get-published-procedures-for-map/get-published-procedures-for-map";
import { updateDraftBasicDataAction } from "../../application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureType } from "../../domain/procedure-type";
import { ServicesSubType } from "../../domain/services-sub-type";
import {
    createConcedentOfficer,
    createProcedureForOfficer,
} from "./procedure-initial-data-factory";
import { procedureTestingRepository } from "./procedure-testing-repository";

const seededSettlement = settlements.all[0];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);

describe("getPublishedProceduresForMap", () => {
    describe("success", () => {
        it("returns a pin for a procedure open for submission", async () => {
            // Arrange
            await createConcedentOfficer({
                organizationName: uniqueName("Getmap Municipality"),
                concedentName: uniqueName("Getmap Concedent"),
            });
            const concessionName = uniqueName("Процедура за картата");
            const { procedureId } = await createProcedureForOfficer({
                concessionName,
            });
            expectSuccessResult(
                await updateDraftBasicDataAction({
                    procedureId,
                    concessionName,
                    concessionSubjectType: ConcessionSubjectType.Services,
                    servicesSubTypes: [ServicesSubType.Business],
                    isSectorActivity: false,
                    isReservedConcession: false,
                    subjectShortDescription: "x".repeat(60),
                    cpvMain: cpvCodes.all[0].id,
                    objectSettlement: seededSettlement.id,
                    objectMunicipality: seededSettlement.municipalityId,
                    objectNutsCode: nutsCodes.all[0].id,
                    objectShortDescription: "x".repeat(40),
                    geoLat: 42,
                    geoLng: 23,
                    estimatedValueEur: 1_000_000,
                    maxDurationMonths: 120,
                    durationCanChangeByOffer: false,
                    procedureType: ProcedureType.Open,
                    submissionDeadline: futureSubmissionDeadline,
                    awardCriteria: [
                        { criterionName: "Price", relativeWeight: 100 },
                    ],
                    euFunded: false,
                }),
            );
            const publicationResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(publicationResult);
            await procedureTestingRepository.markPublicationPublished(
                publicationResult.value.procedurePublicationId,
                new Date(),
            );
            await procedureTestingRepository.markOpenForSubmission(
                procedureId,
                uniqueName("1127-1"),
            );

            // Act
            const pins = await getPublishedProceduresForMap();

            // Assert
            const pin = pins.find((candidate) => candidate.id === procedureId);
            expect(pin).toBeDefined();
            expect(pin?.concessionName).toBe(concessionName);
            expect(pin?.geoLat).toBe(42);
            expect(pin?.geoLng).toBe(23);
            expect(pin?.isAboveEuropeanThreshold).toBe(false);
        });
    });
});
