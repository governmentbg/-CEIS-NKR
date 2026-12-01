import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import {
    BgPublicationFormKey,
    type PublicationFormAnswerKey,
    type PublicationFormAnswerValue,
    publicationFormService,
} from "@/building-blocks/publication-forms-shared";
import {
    answerKey,
    repeatableInstanceKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { ProcedurePublicationKind } from "../../../procedure-publication/domain/procedure-publication-kind";
import { procedurePublicationReadOnlyRepository } from "../../../procedure-publication/infrastructure/procedure-publication-read-only-repository";
import { findOpeningNoticeServices } from "../../application/get-procedure-concession-seed/find-opening-notice-services";

let findLatestPublishedPublicationMock: MockInstance<
    typeof procedurePublicationReadOnlyRepository.findLatestPublishedPublication
>;
let getCorrectionBaselineAnswersMock: MockInstance<
    typeof publicationFormService.getCorrectionBaselineAnswers
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const publicationFormId = "019ee082-2000-7000-a92b-02af505a2bb6";
const providerVersion = "1";

function buildPublication(
    formKey: string,
    kind: ProcedurePublicationKind = ProcedurePublicationKind.ConcessionNotice,
) {
    return {
        id: "019ee082-3000-7000-a92b-03af505a2bb6",
        kind,
        formKey,
        publicationFormId,
        noticeIdentifier: null,
        publicationNumber: null,
    };
}

function serviceAnswers(
    index: number,
    service: { name: string; cpvCode: string; price: string },
): Record<PublicationFormAnswerKey, PublicationFormAnswerValue> {
    const instancePath = `0.${index}`;

    return {
        [answerKey("mainServicesEstimatedPrices.serviceName", instancePath)]:
            service.name,
        [answerKey("mainServicesEstimatedPrices.cpvCode", instancePath)]:
            service.cpvCode,
        [answerKey(
            "mainServicesEstimatedPrices.estimatedPriceEurExclVat",
            instancePath,
        )]: service.price,
    };
}

function buildAnswers(
    values: Record<PublicationFormAnswerKey, PublicationFormAnswerValue>,
    repeatableInstances: Record<string, number>,
) {
    return {
        formKey: BgPublicationFormKey.ProcedureOpeningNotice,
        providerVersion,
        values,
        repeatableInstances,
    };
}

beforeEach(() => {
    findLatestPublishedPublicationMock = vi
        .spyOn(
            procedurePublicationReadOnlyRepository,
            "findLatestPublishedPublication",
        )
        .mockResolvedValue(
            buildPublication(BgPublicationFormKey.ProcedureOpeningNotice),
        );
    getCorrectionBaselineAnswersMock = vi
        .spyOn(publicationFormService, "getCorrectionBaselineAnswers")
        .mockResolvedValue(null);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("findOpeningNoticeServices", () => {
    describe("success", () => {
        it("reads the service rows of the latest published opening notice, parsing each price and skipping a row without one", async () => {
            // Arrange
            const parking = {
                name: "Паркиране",
                cpvCode: "98351000",
                price: "1 500,25",
            };
            const cleaning = {
                name: "Почистване",
                cpvCode: "90910000",
                price: "not a number",
            };
            getCorrectionBaselineAnswersMock.mockResolvedValue(
                buildAnswers(
                    {
                        ...serviceAnswers(0, parking),
                        ...serviceAnswers(1, cleaning),
                    },
                    {
                        [repeatableInstanceKey(
                            "mainServicesEstimatedPrices",
                            "0",
                        )]: 2,
                    },
                ),
            );

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(getCorrectionBaselineAnswersMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(services).toEqual([
                {
                    name: parking.name,
                    cpvCode: parking.cpvCode,
                    priceEur: 1500.25,
                },
            ]);
        });

        it("reads the one row the editor shows when no row count is stored", async () => {
            // Arrange
            const parking = {
                name: "Паркиране",
                cpvCode: "98351000",
                price: "100",
            };
            getCorrectionBaselineAnswersMock.mockResolvedValue(
                buildAnswers(serviceAnswers(0, parking), {}),
            );

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([
                { name: parking.name, cpvCode: parking.cpvCode, priceEur: 100 },
            ]);
        });

        it("reads the services of a published corrigendum of the opening notice when it is the latest publication", async () => {
            // Arrange
            const correctedParking = {
                name: "Паркиране (коригирано)",
                cpvCode: "98351000",
                price: "200",
            };
            findLatestPublishedPublicationMock.mockResolvedValue(
                buildPublication(
                    BgPublicationFormKey.ProcedureOpeningNotice,
                    ProcedurePublicationKind.Corrigendum,
                ),
            );
            getCorrectionBaselineAnswersMock.mockResolvedValue(
                buildAnswers(serviceAnswers(0, correctedParking), {}),
            );

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(getCorrectionBaselineAnswersMock).toHaveBeenCalledWith(
                publicationFormId,
            );
            expect(services).toEqual([
                {
                    name: correctedParking.name,
                    cpvCode: correctedParking.cpvCode,
                    priceEur: 200,
                },
            ]);
        });

        it("returns no services for a procedure opened on a notice other than the national opening notice", async () => {
            // Arrange
            findLatestPublishedPublicationMock.mockResolvedValue(
                buildPublication(BgPublicationFormKey.RepeatProcedureNotice),
            );

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([]);
            expect(getCorrectionBaselineAnswersMock).not.toHaveBeenCalled();
        });

        it("returns no services when the procedure has no published notice", async () => {
            // Arrange
            findLatestPublishedPublicationMock.mockResolvedValue(null);

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([]);
        });

        it("returns no services when the published notice has neither submitted nor imported answers", async () => {
            // Arrange
            getCorrectionBaselineAnswersMock.mockResolvedValue(null);

            // Act
            const services = await findOpeningNoticeServices(procedureId);

            // Assert
            expect(services).toEqual([]);
        });
    });
});
