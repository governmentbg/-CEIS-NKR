import { within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { formatAmount } from "@/building-blocks/application/format";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { ProcedureBasicDataForm } from "../../components/procedure-basic-data/procedure-basic-data-form";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import { ProcedureStatus } from "../../domain/procedure-status";
import { ServicesSubType } from "../../domain/services-sub-type";
import type { ProcedureBasicData } from "../../infrastructure/models/procedure-read-models";

// The location picker loads the MapTiler SDK, which needs a real browser; these
// tests never touch the map, so the dynamic import renders nothing.
vi.mock("next/dynamic", () => ({
    default: () => () => null,
}));

vi.mock("next/navigation", () => ({
    notFound: vi.fn(),
    useRouter: () => ({ push: vi.fn() }),
}));

const legacyUseZk2018Label = "Концесия за ползване по ЗК 2018";
const legacyServicesZk2006Label = "Услуга по ЗК 2006 (отм.)";
const constructionLabel = "Концесия за строителство";
const servicesLabel = "Концесия за услуги";
const socialAnnex3Label =
    "Социални и други специфични услуги по приложение № 3 от Закона за концесиите";
const businessLabel =
    "Извършване на една или повече стопански дейности с обекта на концесията";
const subjectLockedHint =
    "Видът на предмета и подопциите са заключени, защото за процедурата е създадено обявление. За да ги промените, изтрийте черновата на обявлението от стъпката за обявлението.";
const subjectLockedAmendmentHint =
    "Видът на предмета и подопциите не могат да се променят при поправка, защото определят вида на вече публикуваното обявление за откриване на процедурата.";
const notApplicableLabel = "Не е приложимо";
const optionalFieldHint = "Оставете полето празно, ако не е приложимо.";
const saveEnrichmentLabel = "Запази основните данни";
const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";

function buildBasicData(
    overrides: Partial<ProcedureBasicData> = {},
): ProcedureBasicData {
    return {
        id: procedureId,
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        status: ProcedureStatus.Draft,
        concessionName: "Migrated concession",
        isMigrated: false,
        isAwaitingEnrichment: false,
        isAmendment: false,
        isSubjectLocked: false,
        batchId: null,
        publicationNumber: null,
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
        estimatedValueBgn: null,
        maxDurationMonths: null,
        durationCanChangeByOffer: null,
        procedureType: null,
        submissionDeadline: null,
        awardCriteria: null,
        euFunded: null,
        euProjectInfo: null,
        concedentName: "Кмет на община Варна",
        jointConcedents: [],
        ...overrides,
    };
}

describe("ProcedureBasicDataForm", () => {
    describe("success", () => {
        it("shows a procedure migrated as closed its own legacy subject type alone", async () => {
            // Arrange
            const procedure = buildBasicData({
                isMigrated: true,
                status: ProcedureStatus.Completed,
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });

            // Act
            const { container, getByRole, queryByRole } =
                renderWithLocalization(
                    <ProcedureBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        procedure={procedure}
                    />,
                );

            // Assert
            expect(
                getByRole("radio", { name: legacyUseZk2018Label }),
            ).toBeInTheDocument();
            expect(
                queryByRole("radio", { name: legacyServicesZk2006Label }),
            ).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("holds a migrated procedure to the current rules, with no legacy subject, «Не е приложимо» or optional-field hint", () => {
            // Arrange
            const procedure = buildBasicData({ isMigrated: true });

            // Act
            const { getByRole, queryByRole, queryByText } =
                renderWithLocalization(
                    <ProcedureBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        procedure={procedure}
                    />,
                );

            // Assert
            expect(
                getByRole("radio", { name: constructionLabel }),
            ).toBeInTheDocument();
            expect(
                queryByRole("radio", { name: legacyUseZk2018Label }),
            ).toBeNull();
            expect(queryByText(notApplicableLabel)).toBeNull();
            expect(queryByText(optionalFieldHint)).toBeNull();
        });

        it("starts the enrichment of a procedure migrated with a legacy subject with no subject chosen", async () => {
            // Arrange
            const procedure = buildBasicData({
                isMigrated: true,
                isAwaitingEnrichment: true,
                status: ProcedureStatus.Open,
                concessionSubjectType: ConcessionSubjectType.LegacyUseZk2018,
            });

            // Act
            const { container, getByRole, queryByRole } =
                renderWithLocalization(
                    <ProcedureBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        procedure={procedure}
                    />,
                );

            // Assert
            expect(
                queryByRole("radio", { name: legacyUseZk2018Label }),
            ).toBeNull();
            expect(
                getByRole("radio", { name: constructionLabel }),
            ).not.toBeChecked();
            expect(
                getByRole("button", { name: saveEnrichmentLabel }),
            ).toBeEnabled();
            await expectNoAccessibilityViolations(container);
        });

        it.each([ProcedureStatus.Open, ProcedureStatus.Suspended])(
            "lets the past submission deadline be corrected while enriching a %s procedure",
            (status) => {
                // Arrange
                const procedure = buildBasicData({
                    isMigrated: true,
                    isAwaitingEnrichment: true,
                    status,
                    submissionDeadline: new Date("2025-03-14T09:00:00.000Z"),
                });

                // Act
                const { container } = renderWithLocalization(
                    <ProcedureBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        procedure={procedure}
                    />,
                );

                // Assert
                expect(
                    container.querySelector('input[name="submissionDeadline"]'),
                ).toBeEnabled();
                expect(
                    container.querySelector('[name="concessionName"]'),
                ).toBeEnabled();
            },
        );

        it("saves an enrichment only once the Save button is confirmed", async () => {
            // Arrange
            const user = userEvent.setup();
            const action = vi.fn();
            const enrichAction = vi.fn().mockResolvedValue({ isSuccess: true });
            const procedure = buildBasicData({
                isMigrated: true,
                isAwaitingEnrichment: true,
                status: ProcedureStatus.Open,
            });
            const { getByRole } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={action}
                    enrichAction={enrichAction}
                    procedure={procedure}
                />,
            );

            // Act
            await user.click(getByRole("radio", { name: constructionLabel }));
            await user.click(
                getByRole("button", { name: saveEnrichmentLabel }),
            );
            const enrichActionCallsBeforeConfirm =
                enrichAction.mock.calls.length;
            await user.click(
                within(getByRole("dialog")).getByRole("button", {
                    name: saveEnrichmentLabel,
                }),
            );

            // Assert
            expect(enrichActionCallsBeforeConfirm).toBe(0);
            expect(enrichAction).toHaveBeenCalledTimes(1);
            expect(enrichAction).toHaveBeenCalledWith(
                expect.objectContaining({
                    procedureId,
                    concessionSubjectType: ConcessionSubjectType.Construction,
                    awardCriteria: null,
                }),
            );
            expect(action).not.toHaveBeenCalled();
        });

        it("shows no Save button on a procedure that is not awaiting enrichment", () => {
            // Arrange
            const procedure = buildBasicData({
                isMigrated: true,
                status: ProcedureStatus.Open,
            });

            // Act
            const { queryByRole } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(
                queryByRole("button", { name: saveEnrichmentLabel }),
            ).toBeNull();
        });

        it("hints the BGN original under the estimated value of a procedure carrying one", () => {
            // Arrange
            const estimatedValueBgn = 250000;
            const procedure = buildBasicData({
                isMigrated: true,
                status: ProcedureStatus.Completed,
                estimatedValueEur: 127822.97,
                estimatedValueBgn,
            });

            // Act
            const { container } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(
                container.querySelector('input[name="estimatedValueEur"]'),
            ).toHaveAccessibleDescription(
                `(${formatAmount(estimatedValueBgn, defaultCulture)} лв.)`,
            );
        });

        it("shows no BGN hint under the estimated value of a procedure without a BGN original", () => {
            // Arrange
            const procedure = buildBasicData({ estimatedValueEur: 127822.97 });

            // Act
            const { container } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(
                container.querySelector('input[name="estimatedValueEur"]'),
            ).not.toHaveAccessibleDescription();
        });

        it("locks the subject type and the sub-types behind a hint while an opening notice exists", async () => {
            // Arrange
            const procedure = buildBasicData({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
                isSubjectLocked: true,
            });

            // Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(getByText(subjectLockedHint)).toBeInTheDocument();
            expect(getByRole("radio", { name: servicesLabel })).toHaveAttribute(
                "aria-disabled",
                "true",
            );
            expect(
                getByRole("radio", { name: constructionLabel }),
            ).toHaveAttribute("aria-disabled", "true");
            expect(
                getByRole("checkbox", { name: socialAnnex3Label }),
            ).toHaveAttribute("aria-disabled", "true");
            expect(
                getByRole("checkbox", { name: businessLabel }),
            ).toHaveAttribute("aria-disabled", "true");
            expect(
                container.querySelector('[name="concessionName"]'),
            ).toBeEnabled();
            await expectNoAccessibilityViolations(container);
        });

        it("keeps the subject editable with no hint while no opening notice locks it", () => {
            // Arrange
            const procedure = buildBasicData({
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
            });

            // Act
            const { getByRole, queryByText } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(queryByText(subjectLockedHint)).toBeNull();
            expect(
                getByRole("radio", { name: servicesLabel }),
            ).not.toHaveAttribute("aria-disabled");
            expect(
                getByRole("checkbox", { name: socialAnnex3Label }),
            ).not.toHaveAttribute("aria-disabled");
        });

        it("explains the locked subject of an amendment draft with the amendment hint instead of the draft hint", async () => {
            // Arrange
            const procedure = buildBasicData({
                isAmendment: true,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
                isSubjectLocked: true,
            });

            // Act
            const { container, getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <ProcedureBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        procedure={procedure}
                    />,
                );

            // Assert
            expect(getByText(subjectLockedAmendmentHint)).toBeInTheDocument();
            expect(queryByText(subjectLockedHint)).toBeNull();
            expect(getByRole("radio", { name: servicesLabel })).toHaveAttribute(
                "aria-disabled",
                "true",
            );
            await expectNoAccessibilityViolations(container);
        });

        it("shows no subject-lock hint on a locked procedure that is no longer a draft", () => {
            // Arrange
            const procedure = buildBasicData({
                status: ProcedureStatus.Open,
                isAboveEuropeanThreshold: true,
                concessionSubjectType: ConcessionSubjectType.Services,
                servicesSubTypes: [ServicesSubType.SocialAnnex3],
                isSubjectLocked: true,
            });

            // Act
            const { queryByText } = renderWithLocalization(
                <ProcedureBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    procedure={procedure}
                />,
            );

            // Assert
            expect(queryByText(subjectLockedHint)).toBeNull();
            expect(queryByText(subjectLockedAmendmentHint)).toBeNull();
        });
    });
});
