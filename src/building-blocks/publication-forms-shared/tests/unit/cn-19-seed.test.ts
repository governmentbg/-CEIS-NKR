import { describe, expect, it } from "vitest";

import { compileNoticeSchema } from "../../application/providers/eforms/compile-notice-schema";
import { loadNoticeType } from "../../application/providers/eforms/sdk/load-notice-type";
import {
    buildCn19ConcedentOrganizationValues,
    buildCn19InitialAnswers,
    buildCn19ReadOnlyNodeKeys,
} from "../../application/providers/eforms/seeds/cn-19.seed";
import type { ConcedentOrganizationSeedData } from "../../domain";
import { parseAnswerKey } from "../../domain";

const sdkVersion = "1.14.0";

const concedentOrganization: ConcedentOrganizationSeedData = {
    name: "Община Бургас",
    streetAddress: "ул. Александровска 26",
    cityName: "Бургас",
    postCode: "8000",
    email: "office@burgas.test",
    websiteUrl: "https://burgas.test",
    phoneNumber: "+359888123456",
    faxNumber: "+359888123457",
    touchPoint: {
        serviceName: "Центъра за административно обслужване",
        postCode: "8001",
        email: "services@burgas.test",
        phoneNumber: "+359888999888",
    },
};

describe("buildCn19InitialAnswers", () => {
    describe("success", () => {
        it("seeds the concedent organization answers at instance 0.0 from the seed data", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["BT-500-Organization-Company#0.0"]).toBe(
                concedentOrganization.name,
            );
            expect(initial.values["BT-505-Organization-Company#0.0"]).toBe(
                concedentOrganization.websiteUrl,
            );
            expect(initial.values["BT-510(a)-Organization-Company#0.0"]).toBe(
                concedentOrganization.streetAddress,
            );
            expect(initial.values["BT-513-Organization-Company#0.0"]).toBe(
                concedentOrganization.cityName,
            );
            expect(initial.values["BT-512-Organization-Company#0.0"]).toBe(
                concedentOrganization.postCode,
            );
            expect(initial.values["BT-514-Organization-Company#0.0"]).toBe(
                "BGR",
            );
            expect(initial.values["BT-506-Organization-Company#0.0"]).toBe(
                concedentOrganization.email,
            );
            expect(initial.values["BT-503-Organization-Company#0.0"]).toBe(
                concedentOrganization.phoneNumber,
            );
            expect(initial.values["BT-739-Organization-Company#0.0"]).toBe(
                concedentOrganization.faxNumber,
            );
        });

        it("seeds the touch point answers at instance 0.0.0 from the service contact data", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["BT-500-Organization-TouchPoint#0.0.0"]).toBe(
                concedentOrganization.touchPoint?.serviceName,
            );
            expect(initial.values["BT-512-Organization-TouchPoint#0.0.0"]).toBe(
                concedentOrganization.touchPoint?.postCode,
            );
            expect(initial.values["BT-506-Organization-TouchPoint#0.0.0"]).toBe(
                concedentOrganization.touchPoint?.email,
            );
            expect(initial.values["BT-503-Organization-TouchPoint#0.0.0"]).toBe(
                concedentOrganization.touchPoint?.phoneNumber,
            );
        });

        it("seeds the review-body constants at instance 0.1", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["BT-500-Organization-Company#0.1"]).toBe(
                "Комисия за защита на конкуренцията",
            );
            expect(initial.values["BT-513-Organization-Company#0.1"]).toBe(
                "София",
            );
            expect(initial.values["BT-512-Organization-Company#0.1"]).toBe(
                "1000",
            );
            expect(initial.values["BT-514-Organization-Company#0.1"]).toBe(
                "BGR",
            );
            expect(initial.values["BT-506-Organization-Company#0.1"]).toBe(
                "cpcadmin@cpc.bg",
            );
            expect(initial.values["BT-503-Organization-Company#0.1"]).toBe(
                "+359 2 935 6222",
            );
            expect(initial.values["BT-739-Organization-Company#0.1"]).toBe(
                "+359 2 980 7315",
            );
            expect(initial.values["BT-505-Organization-Company#0.1"]).toBe(
                "https://www.cpc.bg",
            );
        });

        it("seeds the buyer defaults and organization references", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["OPT-300-Procedure-Buyer#0.0"]).toBe(
                "ORG-0001",
            );
            expect(initial.values["BT-11-Procedure-Buyer#0.0"]).toBe("body-pl");
            expect(initial.values["BT-740-Procedure-Buyer#0.0"]).toBe(
                "cont-ent",
            );
            expect(initial.values["OPT-301-Lot-ReviewOrg#0.0"]).toBe(
                "ORG-0002",
            );
            expect(initial.values["OPT-301-Lot-ReviewInfo#0.0"]).toBe(
                "ORG-0001",
            );
        });

        it("points the additional-information reference at the touch point when service contact data exists", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["OPT-301-Lot-AddInfo#0.0"]).toBe("TPO-0001");
        });

        it("points the additional-information reference at the organization when service contact data is absent", () => {
            // Arrange
            const seed = {
                concedentOrganization: {
                    name: concedentOrganization.name,
                },
            };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["OPT-301-Lot-AddInfo#0.0"]).toBe("ORG-0001");
        });

        it("sets two GR-Organisations instances", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.repeatableInstances["GR-Organisations#0"]).toBe(2);
        });

        it("omits keys for blank optional concedent fields", () => {
            // Arrange
            const seed = {
                concedentOrganization: {
                    name: concedentOrganization.name,
                    cityName: " ",
                    faxNumber: "",
                },
            };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values["BT-500-Organization-Company#0.0"]).toBe(
                concedentOrganization.name,
            );
            expect(initial.values).not.toHaveProperty(
                "BT-513-Organization-Company#0.0",
            );
            expect(initial.values).not.toHaveProperty(
                "BT-739-Organization-Company#0.0",
            );
            expect(initial.values).not.toHaveProperty(
                "BT-505-Organization-Company#0.0",
            );
            expect(initial.values).not.toHaveProperty(
                "BT-500-Organization-TouchPoint#0.0.0",
            );
            expect(initial.values).not.toHaveProperty(
                "BT-512-Organization-TouchPoint#0.0.0",
            );
        });

        it("seeds only constants and references when concedent data is absent", () => {
            // Arrange
            const seed = {};

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            expect(initial.values).not.toHaveProperty(
                "BT-500-Organization-Company#0.0",
            );
            expect(initial.values["BT-500-Organization-Company#0.1"]).toBe(
                "Комисия за защита на конкуренцията",
            );
            expect(initial.values["OPT-300-Procedure-Buyer#0.0"]).toBe(
                "ORG-0001",
            );
            expect(initial.values["OPT-301-Lot-ReviewOrg#0.0"]).toBe(
                "ORG-0002",
            );
            expect(initial.values["OPT-301-Lot-AddInfo#0.0"]).toBe("ORG-0001");
            expect(initial.repeatableInstances["GR-Organisations#0"]).toBe(2);
        });

        it("keeps the same managed keys as the concedent organization value map", () => {
            // Arrange
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);
            const managedValues = buildCn19ConcedentOrganizationValues(
                concedentOrganization,
            );

            // Assert
            for (const [nodeKey, value] of Object.entries(managedValues)) {
                expect(initial.values[nodeKey as `${string}#${string}`]).toBe(
                    value,
                );
            }
        });

        it("seeds only node ids that exist in the compiled cn-19 schema", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const schema = compileNoticeSchema("ted:cn-19", noticeType);
            const seed = { concedentOrganization };

            // Act
            const initial = buildCn19InitialAnswers(seed);

            // Assert
            for (const key of Object.keys(initial.values)) {
                const { nodeId } = parseAnswerKey(key as `${string}#${string}`);
                expect(schema.nodes, `missing node ${nodeId}`).toHaveProperty(
                    nodeId,
                );
            }
        });
    });
});

