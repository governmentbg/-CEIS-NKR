import { describe, expect, it } from "vitest";

import { ConcessionLaw } from "@/building-blocks/domain/concession-law";
import { createUuid } from "@/building-blocks/domain/ids";
import { prisma } from "@/building-blocks/infrastructure/database";
import { BgPublicationFormKey } from "@/building-blocks/publication-forms-shared";
import {
    createConcessionOfficer,
    createRegisteredConcession,
    createSpecialLawConcession,
    forceOpenConcession,
    publishConcessionAmendmentNotice,
    publishConcessionAwardNotice,
    stampNoticeDocument,
} from "@/tests/integration/public-concession-detail-initial-data-factory";
import { signOut } from "@/tests/integration/test-auth";
import { uniqueName } from "@/tests/integration/unique-fixture-data";
import { GET } from "./route";

const notFoundDigest = { digest: "NEXT_HTTP_ERROR_FALLBACK;404" };
const openedAt = new Date("2024-05-01T10:00:00.000Z");
const amendedAt = new Date("2024-08-01T10:00:00.000Z");

let sequence = 6000;

function get(concessionPublicationId: string) {
    return GET(
        new Request(
            `http://localhost/concessions/publications/${concessionPublicationId}`,
        ),
        { params: Promise.resolve({ concessionPublicationId }) },
    );
}

async function createPublishedNotice(options: {
    readonly withDocument: boolean;
}): Promise<{
    readonly concessionPublicationId: string;
    readonly concessionId: string;
}> {
    sequence += 1;
    const { organizationId } = await createConcessionOfficer({
        organizationName: uniqueName("ConcPubRoute Municipality"),
        concedentName: uniqueName("ConcPubRoute Concedent"),
    });
    const { concessionId } = await createRegisteredConcession({
        concedentOrganizationId: organizationId,
        concessionName: uniqueName("ConcPubRoute Concession"),
        openedAt,
        sequence,
    });
    const { concessionPublicationId } = await publishConcessionAmendmentNotice({
        concessionId,
        publishedAt: amendedAt,
    });

    if (options.withDocument) {
        await stampNoticeDocument({ concessionPublicationId });
    }

    return { concessionPublicationId, concessionId };
}

describe("GET /concessions/publications/[concessionPublicationId]", () => {
    describe("success", () => {
        it("redirects an anonymous request for a stored notice document", async () => {
            // Arrange
            const { concessionPublicationId } = await createPublishedNotice({
                withDocument: true,
            });
            signOut();

            // Act
            const response = await get(concessionPublicationId);

            // Assert
            expect(response.status).toBe(302);
            expect(response.headers.get("location")).toBeTruthy();
            expect(response.headers.get("cache-control")).toBe("no-store");
        });
    });

    describe("failure", () => {
        it("does not find a publication id that is not a uuid", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get("not-a-uuid")).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a publication that does not exist", async () => {
            // Arrange
            signOut();

            // Act / Assert
            await expect(get(createUuid())).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find a published notice whose document has not been generated yet", async () => {
            // Arrange
            const { concessionPublicationId } = await createPublishedNotice({
                withDocument: false,
            });
            signOut();

            // Act / Assert
            await expect(get(concessionPublicationId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find the notice of a concession that is not public", async () => {
            // Arrange
            const { concessionPublicationId, concessionId } =
                await createPublishedNotice({ withDocument: true });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { status: "DRAFT", terminatedOn: null },
            });
            signOut();

            // Act / Assert
            await expect(get(concessionPublicationId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        it("does not find the notice of an amendment working copy", async () => {
            // Arrange
            const { concessionPublicationId, concessionId } =
                await createPublishedNotice({ withDocument: true });
            const { concessionId: originalId } = await createPublishedNotice({
                withDocument: false,
            });
            // An amendment carries no procedure of its own: a faithful copy would
            // violate the unique procedureId, which the schema states as a CHECK.
            await prisma.concession.update({
                where: { id: concessionId },
                data: {
                    amendmentOfConcessionId: originalId,
                    procedureId: null,
                },
            });
            signOut();

            // Act / Assert
            await expect(get(concessionPublicationId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });

        // The ЗПБ/ЗВ Формуляр is internal-only: it is refused before any other
        // check, so the exclusion does not depend on whether a stored document
        // happens to exist (docs/adr/0014-zpb-zv-concession-lot-forms.md).
        it.each([
            {
                lawName: "ЗПБ",
                law: ConcessionLaw.Zpb,
                formKey: BgPublicationFormKey.ZpbOpenConcessionLot,
                label: "Zpb",
            },
            {
                lawName: "ЗВ",
                law: ConcessionLaw.Zv,
                formKey: BgPublicationFormKey.ZvOpenConcessionLot,
                label: "Zv",
            },
        ])(
            "does not find an internal-only $lawName Формуляр even when a stored document exists",
            async ({ law, formKey, label }) => {
                // Arrange
                sequence += 1;
                const { organizationId } = await createConcessionOfficer({
                    organizationName: uniqueName(
                        `ConcPubRoute ${label} Municipality`,
                    ),
                    concedentName: uniqueName(
                        `ConcPubRoute ${label} Concedent`,
                    ),
                });
                const { concessionId } = await createSpecialLawConcession({
                    concedentOrganizationId: organizationId,
                    law,
                    concessionName: uniqueName(
                        `ConcPubRoute ${label} Concession`,
                    ),
                });
                await forceOpenConcession({
                    concessionId,
                    sequence,
                    publishedAt: openedAt,
                });
                const { concessionPublicationId } =
                    await publishConcessionAwardNotice({
                        concessionId,
                        publishedAt: openedAt,
                        formKey,
                    });
                await stampNoticeDocument({ concessionPublicationId });
                signOut();

                // Act / Assert
                await expect(
                    get(concessionPublicationId),
                ).rejects.toMatchObject(notFoundDigest);
            },
        );

        it("does not find the notice of a concession whose Lot ID has not been minted", async () => {
            // Arrange
            const { concessionPublicationId, concessionId } =
                await createPublishedNotice({ withDocument: true });
            await prisma.concession.update({
                where: { id: concessionId },
                data: { publicationNumber: null },
            });
            signOut();

            // Act / Assert
            await expect(get(concessionPublicationId)).rejects.toMatchObject(
                notFoundDigest,
            );
        });
    });
});
