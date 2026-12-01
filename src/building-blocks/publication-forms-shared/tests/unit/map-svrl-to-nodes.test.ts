import { describe, expect, it } from "vitest";

import { loadSerializationModel } from "../../application/providers/eforms/sdk/load-serialization-model";
import { mapSvrlAssertionsToIssues } from "../../application/providers/eforms/svrl/map-svrl-to-nodes";
import type { SvrlAssertion } from "../../application/providers/eforms/svrl/parse-svrl";
import { goldenAnswers, goldenSdkVersion } from "./fixtures/golden-answers";

// Matching ignores namespaces, so a single placeholder namespace is enough to
// exercise the `*:Name[namespace-uri()='…'][n]` location shape CVS emits.
const namespace = "urn:example";

function loadModel() {
    const model = loadSerializationModel(goldenSdkVersion);
    if (!model) {
        throw new Error("Expected the vendored serialization model to load.");
    }
    return model;
}

function step(name: string): string {
    return `*:${name}[namespace-uri()='${namespace}'][1]`;
}

function location(...names: string[]): string {
    return `/${names.map(step).join("/")}`;
}

function assertion(overrides: Partial<SvrlAssertion>): SvrlAssertion {
    return {
        role: "ERROR",
        ruleId: "RULE",
        message: "message",
        ...overrides,
    };
}

describe("mapSvrlAssertionsToIssues", () => {
    describe("success", () => {
        it("resolves a top-level field location to its answer key at the root instance", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                    message: "The Description (BT-24) is invalid.",
                    ruleId: "BR-BT-00024-0100",
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues).toEqual([
                {
                    severity: "error",
                    nodeKey: "BT-24-Procedure#0",
                    ruleId: "BR-BT-00024-0100",
                    rawMessage: "The Description (BT-24) is invalid.",
                },
            ]);
        });

        it("attaches a repeatable-field error to the first answered instance", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "UBLExtensions",
                        "UBLExtension",
                        "ExtensionContent",
                        "EformsExtension",
                        "Organizations",
                        "Organization",
                        "Company",
                        "PartyName",
                        "Name",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBe("BT-500-Organization-Company#0.0");
        });

        it("resolves a location written with the local-name() predicate form", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    location:
                        "/*[local-name()='ContractNotice']/*[local-name()='RegulatoryDomain']",
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBe("BT-01-notice#0");
        });

        it("maps a warning role to warning severity", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    role: "WARNING",
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].severity).toBe("warning");
        });

        it("keeps an ambiguous location at report level without a node key", () => {
            // Arrange
            // A lot description shares its serialized path with a lots-group
            // description (the discriminator lives in a stripped predicate).
            const model = loadModel();
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "ProcurementProjectLot",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBeUndefined();
        });

        it("keeps a document-root location at report level without a node key", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({ location: location("ContractNotice") }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBeUndefined();
        });

        it("uses the assertion test as the rule id when no id is present", () => {
            // Arrange
            const model = loadModel();
            const testExpression = "count(cbc:RegulatoryDomain) = 1";
            const assertions = [
                assertion({
                    ruleId: undefined,
                    test: testExpression,
                    location: location("ContractNotice", "RegulatoryDomain"),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].ruleId).toBe(testExpression);
        });

        it("falls back to the cvs rule id when neither an id nor a test is present", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    ruleId: undefined,
                    test: undefined,
                    location: location("ContractNotice", "RegulatoryDomain"),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].ruleId).toBe("cvs");
        });

        it("keeps an assertion without a location at report level", () => {
            // Arrange
            const model = loadModel();
            const assertions = [assertion({})];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBeUndefined();
        });

        it("treats an assertion without a role as an error", () => {
            // Arrange
            const model = loadModel();
            const assertions = [
                assertion({
                    role: undefined,
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].severity).toBe("error");
        });

        it("attaches the issue to the root instance when the answers hold no value for the field", () => {
            // Arrange
            const model = loadModel();
            const emptyAnswers = { ...goldenAnswers, values: {} };
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                model,
                emptyAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBe("BT-24-Procedure#0");
        });

        it("resolves a field whose ancestor node is missing from the model", () => {
            // Arrange
            const baseField = loadModel().fields["BT-24-Procedure"];
            const modelWithMissingAncestor = {
                nodes: {},
                fields: {
                    "BT-24-Procedure": {
                        ...baseField,
                        parentNodeId: "missing-node",
                    },
                },
            };
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                modelWithMissingAncestor,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBe("BT-24-Procedure#0");
        });

        it("keeps the issue at report level when the only field has no element path", () => {
            // Arrange
            const baseField = loadModel().fields["BT-24-Procedure"];
            const modelWithAttributeOnlyPath = {
                nodes: {},
                fields: {
                    "BT-24-Procedure": {
                        ...baseField,
                        parentNodeId: "missing-node",
                        xpathRelative: "@id",
                    },
                },
            };
            const assertions = [
                assertion({
                    location: location(
                        "ContractNotice",
                        "ProcurementProject",
                        "Description",
                    ),
                }),
            ];

            // Act
            const issues = mapSvrlAssertionsToIssues(
                assertions,
                modelWithAttributeOnlyPath,
                goldenAnswers,
            );

            // Assert
            expect(issues[0].nodeKey).toBeUndefined();
        });
    });
});