describe("buildCn19ConcedentOrganizationValues", () => {
    describe("success", () => {
        it("maps every profile-managed field to its organization answer key", () => {
            // Act
            const values = buildCn19ConcedentOrganizationValues(
                concedentOrganization,
            );

            // Assert
            expect(values).toEqual({
                "BT-500-Organization-Company#0.0": concedentOrganization.name,
                "BT-505-Organization-Company#0.0":
                    concedentOrganization.websiteUrl,
                "BT-510(a)-Organization-Company#0.0":
                    concedentOrganization.streetAddress,
                "BT-513-Organization-Company#0.0":
                    concedentOrganization.cityName,
                "BT-512-Organization-Company#0.0":
                    concedentOrganization.postCode,
                "BT-514-Organization-Company#0.0": "BGR",
                "BT-506-Organization-Company#0.0": concedentOrganization.email,
                "BT-503-Organization-Company#0.0":
                    concedentOrganization.phoneNumber,
                "BT-739-Organization-Company#0.0":
                    concedentOrganization.faxNumber,
                "BT-500-Organization-TouchPoint#0.0.0":
                    concedentOrganization.touchPoint?.serviceName,
                "BT-512-Organization-TouchPoint#0.0.0":
                    concedentOrganization.touchPoint?.postCode,
                "BT-506-Organization-TouchPoint#0.0.0":
                    concedentOrganization.touchPoint?.email,
                "BT-503-Organization-TouchPoint#0.0.0":
                    concedentOrganization.touchPoint?.phoneNumber,
                "OPT-201-Organization-TouchPoint#0.0.0": "TPO-0001",
                "OPT-301-Lot-AddInfo#0.0": "TPO-0001",
            });
        });

        it("maps the additional-information reference back to the organization when the touch point is cleared", () => {
            // Arrange
            const organization = {
                name: concedentOrganization.name,
                touchPoint: { serviceName: " " },
            };

            // Act
            const values = buildCn19ConcedentOrganizationValues(organization);

            // Assert
            expect(values["OPT-301-Lot-AddInfo#0.0"]).toBe("ORG-0001");
            expect(values["BT-500-Organization-TouchPoint#0.0.0"]).toBe("");
            // No touch point means no touch point identifier: an id on its own
            // would serialize a block nothing references.
            expect(values["OPT-201-Organization-TouchPoint#0.0.0"]).toBe("");
        });

        it("maps blank optional fields to empty strings", () => {
            // Arrange
            const organization = {
                name: concedentOrganization.name,
                cityName: " ",
                faxNumber: "",
            };

            // Act
            const values = buildCn19ConcedentOrganizationValues(organization);

            // Assert
            expect(values["BT-500-Organization-Company#0.0"]).toBe(
                concedentOrganization.name,
            );
            expect(values["BT-513-Organization-Company#0.0"]).toBe("");
            expect(values["BT-739-Organization-Company#0.0"]).toBe("");
            expect(values["BT-505-Organization-Company#0.0"]).toBe("");
            expect(values["BT-500-Organization-TouchPoint#0.0.0"]).toBe("");
            expect(values["BT-512-Organization-TouchPoint#0.0.0"]).toBe("");
        });
    });
});

