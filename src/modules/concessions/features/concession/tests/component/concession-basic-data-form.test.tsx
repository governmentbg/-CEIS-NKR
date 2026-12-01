import { within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { formatAmount } from "@/building-blocks/application/format";
import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
import { defaultCulture } from "@/building-blocks/domain/culture-type";
import { expectNoAccessibilityViolations } from "@/tests/component/axe";
import { renderWithLocalization } from "@/tests/component/render-with-localization";

import { ConcessionBasicDataForm } from "../../components/concession-basic-data/concession-basic-data-form";
import { AwardedParticipantRank } from "../../domain/awarded-participant-rank";
import { ConcessionStatus } from "../../domain/concession-status";
import { ConcessionSubjectType } from "../../domain/concession-subject-type";
import type {
    ConcessionBasicData,
    ConcessionBasicDataServiceView,
} from "../../infrastructure/models/concession-read-models";

// The location picker loads the MapTiler SDK, which needs a real browser; these
// tests never touch the map, so the dynamic import renders nothing.
vi.mock("next/dynamic", () => ({
    default: () => () => null,
}));

vi.mock("next/navigation", () => ({
    notFound: vi.fn(),
    useRouter: () => ({ push: vi.fn() }),
}));

const concessionId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const saveEnrichmentLabel = "Запази основните данни";
const servicesLabel = "Концесия за услуги";
const legacyServicesZk2006Label = "Услуга по ЗК 2006 (отм.)";
const contractValueInputSelector = 'input[name="contractValueEur"]';
const servicePriceInputSelector = 'input[name="services.0.priceEur"]';
const constructionLabel = "Концесия за строителство";
const mainCpvCodeLabel = "Основен CPV код";
const socialAnnex3Label =
    "Социални и други специфични услуги по приложение № 3 от Закона за концесиите";
const businessLabel =
    "Извършване на една или повече стопански дейности с обекта на концесията";
const subjectLockedHint =
    "Предметът на концесията и отбелязаното в „Концесията включва“ са заключени, защото за концесията е създадено обявление за възлагане. За да ги промените, изтрийте черновата на обявлението от стъпката за обявлението.";

const subjectLockedAmendmentHint =
    "Предметът на концесията и отбелязаното в „Концесията включва“ не могат да се променят при изменение, защото определят вида на вече публикуваното обявление за възлагане на концесията.";

function bgnAmountHint(bgn: number): string {
    return `(${formatAmount(bgn, defaultCulture)} лв.)`;
}

function buildService(
    overrides: Partial<ConcessionBasicDataServiceView> = {},
): ConcessionBasicDataServiceView {
    return {
        key: "019ee082-1de6-7000-a92b-01af505a2bb7",
        name: "Плажни услуги",
        cpvCode: "92332000-7",
        priceEur: 5112.92,
        priceBgn: null,
        ...overrides,
    };
}

function buildBasicData(
    overrides: Partial<ConcessionBasicData> = {},
): ConcessionBasicData {
    return {
        id: concessionId,
        concedentOrganizationId: "11111111-1111-7111-8111-111111111111",
        law: ConcessionLaw.Zuchk,
        origin: ConcessionOrigin.SpecialLaw,
        isAmendment: false,
        isMigrated: true,
        isAwaitingEnrichment: true,
        isEnrichedThroughWorkingCopy: false,
        isSubjectChosen: false,
        isSubjectLocked: false,
        isAwardedParticipantRankRequired: true,
        isAboveEuropeanThreshold: null,
        status: ConcessionStatus.Open,
        procedureId: null,
        concessionName: "Концесия за морски плаж",
        concedentName: "Кмет на община Варна",
        jointConcedents: [],
        concessionSubjectType: ConcessionSubjectType.SeaBeach,
        constructionSubTypes: [],
        servicesSubTypes: [],
        subjectShortDescription: null,
        objectShortDescription: null,
        concessionTerritory: null,
        placesOfPerformance: [],
        geoLat: null,
        geoLng: null,
        awardDecisionNumber: null,
        awardDecisionDate: null,
        awardedParticipantRank: AwardedParticipantRank.FirstRanked,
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
        concessionaireName: null,
        concessionaireRegistrationData: null,
        concessionaireNationality: null,
        concessionaireIsGroup: null,
        concessionaireGroupMembers: null,
        concessionaireGroupRepresentative: null,
        contractValueEur: null,
        contractValueBgn: null,
        contractSignedOn: null,
        contractStartsOn: null,
        contractDurationMonths: null,
        contractEndsOn: null,
        contractTermLimit: null,
        ...overrides,
    };
}

function migratedProcedureBornZkConcession(): Partial<ConcessionBasicData> {
    return {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Procedure,
        procedureId: "33333333-3333-7333-8333-333333333333",
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: ["business"],
    };
}

function annex4Draft(): Partial<ConcessionBasicData> {
    return {
        law: ConcessionLaw.Zk,
        origin: ConcessionOrigin.Annex4Exception,
        isMigrated: false,
        isAwaitingEnrichment: false,
        isSubjectChosen: true,
        isAwardedParticipantRankRequired: false,
        status: ConcessionStatus.Draft,
        concessionSubjectType: ConcessionSubjectType.Services,
        servicesSubTypes: ["business", "social_annex3"],
    };
}

describe("ConcessionBasicDataForm", () => {
    describe("success", () => {
        it("lets the enrichment of a procedure-born ЗК concession correct its subject, legacy values included", () => {
            // Arrange
            const concession = buildBasicData(
                migratedProcedureBornZkConcession(),
            );

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(getByRole("radio", { name: servicesLabel })).toBeChecked();
            expect(getByRole("radio", { name: servicesLabel })).toBeEnabled();
            expect(
                getByRole("radio", { name: legacyServicesZk2006Label }),
            ).toBeEnabled();
            expect(
                getByRole("button", { name: saveEnrichmentLabel }),
            ).toBeEnabled();
        });

        it("saves an enrichment, with the chosen subject, only once the Save button is confirmed", async () => {
            // Arrange
            const user = userEvent.setup();
            const action = vi.fn();
            const enrichAction = vi.fn().mockResolvedValue({ isSuccess: true });
            const concession = buildBasicData(
                migratedProcedureBornZkConcession(),
            );
            const { getByRole } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={action}
                    concession={concession}
                    enrichAction={enrichAction}
                />,
            );

            // Act
            await user.click(
                getByRole("radio", { name: legacyServicesZk2006Label }),
            );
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
                    concessionId,
                    subject: {
                        concessionSubjectType:
                            ConcessionSubjectType.LegacyServicesZk2006,
                        constructionSubTypes: [],
                        servicesSubTypes: [],
                    },
                }),
            );
            expect(action).not.toHaveBeenCalled();
        });

        it("shows no Save button on a concession that is not awaiting enrichment", () => {
            // Arrange
            const concession = buildBasicData({ isAwaitingEnrichment: false });

            // Act
            const { queryByRole } = renderWithLocalization(
                <ConcessionBasicDataForm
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

        it("hints the BGN original under an amount and a service price of a concession carrying them", () => {
            // Arrange
            const contractValueBgn = 250000;
            const priceBgn = 10000;
            const concession = buildBasicData({
                isAwaitingEnrichment: false,
                status: ConcessionStatus.Terminated,
                contractValueEur: 127822.97,
                contractValueBgn,
                services: [buildService({ priceBgn })],
            });

            // Act
            const { container } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(
                container.querySelector(contractValueInputSelector),
            ).toHaveAccessibleDescription(bgnAmountHint(contractValueBgn));
            expect(
                container.querySelector(servicePriceInputSelector),
            ).toHaveAccessibleDescription(bgnAmountHint(priceBgn));
        });

        it("shows no BGN hint under the amounts and service prices of a concession without BGN originals", () => {
            // Arrange
            const concession = buildBasicData({
                contractValueEur: 127822.97,
                services: [buildService()],
            });

            // Act
            const { container } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(
                container.querySelector(contractValueInputSelector),
            ).not.toHaveAccessibleDescription();
            expect(
                container.querySelector(servicePriceInputSelector),
            ).not.toHaveAccessibleDescription();
        });

        it("locks the subject and its sub-types and explains the award notice behind the lock on a Приложение № 4 draft", async () => {
            // Arrange
            const concession = buildBasicData({
                ...annex4Draft(),
                isSubjectLocked: true,
            });

            // Act
            const { container, getByRole, getByText } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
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
            expect(getByText(subjectLockedHint)).toBeInTheDocument();
            await expectNoAccessibilityViolations(container);
        });

        it("keeps the subject and its sub-types editable without the lock hint on an unlocked Приложение № 4 draft", async () => {
            // Arrange
            const concession = buildBasicData({
                ...annex4Draft(),
                isSubjectLocked: false,
            });

            // Act
            const { container, getByRole, queryByText } =
                renderWithLocalization(
                    <ConcessionBasicDataForm
                        action={vi.fn()}
                        concession={concession}
                        enrichAction={vi.fn()}
                    />,
                );

            // Assert
            expect(
                getByRole("radio", { name: servicesLabel }),
            ).not.toHaveAttribute("aria-disabled");
            expect(
                getByRole("radio", { name: constructionLabel }),
            ).not.toHaveAttribute("aria-disabled");
            expect(
                getByRole("checkbox", { name: socialAnnex3Label }),
            ).not.toHaveAttribute("aria-disabled");
            expect(
                getByRole("checkbox", { name: businessLabel }),
            ).not.toHaveAttribute("aria-disabled");
            expect(queryByText(subjectLockedHint)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });

        it("marks the main CPV code as required on a ЗК concession that was not migrated", () => {
            // Arrange
            const concession = buildBasicData(annex4Draft());

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            // jsdom drops the separating space that browsers keep in the name.
            expect(
                getByRole("button", {
                    name: new RegExp(`^${mainCpvCodeLabel} ?задължително$`),
                }),
            ).toBeInTheDocument();
        });

        it("leaves the main CPV code unmarked on a migrated ЗК concession", () => {
            // Arrange
            const concession = buildBasicData(
                migratedProcedureBornZkConcession(),
            );

            // Act
            const { getByRole } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(
                getByRole("button", { name: mainCpvCodeLabel }),
            ).toBeInTheDocument();
        });

        it("locks the sub-types of a locked Приложение № 4 amendment and explains the published award notice behind the lock", async () => {
            // Arrange
            const concession = buildBasicData({
                ...annex4Draft(),
                isAmendment: true,
                isSubjectLocked: true,
            });

            // Act
            const { container, getByRole, getByText, queryByText } =
                renderWithLocalization(
                    <ConcessionBasicDataForm
                        action={vi.fn()}
                        concession={concession}
                        enrichAction={vi.fn()}
                    />,
                );

            // Assert
            expect(getByText(subjectLockedAmendmentHint)).toBeInTheDocument();
            expect(queryByText(subjectLockedHint)).toBeNull();
            expect(
                getByRole("checkbox", { name: socialAnnex3Label }),
            ).toHaveAttribute("aria-disabled", "true");
            expect(
                getByRole("checkbox", { name: businessLabel }),
            ).toHaveAttribute("aria-disabled", "true");
            await expectNoAccessibilityViolations(container);
        });

        it("shows no subject lock hint on a locked Приложение № 4 concession that has left draft", async () => {
            // Arrange
            const concession = buildBasicData({
                ...annex4Draft(),
                status: ConcessionStatus.Open,
                isSubjectLocked: true,
            });

            // Act
            const { container, queryByText } = renderWithLocalization(
                <ConcessionBasicDataForm
                    action={vi.fn()}
                    concession={concession}
                    enrichAction={vi.fn()}
                />,
            );

            // Assert
            expect(queryByText(subjectLockedHint)).toBeNull();
            expect(queryByText(subjectLockedAmendmentHint)).toBeNull();
            await expectNoAccessibilityViolations(container);
        });
    });
});
