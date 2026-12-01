import { describe, expect, it } from "vitest";
import { ConcedentType } from "@/building-blocks/domain/concedent-type";
import { cpvCodes, settlements } from "@/building-blocks/domain/nomenclatures";
import { authorizationRoleNames } from "@/building-blocks/infrastructure/authorization";
import {
    PublicationFormKind,
    PublicationFormStatus,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    BgPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { ConcedentUpdatedEvent } from "@/modules/core/contract";
import { expectSuccessResult } from "@/tests/default-assertions";
import {
    createConcedent,
    fillConcedentContactDetails,
    validAddress,
    validNutsCode,
    validPostCode,
    validServiceName,
    validSettlementId,
} from "@/tests/integration/shared-initial-data-factory";
import { uniqueName } from "@/tests/integration/unique-fixture-data";

import { createProcedureAction } from "../../../procedure/application/create-procedure/create-procedure.action";
import { updateDraftBasicDataAction } from "../../../procedure/application/update-draft-basic-data/update-draft-basic-data.action";
import { ConcessionSubjectType } from "../../../procedure/domain/concession-subject-type";
import { ProcedureType } from "../../../procedure/domain/procedure-type";
import { ServicesSubType } from "../../../procedure/domain/services-sub-type";
import { createProcedurePublicationAction } from "../../application/create-procedure-publication/create-procedure-publication.action";
import { ConcedentUpdatedSyncPublicationForms } from "../../application/domain-event-handlers/concedent-updated-sync-publication-forms";
import { getProcedurePublicationView } from "../../application/get-procedure-publication";
import { getProcedurePublicationList } from "../../application/get-procedure-publication-list/get-procedure-publication-list";
import { saveProcedurePublicationDraftAction } from "../../application/save-procedure-publication-draft/save-procedure-publication-draft.action";
import { procedurePublicationTestingRepository } from "./procedure-publication-testing-repository";

const seededSettlement = settlements.all[0];
const seededCpv = cpvCodes.all[0];
const subjectShortDescription = "x".repeat(60);
const objectShortDescription = "y".repeat(40);
const estimatedValueEur = 900_000;
const maxDurationMonths = 120;
const awardCriteria = [
    { criterionName: "Highest annual fee", relativeWeight: 70 },
    { criterionName: "Investment programme", relativeWeight: 30 },
];
const futureSubmissionDeadline = new Date(
    Date.now() + 365 * 24 * 60 * 60 * 1000,
);

interface BelowThresholdProcedure {
    readonly procedureId: string;
    readonly concessionName: string;
    readonly concedentId: string;
    readonly organizationId: string;
    readonly concedentName: string;
}

async function createBelowThresholdProcedure({
    jointConcedentOrganizationIds = [],
}: {
    readonly jointConcedentOrganizationIds?: readonly string[];
} = {}): Promise<BelowThresholdProcedure> {
    const primaryConcedentName = uniqueName("BGP001 Concedent");
    const concedent = await createConcedent({
        organizationName: uniqueName("BGP001 Municipality"),
        concedentName: primaryConcedentName,
        roles: [
            authorizationRoleNames.organizationAdministrator,
            authorizationRoleNames.organizationOfficer,
        ],
        signInAsConcedent: true,
    });
    await fillConcedentContactDetails(concedent.concedentId);

    const concessionName = uniqueName("BGP001 Concession");
    const createResult = await createProcedureAction({
        concessionName,
        isAboveEuropeanThreshold: false,
        jointConcedentOrganizationIds: [...jointConcedentOrganizationIds],
    });
    expectSuccessResult(createResult);

    const { procedureId } = createResult.value;
    const updateResult = await updateDraftBasicDataAction({
        procedureId,
        concessionName,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: [ServicesSubType.Business],
        isSectorActivity: false,
        isReservedConcession: false,
        subjectShortDescription,
        cpvMain: seededCpv.id,
        objectSettlement: seededSettlement.id,
        objectMunicipality: seededSettlement.municipalityId,
        objectNutsCode: validNutsCode,
        objectShortDescription,
        geoLat: 42,
        geoLng: 23,
        estimatedValueEur,
        maxDurationMonths,
        durationCanChangeByOffer: false,
        procedureType: ProcedureType.Open,
        submissionDeadline: futureSubmissionDeadline,
        awardCriteria,
        euFunded: false,
    });
    expectSuccessResult(updateResult);

    return {
        procedureId,
        concessionName,
        concedentId: concedent.concedentId,
        organizationId: concedent.organizationId,
        concedentName: primaryConcedentName,
    };
}

describe("createProcedurePublicationAction for a below-threshold procedure", () => {
    describe("success", () => {
        it("creates a bg:bgp001 form pinned to the provider version", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();

            // Act
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });

            // Assert
            expectSuccessResult(createResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    createResult.value.procedurePublicationId,
                );
            expect(link?.formKey).toBe(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );
            const form =
                await procedurePublicationTestingRepository.findFormById(
                    link?.publicationFormId ?? "",
                );
            expect(form?.kind).toBe(PublicationFormKind.BgNational);
            expect(form?.providerVersion).toBe("v1");
            expect(form?.status).toBe(PublicationFormStatus.Draft);
        });

        it("renders three visible left-menu pages, the first of which names no tab sections", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const { pageLayout, schema } = view.value.publication?.model ?? {};
            // The layout covers every root section, including the hidden change
            // block a corrigendum carries; a page whose section is hidden is
            // dropped from the wizard, so only three are ever rendered.
            expect(pageLayout?.pages.map((page) => page.sectionId)).toEqual([
                "1",
                "2",
                "3",
                "change",
            ]);
            expect(
                schema?.sections.find((section) => section.id === "change")
                    ?.hidden,
            ).toBe(true);
            expect(pageLayout?.pages[0]?.tabSectionIds).toEqual([]);
            expect(pageLayout?.pages[1]?.tabSectionIds).toHaveLength(5);
            expect(pageLayout?.pages[2]?.tabSectionIds).toHaveLength(4);
        });

        it("prefills the bound and seeded answers and locks them read-only", async () => {
            // Arrange
            const { procedureId, concessionName } =
                await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            expect(model?.answers.values[answerKey("concessionName")]).toBe(
                concessionName,
            );
            expect(
                model?.answers.values[answerKey("concessionSubject.type")],
            ).toBe("services");
            expect(
                model?.answers.values[
                    answerKey("estimatedConcessionValueEurExclVat")
                ],
            ).toBe(String(estimatedValueEur));
            expect(model?.answers.values[answerKey("grantor.type")]).toBe(
                "mayor",
            );
            expect(
                model?.answers.values[answerKey("grantor.address.nutsCode")],
            ).toBe(validNutsCode);
            expect(
                model?.answers.values[answerKey("grantor.address.postalCode")],
            ).toBe(validPostCode);
            expect(
                model?.answers.values[
                    answerKey("grantor.address.streetAddress")
                ],
            ).toBe(validAddress);
            expect(
                model?.answers.values[
                    answerKey("reviewInformation.reviewBody.name")
                ],
            ).toBe("Комисия за защита на конкуренцията");
            expect(model?.schema.nodes.concessionName?.readOnly).toBe(true);
            expect(model?.schema.nodes["grantor.type"]?.readOnly).toBe(true);
            expect(model?.readOnlyNodeKeys).toContain(
                answerKey("grantor.address.streetAddress"),
            );
        });

        it("prefills the additional-information office from the service contact, locking its name and leaving its address editable", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            expect(
                model?.answers.values[
                    answerKey("additionalInformationOffice.name")
                ],
            ).toBe(validServiceName);
            expect(
                model?.answers.values[
                    answerKey("additionalInformationOffice.address.settlement")
                ],
            ).toBe(validSettlementId);
            expect(
                model?.answers.values[
                    answerKey("additionalInformationOffice.address.nutsCode")
                ],
            ).toBe(validNutsCode);
            expect(
                model?.answers.values[
                    answerKey(
                        "additionalInformationOffice.address.streetAddress",
                    )
                ],
            ).toBe(validAddress);
            expect(model?.readOnlyNodeKeys).toContain(
                answerKey("additionalInformationOffice.name"),
            );
            expect(model?.readOnlyNodeKeys).not.toContain(
                answerKey("additionalInformationOffice.address.settlement"),
            );
            expect(model?.readOnlyNodeKeys).not.toContain(
                answerKey("additionalInformationOffice.email"),
            );
        });

        it("leaves the approval-decision fields empty until the opening decision carries one", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const { answers } = view.value.publication?.model ?? {};
            expect(answers?.values[answerKey("approvalDecision.number")]).toBe(
                "",
            );
            expect(answers?.values[answerKey("approvalDecision.date")]).toBe(
                "",
            );
        });

        it("fills the bound award-criteria rows from the procedure", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const { answers } = view.value.publication?.model ?? {};
            expect(answers?.repeatableInstances["awardCriteria#0"]).toBe(
                awardCriteria.length,
            );
            expect(
                answers?.values[answerKey("awardCriteria.criterion", "0.0")],
            ).toBe(awardCriteria[0]?.criterionName);
            expect(
                answers?.values[
                    answerKey("awardCriteria.relativeWeight", "0.1")
                ],
            ).toBe(String(awardCriteria[1]?.relativeWeight));
        });

        it("saves a deliberately incomplete answer set without raising validation errors", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { procedurePublicationId } = createResult.value;
            const view = await getProcedurePublicationView(
                procedureId,
                procedurePublicationId,
            );
            expectSuccessResult(view);
            const answers = view.value.publication?.model.answers;
            const otherRelevantInformation = uniqueName("Relevant information");
            const partialAnswers = {
                formKey: answers?.formKey ?? "",
                providerVersion: answers?.providerVersion ?? "",
                values: {
                    ...answers?.values,
                    [answerKey("additionalInformationOffice.addressType")]:
                        "different",
                    [answerKey("otherRelevantInformation")]:
                        otherRelevantInformation,
                },
                repeatableInstances: answers?.repeatableInstances ?? {},
            };

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId,
                answers: partialAnswers,
            });

            // Assert
            expectSuccessResult(saveResult);
            const stored =
                await procedurePublicationTestingRepository.findFormAnswers(
                    (
                        await procedurePublicationTestingRepository.findLinkById(
                            procedurePublicationId,
                        )
                    )?.publicationFormId ?? "",
                );
            expect(stored?.values[answerKey("otherRelevantInformation")]).toBe(
                otherRelevantInformation,
            );
            expect(
                stored?.values[
                    answerKey("additionalInformationOffice.addressType")
                ],
            ).toBe("different");
        });

        // The editor renders these read-only, but the client posts the whole
        // answer set back, so the server has to be the one enforcing it.
        it("restores an app-owned answer the posted answer set tried to change", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { procedurePublicationId } = createResult.value;
            const view = await getProcedurePublicationView(
                procedureId,
                procedurePublicationId,
            );
            expectSuccessResult(view);
            const answers = view.value.publication?.model.answers;
            const reviewBodyNameKey = answerKey(
                "reviewInformation.reviewBody.name",
            );

            // Act
            const saveResult = await saveProcedurePublicationDraftAction({
                procedurePublicationId,
                answers: {
                    formKey: answers?.formKey ?? "",
                    providerVersion: answers?.providerVersion ?? "",
                    values: {
                        ...answers?.values,
                        [reviewBodyNameKey]: "Tampered review body",
                    },
                    repeatableInstances: answers?.repeatableInstances ?? {},
                },
            });

            // Assert
            expectSuccessResult(saveResult);
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            const stored =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link?.publicationFormId ?? "",
                );
            expect(stored?.values[reviewBodyNameKey]).toBe(
                "Комисия за защита на конкуренцията",
            );
        });

        it("resolves the joint grantor block from every concedent of a joint procedure", async () => {
            // Arrange
            const secondaryConcedentName = uniqueName("BGP001 Joint Minister");
            const secondary = await createConcedent({
                organizationName: uniqueName("BGP001 Joint Ministry"),
                concedentName: secondaryConcedentName,
                concedentType: ConcedentType.State,
            });
            const { procedureId, concedentName } =
                await createBelowThresholdProcedure({
                    jointConcedentOrganizationIds: [secondary.organizationId],
                });
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            expect(model?.answers.values[answerKey("grantor.type")]).toBe(
                "jointConcessionAuthority",
            );
            expect(
                model?.answers.repeatableInstances[
                    "grantor.jointAuthorities#0"
                ],
            ).toBe(2);
            expect(
                model?.answers.values[
                    answerKey("grantor.jointAuthorities.authority", "0.0")
                ],
            ).toBe(concedentName);
            expect(
                model?.answers.values[
                    answerKey("grantor.jointAuthorities.authorityType", "0.0")
                ],
            ).toBe("Кмет на община");
            expect(
                model?.answers.values[
                    answerKey("grantor.jointAuthorities.authority", "0.1")
                ],
            ).toBe(secondaryConcedentName);
            expect(
                model?.answers.values[
                    answerKey("grantor.jointAuthorities.authorityType", "0.1")
                ],
            ).toBe("Министър");
        });

        it("materializes no joint authority rows for a procedure that is not joint", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const view = await getProcedurePublicationView(
                procedureId,
                createResult.value.procedurePublicationId,
            );

            // Assert
            expectSuccessResult(view);
            const model = view.value.publication?.model;
            expect(model?.answers.values[answerKey("grantor.type")]).toBe(
                "mayor",
            );
            expect(
                model?.answers.repeatableInstances[
                    "grantor.jointAuthorities#0"
                ],
            ).toBe(0);
        });

        it("withholds the corrigendum affordance from a procedure that is not an amendment", async () => {
            // Arrange
            const { procedureId } = await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);

            // Act
            const list = await getProcedurePublicationList(procedureId);

            // Assert
            expectSuccessResult(list);
            expect(list.value.canCreateCorrigendum).toBe(false);
        });
    });
});