describe("buildCn19ReadOnlyNodeKeys", () => {
    describe("success", () => {
        it("locks the concedent and review-body organisation answers in their own rows", () => {
            // Act
            const nodeKeys = buildCn19ReadOnlyNodeKeys();

            // Assert
            expect(nodeKeys).toEqual(
                expect.arrayContaining([
                    "BT-500-Organization-Company#0.0",
                    "BT-514-Organization-Company#0.0",
                    "BT-505-Organization-Company#0.0",
                    "BT-739-Organization-Company#0.0",
                    "BT-500-Organization-TouchPoint#0.0.0",
                    "BT-503-Organization-TouchPoint#0.0.0",
                    "BT-500-Organization-Company#0.1",
                ]),
            );
        });

        it("locks the buyer classification and organisation reference answers", () => {
            // Act
            const nodeKeys = buildCn19ReadOnlyNodeKeys();

            // Assert
            expect(nodeKeys).toEqual(
                expect.arrayContaining([
                    "OPT-300-Procedure-Buyer#0.0",
                    "BT-11-Procedure-Buyer#0.0",
                    "BT-740-Procedure-Buyer#0.0",
                    "OPT-301-Lot-ReviewOrg#0.0",
                    "OPT-301-Lot-ReviewInfo#0.0",
                    "OPT-301-Lot-AddInfo#0.0",
                ]),
            );
        });

        it("returns each managed answer key only once", () => {
            // Act
            const nodeKeys = buildCn19ReadOnlyNodeKeys();

            // Assert
            expect(nodeKeys).toHaveLength(new Set(nodeKeys).size);
        });

        it("names only nodes that exist in the compiled cn-19 schema", () => {
            // Arrange
            const noticeType = loadNoticeType(sdkVersion, "19");
            if (!noticeType) {
                throw new Error("Expected the vendored notice type to load.");
            }
            const schema = compileNoticeSchema("ted:cn-19", noticeType);

            // Act
            const nodeKeys = buildCn19ReadOnlyNodeKeys();

            // Assert
            for (const nodeKey of nodeKeys) {
                const { nodeId } = parseAnswerKey(nodeKey);

                expect(schema.nodes, `missing node ${nodeId}`).toHaveProperty(
                    nodeId,
                );
            }
        });
    });
});
