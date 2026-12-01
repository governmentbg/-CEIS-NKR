import { describe, expect, it } from "vitest";

import {
    BgPublicationFormKey,
    TedPublicationFormKey,
} from "@/building-blocks/publication-forms-shared/domain";
import { resolveChangedNoticeVersionIdentifier } from "../../application/create-procedure-corrigendum/resolve-changed-notice-version-identifier";
import { ProcedurePublicationKind } from "../../domain/procedure-publication-kind";
import type { PublishedPublicationLink } from "../../infrastructure/procedure-publication-read-only-repository";

const noticeIdentifier = "4039abd1-af19-42cf-bce0-7c55806601e8";
const publicationNumber = "00612345-2026";

function publishedLink(
    identity: Pick<
        PublishedPublicationLink,
        "formKey" | "noticeIdentifier" | "publicationNumber"
    >,
): PublishedPublicationLink {
    return {
        id: "9f1c2b71-0000-4000-8000-000000000001",
        kind: ProcedurePublicationKind.ConcessionNotice,
        publicationFormId: "9f1c2b71-0000-4000-8000-000000000002",
        ...identity,
    };
}

// Only the stamped paths are exercised here: a link row with no identity at all
// falls back to reading the submission, which needs the database.
describe("resolveChangedNoticeVersionIdentifier", () => {
    describe("success", () => {
        it("composes version 01 of the stamped identifier of a Bulgarian notice", async () => {
            // Arrange
            const previousPublication = publishedLink({
                formKey: BgPublicationFormKey.ProcedureOpeningNotice,
                noticeIdentifier,
                publicationNumber: null,
            });

            // Act
            const reference =
                await resolveChangedNoticeVersionIdentifier(
                    previousPublication,
                );

            // Assert
            expect(reference).toBe(`${noticeIdentifier}-01`);
        });

        it("composes version 01 of the stamped identifier of a TED notice", async () => {
            // Arrange
            const previousPublication = publishedLink({
                formKey: TedPublicationFormKey.ConcessionNotice,
                noticeIdentifier,
                publicationNumber,
            });

            // Act
            const reference =
                await resolveChangedNoticeVersionIdentifier(
                    previousPublication,
                );

            // Assert
            expect(reference).toBe(`${noticeIdentifier}-01`);
        });

        it("falls back to the publication number when no notice identifier was stamped", async () => {
            // Arrange
            const previousPublication = publishedLink({
                formKey: TedPublicationFormKey.ConcessionNotice,
                noticeIdentifier: null,
                publicationNumber,
            });

            // Act
            const reference =
                await resolveChangedNoticeVersionIdentifier(
                    previousPublication,
                );

            // Assert
            expect(reference).toBe(publicationNumber);
        });
    });
});
