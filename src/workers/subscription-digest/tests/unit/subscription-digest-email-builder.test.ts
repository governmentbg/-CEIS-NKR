import { describe, expect, it, vi } from "vitest";

import { str } from "@/building-blocks/application/localization";
import type { PubliclyVisibleConcessionDto } from "@/modules/concessions";
import type { PubliclyVisibleProcedureDto } from "@/modules/procedures";
import { createSubscriptionDigestEmail } from "../../subscription-digest-email-builder";

vi.mock(
    "@/building-blocks/application/localization",
    async (importOriginal) => {
        const actual =
            await importOriginal<
                typeof import("@/building-blocks/application/localization")
            >();

        return {
            ...actual,
            getTranslator: () => Promise.resolve((keyword: string) => keyword),
        };
    },
);

const appBaseUrl = process.env.APP_BASE_URL;

const newProcedure: PubliclyVisibleProcedureDto = {
    id: "11111111-1111-1111-1111-111111111111",
    concessionName: "New Procedure Concession",
    publicationNumber: "PN-1",
};
const changedProcedure: PubliclyVisibleProcedureDto = {
    id: "22222222-2222-2222-2222-222222222222",
    concessionName: "Changed Procedure Concession",
    publicationNumber: "PN-2",
};
const newConcession: PubliclyVisibleConcessionDto = {
    id: "33333333-3333-3333-3333-333333333333",
    concessionName: "New Concession",
    publicationNumber: "PN-3",
};
const changedConcession: PubliclyVisibleConcessionDto = {
    id: "44444444-4444-4444-4444-444444444444",
    concessionName: "Changed Concession",
    publicationNumber: "PN-4",
};

describe("createSubscriptionDigestEmail", () => {
    describe("success", () => {
        it("builds a localized digest addressed to the subscriber with a link per matched item", async () => {
            // Arrange
            const to = "subscriber@example.test";
            const emailSubscriptionId = "55555555-5555-5555-5555-555555555555";
            const digestEmail = str.subscriptions.digestEmail;

            // Act
            const email = await createSubscriptionDigestEmail({
                to,
                locale: "bg",
                emailSubscriptionId,
                newProcedures: [newProcedure],
                changedProcedures: [changedProcedure],
                newConcessions: [newConcession],
                changedConcessions: [changedConcession],
            });

            // Assert
            expect(email.to).toBe(to);
            expect(email.subject).toBe(digestEmail.subject);
            expect(email.template.props).toMatchObject({
                locale: "bg",
                title: digestEmail.title,
                introText: digestEmail.intro,
                footerText: digestEmail.footer,
                newProceduresHeading: digestEmail.newProceduresHeading,
                changedProceduresHeading: digestEmail.changedProceduresHeading,
                newConcessionsHeading: digestEmail.newConcessionsHeading,
                changedConcessionsHeading:
                    digestEmail.changedConcessionsHeading,
                viewProcedureLabel: digestEmail.viewProcedureLabel,
                viewConcessionLabel: digestEmail.viewConcessionLabel,
                manageSubscriptionsLabel: digestEmail.manageSubscriptionsLabel,
                manageSubscriptionsUrl: `${appBaseUrl}/subscriptions/manage/${emailSubscriptionId}`,
                newProcedures: [
                    {
                        id: newProcedure.id,
                        name: newProcedure.concessionName,
                        url: `${appBaseUrl}/procedures/${newProcedure.id}`,
                    },
                ],
                changedProcedures: [
                    {
                        id: changedProcedure.id,
                        name: changedProcedure.concessionName,
                        url: `${appBaseUrl}/procedures/${changedProcedure.id}`,
                    },
                ],
                newConcessions: [
                    {
                        id: newConcession.id,
                        name: newConcession.concessionName,
                        url: `${appBaseUrl}/concessions/${newConcession.id}`,
                    },
                ],
                changedConcessions: [
                    {
                        id: changedConcession.id,
                        name: changedConcession.concessionName,
                        url: `${appBaseUrl}/concessions/${changedConcession.id}`,
                    },
                ],
            });
        });
    });
});
