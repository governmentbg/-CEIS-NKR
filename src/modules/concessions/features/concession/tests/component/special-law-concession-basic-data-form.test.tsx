import { waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { formatDecimal } from "@/building-blocks/application/format";
import { str } from "@/building-blocks/application/localization-client";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import {
    failure,
    failureKind,
    type Result,
} from "@/building-blocks/domain/result";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { SpecialLawConcessionBasicDataForm } from "../../components/concession-basic-data/special-law-concession-basic-data-form";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type { ConcessionBasicData } from "../../infrastructure/models/concession-read-models";

vi.mock("next/dynamic", async () => {
    const { createElement } = await import("react");

    return {
        default: () =>
            function LocationMapPickerStub({
                readOnly,
                searchPlaceholder,
            }: {
                readonly readOnly: boolean;
                readonly searchPlaceholder: string;
            }) {
                return createElement("section", {
                    "aria-disabled": readOnly,
                    "aria-label": searchPlaceholder,
                });
            },
    };
});

vi.mock("next/navigation", () => ({
    notFound: vi.fn(),
    useRouter: () => ({ push: vi.fn() }),
}));

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concessionName = "Концесия за морски плаж Централен";
const concedentName = "Кмет на община Варна";
const geoLat = 42.5;
const geoLng = 27.47;
const staleConcessionaireName = "Остарял концесионер ЕООД";

const concessionNameLabel = "Наименование на концесията";
const lawLabel = "Закон, по който се предоставя концесията";
const zuchkLawLabel = "Закон за устройството на Черноморското крайбрежие";
const subjectTypeLabel = "Предмет на концесията";
const seaBeachLabel =
    "Услуги по управление, експлоатация и поддържане на морски плаж";
const geoLatLabel = /^Географска ширина/;
const geoLngLabel = /^Географска дължина/;
const mapLabel = "Търсене на местоположение...";
const saveEnrichmentLabel = "Запази основните данни";
const hiddenFieldLabels = [
    "Кратко описание на предмета на концесията",
    "Местонахождение",
    "Кратко описание на обекта",
    "Концесионна територия",
    "IV. Концесионер",
    "Име/наименование",
    "V. Концесионен договор",
    "Стойност на концесията (EUR без ДДС)",
    "Основен CPV код",
];
const lockHints = {
    [ConcessionStatus.PendingPublication]:
        "Основните данни са заключени, докато обявлението за концесията е в процес на публикуване.",
    [ConcessionStatus.Open]:
        "Концесията е открита и основните ѝ данни вече не подлежат на редакция.",
    [ConcessionStatus.Terminated]:
        "Концесията е приключена и основните ѝ данни вече не подлежат на редакция.",
};

function buildBasicData(
    overrides: Partial<ConcessionBasicData> = {},
): ConcessionBasicData {
    return {
        id: concessionId,
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        isAmendment: false,
        isMigrated: false,
        isAwaitingEnrichment: false,
        isEnrichedThroughWorkingCopy: false,
        isSubjectChosen: false,
        isSubjectLocked: false,
        isAwardedParticipantRankRequired: false,
        isAboveEuropeanThreshold: null,
        status: ConcessionStatus.Draft,
        procedureId: null,
        concessionName,
        concedentName,
        jointConcedents: [],
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: "Остаряло кратко описание",
        objectShortDescription: "Остаряло описание на обекта",
        concessionTerritory: "Остаряла концесионна територия",
        placesOfPerformance: [],
        geoLat,
        geoLng,
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: null,
        awardedParticipantRankOtherExplanation: null,
        mainCpvCode: null,
        additionalCpvCodes: [],
        estimatedValueEur: null,
        estimatedValueBgn: null,
        worksVolume: null,
        services: [],
        economicActivities: [],
        investmentProgramAmountEur: null,
        investmentProgramAmountBgn: null,
        minimumConcessionRemunerationEur: null,
        minimumConcessionRemunerationBgn: null,
        concessionPaymentsEur: null,
        concessionPaymentsBgn: null,
        euFundedProject: null,
        euProjectInformation: null,
        concessionaireName: staleConcessionaireName,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: 1_250_000,
        contractValueBgn: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        contractEndsOn: null,
        contractTermLimit: null,
        ...overrides,
    };
}

describe("SpecialLawConcessionBasicDataForm", () => {
    describe("success", () => {
        it("shows only the name, the law, the subject and the point on the map of a draft", async () => {
            // Arrange
            const concession = buildBasicData();

            // Act
            const { container, getByLabelText, getByRole, getByText } =
                renderWithLocalization(
                    <SpecialLawConcessionBasicDataForm
                        action={vi.fn()}
                        enrichAction={vi.fn()}
                        concession={concession}
                    />,
                );

            // Assert
            expect(getByLabelText(concessionNameLabel)).toHaveValue(
                concessionName,
            );
            expect(getByText(lawLabel)).toBeInTheDocument();
            expect(getByText(zuchkLawLabel)).toBeInTheDocument();
            expect(getByText(subjectTypeLabel)).toBeInTheDocument();
            expect(getByText(seaBeachLabel)).toBeInTheDocument();
            expect(getByLabelText(geoLatLabel)).toHaveValue(
                formatDecimal(geoLat, defaultCulture),
            );
            expect(getByLabelText(geoLngLabel)).toHaveValue(
                formatDecimal(geoLng, defaultCulture),
            );
            expect(getByRole("region", { name: mapLabel })).toHaveAttribute(
                "aria-disabled",
                "false",
            );
            await expectNoAccessibilityViolations(container);
        });

        it("hides every field the law's own publication form holds, stale values included", () => {
            // Arrange
            const concession = buildBasicData();

            // Act
            const { queryByLabelText, queryByText } = renderWithLocalization(
                <SpecialLawConcessionBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    concession={concession}
                />,
            );

            // Assert
            for (const label of hiddenFieldLabels) {
                expect(queryByText(label)).toBeNull();
                expect(queryByLabelText(label)).toBeNull();
            }
            expect(queryByText(staleConcessionaireName)).toBeNull();
        });

        it("keeps the fields editable without a lock hint on a draft", () => {
            // Arrange
            const concession = buildBasicData();

            // Act
            const { getByLabelText, queryByText } = renderWithLocalization(
                <SpecialLawConcessionBasicDataForm
                    action={vi.fn()}
                    enrichAction={vi.fn()}
                    concession={concession}
                />,
            );

            // Assert
            expect(getByLabelText(concessionNameLabel)).toBeEnabled();
            expect(getByLabelText(geoLatLabel)).toBeEnabled();
            expect(getByLabelText(geoLngLabel)).toBeEnabled();
            for (const hint of Object.values(lockHints)) {
                expect(queryByText(hint)).toBeNull();
            }
        });

        it.each([
            ConcessionStatus.PendingPublication,
            ConcessionStatus.Open,
            ConcessionStatus.Terminated,
        ] as const)(
            "disables the fields and the map and explains the lock on a concession in %s",
            async (status) => {
                // Arrange
                const concession = buildBasicData({ status });

                // Act
                const { container, getByLabelText, getByRole, getByText } =
                    renderWithLocalization(
                        <SpecialLawConcessionBasicDataForm
                            action={vi.fn()}
                            enrichAction={vi.fn()}
                            concession={concession}
                        />,
                    );

                // Assert
                expect(getByText(lockHints[status])).toBeInTheDocument();
                expect(getByLabelText(concessionNameLabel)).toBeDisabled();
                expect(getByLabelText(geoLatLabel)).toBeDisabled();
                expect(getByLabelText(geoLngLabel)).toBeDisabled();
                expect(getByRole("region", { name: mapLabel })).toHaveAttribute(
                    "aria-disabled",
                    "true",
                );
                await expectNoAccessibilityViolations(container);
            },
        );

        it("autosaves the name together with the point on the map", async () => {
            // Arrange
            const user = userEvent.setup();
            const action = vi.fn().mockResolvedValue({ isSuccess: true });
            const concession = buildBasicData();
            const addedText = " Север";
            const { getByLabelText } = renderWithLocalization(
                <SpecialLawConcessionBasicDataForm
                    action={action}
                    enrichAction={vi.fn()}
                    concession={concession}
                />,
            );

            // Act
            await user.type(getByLabelText(concessionNameLabel), addedText);

            // Assert
            await waitFor(() => {
                expect(action).toHaveBeenCalledWith({
                    concessionId,
                    concessionName: `${concessionName}${addedText}`,
                    concedentName,
                    geoLat,
                    geoLng,
                });
            });
        });

        it("keeps a migrated concession awaiting enrichment editable and saves it only once the Save button is confirmed", async () => {
            // Arrange
            const user = userEvent.setup();
            const action = vi.fn();
            const enrichAction = vi.fn().mockResolvedValue({ isSuccess: true });
            const concession = buildBasicData({
                status: ConcessionStatus.Open,
                isMigrated: true,
                isAwaitingEnrichment: true,
            });
            const addedText = " Север";
            const { getByLabelText, getByRole, queryByText } =
                renderWithLocalization(
                    <SpecialLawConcessionBasicDataForm
                        action={action}
                        concession={concession}
                        enrichAction={enrichAction}
                    />,
                );

            // Act
            await user.type(getByLabelText(concessionNameLabel), addedText);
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
            expect(queryByText(lockHints[ConcessionStatus.Open])).toBeNull();
            expect(enrichActionCallsBeforeConfirm).toBe(0);
            expect(enrichAction).toHaveBeenCalledTimes(1);
            expect(enrichAction).toHaveBeenCalledWith({
                concessionId,
                concessionName: `${concessionName}${addedText}`,
                concedentName,
                geoLat,
                geoLng,
            });
            expect(action).not.toHaveBeenCalled();
        });

        it("shows a migrated ЗПБ concession awaiting enrichment through its working copy read-only, without the Save button or a lock hint", () => {
            // Arrange
            const concession = buildBasicData({
                law: ConcessionLaw.Zpb,
                concessionSubjectType:
                    ConcessionSubjectType.UndergroundResources,
                status: ConcessionStatus.Open,
                isMigrated: true,
                isAwaitingEnrichment: true,
                isEnrichedThroughWorkingCopy: true,
            });

            // Act
            const { getByLabelText, getByRole, queryByRole, queryByText } =
                renderWithLocalization(
                    <SpecialLawConcessionBasicDataForm
                        action={vi.fn()}
                        concession={concession}
                        enrichAction={vi.fn()}
                    />,
                );

            // Assert
            expect(getByLabelText(concessionNameLabel)).toBeDisabled();
            expect(getByLabelText(geoLatLabel)).toBeDisabled();
            expect(getByLabelText(geoLngLabel)).toBeDisabled();
            expect(getByRole("region", { name: mapLabel })).toHaveAttribute(
                "aria-disabled",
                "true",
            );
            expect(
                queryByRole("button", { name: saveEnrichmentLabel }),
            ).toBeNull();
            expect(queryByText(lockHints[ConcessionStatus.Open])).toBeNull();
        });

        it("disables the fields and the map while the enrichment save is pending and re-enables them when it fails", async () => {
            // Arrange
            const user = userEvent.setup();
            let resolveEnrichment: (result: Result) => void = () => {};
            const enrichAction = vi.fn(
                () =>
                    new Promise<Result>((resolve) => {
                        resolveEnrichment = resolve;
                    }),
            );
            const concession = buildBasicData({
                status: ConcessionStatus.Open,
                isMigrated: true,
                isAwaitingEnrichment: true,
            });
            const { getByLabelText, getByRole } = renderWithLocalization(
                <SpecialLawConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={enrichAction}
                />,
            );

            // Act
            await user.click(
                getByRole("button", { name: saveEnrichmentLabel }),
            );
            await user.click(
                within(getByRole("dialog")).getByRole("button", {
                    name: saveEnrichmentLabel,
                }),
            );

            // Assert
            await waitFor(() => {
                expect(getByLabelText(concessionNameLabel)).toBeDisabled();
            });
            expect(getByLabelText(geoLatLabel)).toBeDisabled();
            expect(getByLabelText(geoLngLabel)).toBeDisabled();
            expect(getByRole("region", { name: mapLabel })).toHaveAttribute(
                "aria-disabled",
                "true",
            );

            // Act
            resolveEnrichment(
                failure({
                    kind: failureKind.state,
                    messageKeyword:
                        str.common.migratedRecord.errors.notAwaitingEnrichment,
                }),
            );

            // Assert
            await waitFor(() => {
                expect(getByLabelText(concessionNameLabel)).toBeEnabled();
            });
            expect(getByRole("region", { name: mapLabel })).toHaveAttribute(
                "aria-disabled",
                "false",
            );
        });

        it("shows no Save button on a concession that is not awaiting enrichment", () => {
            // Arrange
            const concession = buildBasicData();

            // Act
            const { queryByRole } = renderWithLocalization(
                <SpecialLawConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(
                queryByRole("button", { name: saveEnrichmentLabel }),
            ).toBeNull();
        });
    });
});