describe("ConcedentUpdatedSyncPublicationForms for a bg:bgp001 draft", () => {
    describe("success", () => {
        it("refreshes the grantor block and the office name from the edited concedent profile", async () => {
            // Arrange
            const updatedPostCode = "2000";
            const updatedEmail = "bgp001-sync@example.test";
            const updatedFaxNumber = "+35929876543";
            const updatedServiceName = uniqueName("Updated service");
            const { procedureId, concedentId, organizationId } =
                await createBelowThresholdProcedure();
            const createResult = await createProcedurePublicationAction({
                procedureId,
            });
            expectSuccessResult(createResult);
            const { procedurePublicationId } = createResult.value;
            await fillConcedentContactDetails(concedentId, {
                postCode: updatedPostCode,
                email: updatedEmail,
                faxNumber: updatedFaxNumber,
                serviceName: updatedServiceName,
            });

            // Act
            await ConcedentUpdatedSyncPublicationForms.handle(
                ConcedentUpdatedEvent.create({ concedentId, organizationId }),
            );

            // Assert
            const link =
                await procedurePublicationTestingRepository.findLinkById(
                    procedurePublicationId,
                );
            const stored =
                await procedurePublicationTestingRepository.findFormAnswers(
                    link?.publicationFormId ?? "",
                );
            expect(
                stored?.values[answerKey("grantor.address.postalCode")],
            ).toBe(updatedPostCode);
            expect(stored?.values[answerKey("grantor.email")]).toBe(
                updatedEmail,
            );
            expect(stored?.values[answerKey("grantor.fax")]).toBe(
                updatedFaxNumber,
            );
            expect(
                stored?.values[answerKey("additionalInformationOffice.name")],
            ).toBe(updatedServiceName);
        });
    });
});
