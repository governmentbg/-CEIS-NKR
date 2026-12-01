import { describe, expect, it } from "vitest";

import { bgProvider } from "../../application/providers/bg/bg-provider";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { getProviderForFormKey } from "../../application/providers/provider-registry";
import { BgPublicationFormKey } from "../../domain/bg-form-keys";
import { PublicationFormKind } from "../../domain/publication-form-kind";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";

describe("getProviderForFormKey", () => {
    describe("success", () => {
        it("resolves a ted-prefixed key to the eForms provider", () => {
            // Act
            const provider = getProviderForFormKey(
                TedPublicationFormKey.ConcessionNotice,
            );

            // Assert
            expect(provider).toBe(eformsProvider);
            expect(provider?.kind).toBe(PublicationFormKind.EformsTed);
        });

        it("resolves a bg-prefixed key to the Bulgarian provider", () => {
            // Act
            const provider = getProviderForFormKey(
                BgPublicationFormKey.ProcedureOpeningNotice,
            );

            // Assert
            expect(provider).toBe(bgProvider);
            expect(provider?.kind).toBe(PublicationFormKind.BgNational);
        });

        it("returns null for a key matching no provider prefix", () => {
            // Act
            const provider = getProviderForFormKey("xx:unknown");

            // Assert
            expect(provider).toBeNull();
        });
    });
});

const bgp001 = BgPublicationFormKey.ProcedureOpeningNotice;
const bgp001Version = "v1";
const unregisteredVersion = "v99";

describe("bgProvider", () => {
    describe("success", () => {
        it("lists every Bulgarian notice it serves at its latest version", async () => {
            // Act
            const forms = await bgProvider.listForms();

            // Assert
            expect(forms).toEqual([
                {
                    formKey: bgp001,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: bgp001Version,
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ConcessionAmendmentNotice,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ConcessionExecutionInfo,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.RepeatProcedureNotice,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ZkAnnex4OpenConcessionLot,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ZkConcessionAwardNotice,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ZpbOpenConcessionLot,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ZuchkConcessionAwardNotice,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
                {
                    formKey: BgPublicationFormKey.ZvOpenConcessionLot,
                    kind: PublicationFormKind.BgNational,
                    providerVersion: "v1",
                    title: expect.any(String),
                },
            ]);
        });

        it("compiles the schema pinned to the requested version", async () => {
            // Act
            const schema = await bgProvider.compileSchema(
                bgp001,
                bgp001Version,
            );

            // Assert
            expect(schema.formKey).toBe(bgp001);
            expect(schema.providerVersion).toBe(bgp001Version);
            // The three authored root sections, plus the hidden change block a
            // corrigendum of this notice carries.
            expect(schema.sections.map((section) => section.id)).toEqual([
                "1",
                "2",
                "3",
                "change",
            ]);
        });

        it("returns the authored page layout, whose first page names no tab sections", () => {
            // Act
            const layout = bgProvider.getPageLayout?.(bgp001, bgp001Version);

            // Assert
            expect(layout?.pages.map((page) => page.sectionId)).toEqual([
                "1",
                "2",
                "3",
                "change",
            ]);
            expect(layout?.pages[0]?.tabSectionIds).toEqual([]);
            expect(layout?.pages[1]?.tabSectionIds).toEqual([
                "2-a",
                "2-b",
                "2-c",
                "2-d",
                "2-e",
            ]);
        });

        it("returns no page layout for an unregistered version", () => {
            // Act
            const layout = bgProvider.getPageLayout?.(
                bgp001,
                unregisteredVersion,
            );

            // Assert
            expect(layout).toBeNull();
        });

        // The registry publishes this notice itself, so the identifier it is
        // registered under is minted at hand-over rather than given back by a
        // counterparty; bg-provider-corrigendum.test.ts covers its shape.
        it("accepts a submission without transmitting anything, naming the identifier it minted", async () => {
            // Act
            const receipt = await bgProvider.submit?.(
                null,
                "author@example.bg",
            );

            // Assert
            expect(receipt?.outcome).toBe("accepted");
            expect(receipt?.externalId).not.toBeNull();
        });

        // No publication status to poll is what keeps Bulgarian submissions out
        // of the publication-check sweep, whose kinds are derived from the
        // providers that implement it: there is nothing to ask.
        it("implements no publication status check and no serializer", () => {
            // Assert
            expect(bgProvider.checkPublicationStatus).toBeUndefined();
            expect(bgProvider.serializeOutput).toBeUndefined();
            expect(eformsProvider.checkPublicationStatus).toBeDefined();
        });

        it("declares its validation as depending on the current date", () => {
            // Assert
            expect(bgProvider.validationDependsOnCurrentDate).toBe(true);
            expect(
                eformsProvider.validationDependsOnCurrentDate,
            ).toBeUndefined();
        });

        // The authored definition locks a node wherever it appears; the seed
        // locks the exact answers it wrote.
        it("locks the nodes its definition declares read-only", () => {
            // Act
            const readOnlyNodeIds = bgProvider.listReadOnlyNodeIds?.(bgp001);

            // Assert
            expect(readOnlyNodeIds).toContain("concessionName");
            expect(readOnlyNodeIds).toContain("awardCriteria.relativeWeight");
        });

        it("locks the answers its seed owns", () => {
            // Act
            const readOnlyNodeKeys = bgProvider.listReadOnlyNodeKeys?.(bgp001);

            // Assert
            expect(readOnlyNodeKeys).toContain("grantor.address.nutsCode#0");
            expect(readOnlyNodeKeys).toContain(
                "reviewInformation.reviewBody.name#0",
            );
        });
    });

    describe("failure", () => {
        it("rejects compiling a schema for an unregistered version", async () => {
            // Act
            const compiling = bgProvider.compileSchema(
                bgp001,
                unregisteredVersion,
            );

            // Assert
            await expect(compiling).rejects.toThrow("is not registered");
        });
    });
});
