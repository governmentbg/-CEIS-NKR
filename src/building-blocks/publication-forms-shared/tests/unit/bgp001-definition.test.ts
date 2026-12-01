import { describe, expect, it } from "vitest";

import { bgp001V1 } from "../../application/providers/bg/definitions/generated/bgp001.v1.generated";
import { answerKey } from "../../domain";
import type {
    PublicationFormChild,
    PublicationFormSection,
} from "../../domain/publication-form-schema";

function allSections(): readonly PublicationFormSection[] {
    const collected: PublicationFormSection[] = [];
    const visit = (sections: readonly PublicationFormSection[]): void => {
        for (const section of sections) {
            collected.push(section);
            visit(
                section.children
                    .filter((child) => child.kind === "section")
                    .map((child) => child.section),
            );
        }
    };
    visit(bgp001V1.schema.sections);

    return collected;
}

function sectionById(sectionId: string): PublicationFormSection {
    const found = allSections().find((section) => section.id === sectionId);

    if (!found) {
        throw new Error(`Section "${sectionId}" is not in the definition.`);
    }

    return found;
}

function grantorSectionChildren(): readonly PublicationFormChild[] {
    const administrative = bgp001V1.schema.sections.find(
        (section) => section.id === "1",
    );
    const grantor = administrative?.children.find(
        (child) => child.kind === "section" && child.section.id === "1.1",
    );

    if (grantor?.kind !== "section") {
        throw new Error("bgp001 has no grantor section 1.1.");
    }

    return grantor.section.children;
}

describe("the bgp001 definition", () => {
    describe("success", () => {
        it("states the grantor's name, required and bound from the procedure's concedent name", () => {
            // Act
            const node = bgp001V1.schema.nodes["grantor.name"];
            const binding = bgp001V1.bindings.find(
                (candidate) =>
                    "nodeKey" in candidate &&
                    candidate.nodeKey === answerKey("grantor.name"),
            );

            // Assert
            expect(node?.fieldType).toBe("text");
            expect(node?.constraints?.required).toBe(true);
            expect(node?.constraints?.maxLength).toBe(500);
            expect(node?.readOnly).toBe(true);
            expect(binding).toMatchObject({
                sourceId: "procedure.concedentName",
            });
        });

        it("places the grantor's name directly below the grantor type and above the joint authorities", () => {
            // Act
            const order = grantorSectionChildren().map((child) =>
                child.kind === "node" ? child.nodeId : child.section.id,
            );

            // Assert
            expect(order.slice(0, 3)).toEqual([
                "grantor.type",
                "grantor.name",
                "grantor.jointAuthorities",
            ]);
        });

        it("numbers the sections the specification groups its points under", () => {
            // Arrange
            const numberedSections = [
                ["1.5", "1.5"],
                ["2.1", "2.1"],
                ["2.2", "2.2"],
                ["2.2.1", "2.2.1"],
                ["2.2.2", "2.2.2"],
                ["2.2.3", "2.2.3"],
                ["2.2.4", "2.2.4"],
                ["2.2.4.2", "concessionSubject.additionalCpvCodes"],
                ["2.2.5.1", "concessionObject.locations"],
                ["2.3", "2.3"],
                ["2.5", "2.5"],
                ["2.6.5", "mainServicesEstimatedPrices"],
                ["2.7", "2.7"],
                ["2.8", "2.8"],
                ["2.12", "2.12"],
                ["2.13", "2.13"],
                ["2.14", "2.14"],
                ["2.15", "2.15"],
                ["2.16", "2.16"],
                ["3.2.3", "3.2.3"],
                ["3.3.1", "3.3.1"],
                ["3.3.2", "3.3.2"],
                ["3.5.1", "capabilityRequirements.professionalCapabilities"],
                ["3.5.2", "capabilityRequirements.technicalCapabilities"],
                ["3.5.3", "capabilityRequirements.financialEconomicStanding"],
                ["3.6", "3.6"],
                ["3.8.1", "reviewInformation.reviewBody"],
                ["3.10", "3.10"],
            ] as const;

            // Assert
            for (const [pointNumber, sectionId] of numberedSections) {
                expect(sectionById(sectionId).pointNumber).toBe(pointNumber);
            }
        });

        it("leaves unnumbered the groupings the specification lists without a point of their own", () => {
            // Arrange
            const unnumberedSectionIds = [
                "grantor.jointAuthorities",
                "additionalInformationOffice.address",
                "communicationMeans.electronic.channels",
                "communicationMeans.postal.channels",
                "concessionSubject.construction",
                "concessionSubject.services",
                "otherConcessionRequirements",
                "awardCriteria",
            ] as const;

            // Assert
            for (const sectionId of unnumberedSectionIds) {
                expect(sectionById(sectionId).pointNumber).toBeUndefined();
            }
        });

        it("numbers a field the specification counts as a point of its own", () => {
            // Arrange
            const singleFieldPoints = [
                ["1.3.1", "additionalInformationOffice.name"],
                ["1.3.2", "additionalInformationOffice.addressType"],
                ["2.2.4.1", "concessionSubject.mainCpvCode"],
                ["2.2.5.1.1", "concessionObject.locations.settlement"],
                ["2.2.5.2", "concessionObject.shortDescription"],
                ["2.2.5.3.2", "concessionTerritory.identifier"],
                ["2.4.2", "concessionDuration.canChangeByOffer"],
                ["2.6.1", "economicBalanceRisk"],
                ["2.6.6", "otherImplementationConditions"],
                ["2.10.1.1.2", "performanceGuarantees.items.provisionMethod"],
                ["2.10.2.1", "otherSecurities.items.typeAndSecuredObligation"],
                ["2.11.1", "concessionRemuneration.oneTimeFee"],
                ["2.11.5", "concessionRemuneration.gracePeriod"],
                ["2.15.2", "delegatedStateActivity.competentAuthority"],
                ["3.2.1", "submissionDeadline.date"],
                ["3.3.1.3", "offerRequirements.minimumRequirements.legal"],
                ["3.3.2.1", "offerRequirements.offersWithVariants"],
                [
                    "3.7.1.5",
                    "contractSigningSubject.publicPrivateCompany.controlChangeNotificationProcedure",
                ],
                [
                    "3.7.3",
                    "contractSigningSubject.projectCompanyIfOfferedByParticipant",
                ],
                ["3.8.2", "reviewInformation.deadlineInformationOffice"],
                ["3.8.4", "reviewInformation.appealDeadline"],
            ] as const;

            // Assert
            for (const [pointNumber, nodeId] of singleFieldPoints) {
                expect(bgp001V1.schema.nodes[nodeId]?.pointNumber).toBe(
                    pointNumber,
                );
            }
        });

        it("claims each point number once across its sections and its fields", () => {
            // Act
            const claimed = [
                ...allSections()
                    .map((section) => section.pointNumber)
                    .filter((pointNumber) => pointNumber !== undefined),
                ...Object.values(bgp001V1.schema.nodes)
                    .map((node) => node.pointNumber)
                    .filter((pointNumber) => pointNumber !== undefined),
            ];

            // Assert
            expect(new Set(claimed).size).toBe(claimed.length);
        });
    });
});
