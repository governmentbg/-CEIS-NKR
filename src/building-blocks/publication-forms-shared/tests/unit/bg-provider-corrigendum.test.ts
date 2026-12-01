import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { buildBgp001CorrigendumChangeAnswers } from "../../application/providers/bg/seeds/bgp001.seed";
import { answerKey, selectVisibleRootSections } from "../../domain";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";

const changedNoticeVersionIdentifier =
    "4039abd1-af19-42cf-bce0-7c55806601e8-01";
const changeReferenceKey = answerKey("change.correctedNoticeVersionIdentifier");
const changeSectionId = "change";
const uuidV4Pattern =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("buildBgp001CorrigendumChangeAnswers", () => {
    describe("success", () => {
        it("maps the change reference onto the hidden change node and writes nothing else", () => {
            // Act
            const values = buildBgp001CorrigendumChangeAnswers({
                changedNoticeVersionIdentifier,
            });

            // Assert
            expect(values).toEqual({
                [changeReferenceKey]: changedNoticeVersionIdentifier,
            });
        });
    });
});

describe("bgProvider.buildCorrigendumChangeAnswers", () => {
    describe("success", () => {
        it("overlays the change reference for the procedure opening notice", () => {
            // Act
            const values = bgProvider.buildCorrigendumChangeAnswers?.(
                BgPublicationFormKey.ProcedureOpeningNotice,
                { changedNoticeVersionIdentifier },
            );

            // Assert
            expect(values?.[changeReferenceKey]).toBe(
                changedNoticeVersionIdentifier,
            );
        });

        it("returns no change answers for an award notice, which has no correction path", () => {
            // Act
            const values = bgProvider.buildCorrigendumChangeAnswers?.(
                BgPublicationFormKey.ZkConcessionAwardNotice,
                { changedNoticeVersionIdentifier },
            );

            // Assert
            expect(values).toEqual({});
        });
    });
});

describe("bgp001 change section", () => {
    describe("success", () => {
        it("stays out of the visible root sections whether or not the change reference is filled", async () => {
            // Arrange
            const [form] = (await bgProvider.listForms()).filter(
                (entry) =>
                    entry.formKey ===
                    BgPublicationFormKey.ProcedureOpeningNotice,
            );
            if (!form) {
                throw new Error("Expected the opening notice to be served.");
            }
            const schema = await bgProvider.compileSchema(
                form.formKey,
                form.providerVersion,
            );
            const answers = {
                formKey: form.formKey,
                providerVersion: form.providerVersion,
                values: {
                    [changeReferenceKey]: changedNoticeVersionIdentifier,
                },
                repeatableInstances: {},
            };

            // Act
            const visibleSectionIds = selectVisibleRootSections(
                schema,
                answers,
            ).map((section) => section.id);

            // Assert
            expect(schema.sections.map((section) => section.id)).toContain(
                changeSectionId,
            );
            expect(visibleSectionIds).not.toContain(changeSectionId);
            expect(
                schema.nodes["change.correctedNoticeVersionIdentifier"],
            ).toMatchObject({ hidden: true });
        });
    });
});

describe("bgProvider.submit", () => {
    describe("success", () => {
        it("accepts the hand-over and registers the notice under a freshly minted v4 identifier", async () => {
            // Act
            const receipt = await bgProvider.submit?.(
                null,
                "notice-author@example.test",
            );

            // Assert
            expect(receipt?.outcome).toBe("accepted");
            expect(receipt?.externalId).toMatch(uuidV4Pattern);
        });

        it("mints a different identifier for every notice", async () => {
            // Act
            const [first, second] = await Promise.all([
                bgProvider.submit?.(null, "notice-author@example.test"),
                bgProvider.submit?.(null, "notice-author@example.test"),
            ]);

            // Assert
            expect(first?.externalId).not.toBe(second?.externalId);
        });
    });
});
