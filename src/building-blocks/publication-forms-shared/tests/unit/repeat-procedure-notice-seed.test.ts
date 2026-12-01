import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { buildBgp001ConcedentOrganizationValues } from "../../application/providers/bg/seeds/bgp001.seed";
import {
    answerKey,
    BgPublicationFormKey,
    type ConcedentOrganizationSeedData,
    type PublicationFormInitialAnswers,
    type PublicationFormSeed,
} from "../../domain";

const formKey = BgPublicationFormKey.RepeatProcedureNotice;

const organization: ConcedentOrganizationSeedData = {
    name: "Община Варна",
    cityName: "Варна",
    nutsCode: "BG331",
    postCode: "9000",
    streetAddress: "бул. Осми приморски полк № 43",
    email: "concessions@varna.bg",
    websiteUrl: "https://varna.bg",
    phoneNumber: "+359 52 820 000",
    faxNumber: "+359 52 820 001",
    touchPoint: {
        serviceName: "Дирекция „Концесии“",
        settlementId: "3ff1c2fe-0000-4000-8000-000000000001",
        nutsCode: "BG332",
        postCode: "9002",
        streetAddress: "ул. Преслав № 5",
        email: "concessions-desk@varna.bg",
        websiteUrl: "https://varna.bg/concessions",
        phoneNumber: "+359 52 820 100",
        faxNumber: "+359 52 820 101",
    },
};

function initialValues(
    seed: PublicationFormSeed,
    seededFormKey: string = formKey,
): PublicationFormInitialAnswers["values"] {
    const answers = bgProvider.buildInitialAnswers?.(seededFormKey, seed);
    if (!answers) {
        throw new Error("Expected the Bulgarian provider to seed answers.");
    }

    return answers.values;
}

const reviewBodyNodeIds = [
    "reviewInformation.reviewBody.name",
    "reviewInformation.reviewBody.country",
    "reviewInformation.reviewBody.postalCode",
    "reviewInformation.reviewBody.settlement",
    "reviewInformation.reviewBody.streetAddress",
    "reviewInformation.reviewBody.website",
    "reviewInformation.reviewBody.email",
    "reviewInformation.reviewBody.phone",
    "reviewInformation.reviewBody.fax",
];

describe("bgProvider.buildConcedentOrganizationValues for the repeat procedure notice", () => {
    describe("success", () => {
        it("manages bgp001's grantor block and leaves the grantor's name to its binding", () => {
            // Act
            const values = bgProvider.buildConcedentOrganizationValues?.(
                formKey,
                organization,
            );

            // Assert
            expect(values).toEqual(
                buildBgp001ConcedentOrganizationValues(organization),
            );
        });
    });
});

describe("bgProvider.buildInitialAnswers for the repeat procedure notice", () => {
    describe("success", () => {
        it("seeds the review body with bgp001's values", () => {
            // Act
            const values = initialValues({});
            const bgp001Values = initialValues(
                {},
                BgPublicationFormKey.ProcedureOpeningNotice,
            );

            // Assert
            for (const nodeId of reviewBodyNodeIds) {
                expect(values[answerKey(nodeId)]).toBe(
                    bgp001Values[answerKey(nodeId)],
                );
            }
        });

        it("seeds the repeat's own appeal text rather than bgp001's чл. 197 sentence", () => {
            // Act
            const values = initialValues({});

            // Assert
            expect(values[answerKey("appeals.deadlineInfo")]).toMatch(
                /публикуване на обявлението за провеждане на повторна процедура в НКР/,
            );
            expect(values[answerKey("appeals.deadlineInfo")]).toMatch(
                /решението за прекратяване на процедурата по т\. 4\.1/,
            );
            expect(
                values[answerKey("reviewInformation.appealDeadline")],
            ).toBeUndefined();
        });

        it("seeds the grantor block and the additional-information office from the concedent", () => {
            // Act
            const values = initialValues({
                concedentOrganization: organization,
            });

            // Assert
            expect(values[answerKey("grantor.name")]).toBeUndefined();
            expect(values[answerKey("grantor.email")]).toBe(organization.email);
            expect(
                values[
                    answerKey("additionalInformationOffice.address.settlement")
                ],
            ).toBe(organization.touchPoint?.settlementId);
        });
    });
});

describe("bgProvider.listReadOnlyNodeKeys for the repeat procedure notice", () => {
    describe("success", () => {
        it("locks the managed grantor block, the review body and the appeal text", () => {
            // Act
            const readOnlyNodeKeys = bgProvider.listReadOnlyNodeKeys?.(formKey);

            // Assert
            expect(readOnlyNodeKeys).toEqual(
                expect.arrayContaining(
                    [
                        "grantor.email",
                        "additionalInformationOffice.name",
                        ...reviewBodyNodeIds,
                        "appeals.deadlineInfo",
                    ].map((nodeId) => answerKey(nodeId)),
                ),
            );
        });

        it("leaves the additional-information office address editable", () => {
            // Act
            const readOnlyNodeKeys = bgProvider.listReadOnlyNodeKeys?.(formKey);

            // Assert
            expect(readOnlyNodeKeys).not.toContain(
                answerKey("additionalInformationOffice.address.settlement"),
            );
        });
    });
});

describe("bgProvider.buildCorrigendumChangeAnswers for the repeat procedure notice", () => {
    describe("success", () => {
        it("writes the corrected publication's reference into the hidden change block", () => {
            // Arrange
            const changedNoticeVersionIdentifier =
                "0192f4b1-1111-7aaa-8bbb-000000000001-01";

            // Act
            const values = bgProvider.buildCorrigendumChangeAnswers?.(formKey, {
                changedNoticeVersionIdentifier,
            });

            // Assert
            expect(values).toEqual({
                [answerKey("change.correctedNoticeVersionIdentifier")]:
                    changedNoticeVersionIdentifier,
            });
        });
    });
});
