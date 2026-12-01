import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { expectFailureResult } from "@/tests/default-assertions";
import {
    Concession,
    type ConcessionProps,
} from "../../../concession/domain/concession";
import { ConcessionStatus } from "../../../concession/domain/concession-status";
import { ConcessionSubjectType } from "../../../concession/domain/concession-subject-type";
import { ConcessionDocumentType } from "../../../concession-documents/domain/concession-document-type";
import { concessionPublicationStepLabels } from "../../components/concession-publication-step/concession-publication-step-labels";

const concedentOrganizationId = "11111111-1111-7111-8111-111111111111";
const procedureId = "33333333-3333-7333-8333-333333333333";

// An all-null draft fails every required check at once, so the issues it
// produces are the full set of field paths the publication step can be asked to
// label. Anything the validator gains later shows up here as an unlabelled path
// rather than reaching the operator as a raw identifier like "objectNutsCode".
function buildEmptyDraft(overrides: Partial<ConcessionProps> = {}): Concession {
    return new Concession({
        id: "019ee082-1de6-7000-a92b-01af505a2bb6",
        concedentOrganizationId,
        law: ConcessionLaw.Zuchk,
        status: ConcessionStatus.Draft,
        procedureId: null,
        procedurePublicationNumber: null,
        publicationNumber: null,
        concessionName: "",
        isAboveEuropeanThreshold: null,
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        placesOfPerformance: [],
        awardDecisionNumber: null,
        awardDecisionDate: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        minimumConcessionRemunerationEur: null,
        concessionPaymentsEur: null,
        euFundedProject: null,
        euProjectInformation: null,
        objectShortDescription: null,
        concessionTerritory: null,
        geoLat: null,
        geoLng: null,
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        concedentName: "",
        jointConcedents: [],
        ...overrides,
    } as ConcessionProps);
}

function unlabelledPaths(concession: Concession): readonly string[] {
    const result = concession.validateForPublication();

    expectFailureResult(result);

    const reportedPaths = (result.error.issues ?? []).map((issue) =>
        issue.path.join("."),
    );

    expect(reportedPaths.length).toBeGreaterThan(0);

    const { basicDataFieldLabels } = concessionPublicationStepLabels;

    return [...new Set(reportedPaths)].filter(
        (path) =>
            !basicDataFieldLabels[path] &&
            !basicDataFieldLabels[path.split(".")[0] as string],
    );
}

describe("concessionPublicationStepLabels", () => {
    describe("failure", () => {
        it("labels every field path validateForPublication reports under a special law", () => {
            // Arrange
            const concession = buildEmptyDraft();

            // Act
            const unlabelled = unlabelledPaths(concession);

            // Assert
            expect(unlabelled).toEqual([]);
        });

        // The two ЗК-only sub-type paths are unreachable under a special law, so
        // the construction and services subjects are each driven on their own.
        it.each([
            ConcessionSubjectType.Construction,
            ConcessionSubjectType.Services,
        ])(
            "labels every field path validateForPublication reports for a ЗК %s concession",
            (concessionSubjectType) => {
                // Arrange
                const concession = buildEmptyDraft({
                    law: ConcessionLaw.Zk,
                    procedureId,
                    isAboveEuropeanThreshold: false,
                    concessionSubjectType,
                });

                // Act
                const unlabelled = unlabelledPaths(concession);

                // Assert
                expect(unlabelled).toEqual([]);
            },
        );
    });

    describe("success", () => {
        // A missing document is reported as ["type", <ConcessionDocumentType>],
        // so the type itself has to carry the label rather than the generic
        // "type" root the basic-data table would never hold.
        it.each(Object.values(ConcessionDocumentType))(
            "labels the %s document type a missing-document issue names",
            (documentType) => {
                // Arrange
                const { findDocumentTypeLabel } =
                    concessionPublicationStepLabels;

                // Act
                const label = findDocumentTypeLabel(documentType);

                // Assert
                expect(label).toBeDefined();
            },
        );

        it("returns no label for a value that is not a document type", () => {
            // Arrange
            const notADocumentType = "type";
            const { findDocumentTypeLabel } = concessionPublicationStepLabels;

            // Act
            const label = findDocumentTypeLabel(notADocumentType);

            // Assert
            expect(label).toBeUndefined();
        });
    });
});
