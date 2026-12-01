import { describe, expect, it } from "vitest";

import type {
    EformsSerializationModel,
    EformsXsdSequenceOrder,
} from "../../application/providers/eforms/sdk/load-serialization-model";
import {
    attributeNameFromXPath,
    expandSteps,
    nodeChain,
    splitXPathSteps,
    stripPredicate,
} from "../../application/providers/eforms/serialization/xpath-tree";

describe("splitXPathSteps", () => {
    describe("success", () => {
        it("ignores a trailing slash instead of yielding an empty step", () => {
            // Arrange
            const xpath = "cac:PartyName/";

            // Act
            const steps = splitXPathSteps(xpath);

            // Assert
            expect(steps).toEqual(["cac:PartyName"]);
        });

        it("splits a plain multi-step path on each slash", () => {
            // Arrange
            const xpath = "cac:PartyName/cbc:Name";

            // Act
            const steps = splitXPathSteps(xpath);

            // Assert
            expect(steps).toEqual(["cac:PartyName", "cbc:Name"]);
        });

        it("ignores slashes that appear inside a predicate", () => {
            // Arrange
            const xpath =
                "cac:TendererQualificationRequest[cac:SpecificTendererRequirement/cbc:TendererRequirementTypeCode/@listName='exclusion-ground']/cac:SpecificTendererRequirement";

            // Act
            const steps = splitXPathSteps(xpath);

            // Assert
            expect(steps).toEqual([
                "cac:TendererQualificationRequest[cac:SpecificTendererRequirement/cbc:TendererRequirementTypeCode/@listName='exclusion-ground']",
                "cac:SpecificTendererRequirement",
            ]);
        });
    });
});

describe("stripPredicate", () => {
    describe("success", () => {
        it("removes a predicate leaving the bare element name", () => {
            // Arrange
            const step = "cac:ProcurementProjectLot[cbc:ID/@schemeName='Lot']";

            // Act
            const tag = stripPredicate(step);

            // Assert
            expect(tag).toBe("cac:ProcurementProjectLot");
        });

        it("returns a predicate-free step unchanged", () => {
            // Arrange
            const step = "cbc:Description";

            // Act
            const tag = stripPredicate(step);

            // Assert
            expect(tag).toBe("cbc:Description");
        });
    });
});

describe("attributeNameFromXPath", () => {
    describe("success", () => {
        it("returns the xpath unchanged when it has no attribute step", () => {
            // Arrange
            const xpath = "cbc:Description";

            // Act
            const name = attributeNameFromXPath(xpath);

            // Assert
            expect(name).toBe(xpath);
        });

        it("returns the attribute name after the last @", () => {
            // Arrange
            const xpath = "cbc:Description/@languageID";

            // Act
            const name = attributeNameFromXPath(xpath);

            // Assert
            expect(name).toBe("languageID");
        });
    });
});

describe("expandSteps", () => {
    describe("success", () => {
        it("orders a step by the first sequence value when the sequence does not key its tag", () => {
            // Arrange
            const xpath = "cbc:Name";
            const sequence: EformsXsdSequenceOrder = [{ "cbc:Other": 6 }];

            // Act
            const steps = expandSteps(xpath, sequence);

            // Assert
            expect(steps).toEqual([{ tag: "cbc:Name", order: 6 }]);
        });

        it("orders a step at zero when its sequence entry carries no order at all", () => {
            // Arrange
            const xpath = "cbc:Name";
            const sequence: EformsXsdSequenceOrder = [{}];

            // Act
            const steps = expandSteps(xpath, sequence);

            // Assert
            expect(steps).toEqual([{ tag: "cbc:Name", order: 0 }]);
        });

        it("maps each element step to its xsdSequenceOrder position", () => {
            // Arrange
            const xpath = "cac:PartyName/cbc:Name";
            const sequence: EformsXsdSequenceOrder = [
                { "cac:PartyName": 5 },
                { "cbc:Name": 2 },
            ];

            // Act
            const steps = expandSteps(xpath, sequence);

            // Assert
            expect(steps).toEqual([
                { tag: "cac:PartyName", order: 5 },
                { tag: "cbc:Name", order: 2 },
            ]);
        });

        it("drops the trailing attribute step of an attribute field", () => {
            // Arrange
            const xpath = "cbc:Description/@languageID";
            const sequence: EformsXsdSequenceOrder = [{ "cbc:Description": 4 }];

            // Act
            const steps = expandSteps(xpath, sequence);

            // Assert
            expect(steps).toEqual([{ tag: "cbc:Description", order: 4 }]);
        });
    });
});

describe("nodeChain", () => {
    describe("success", () => {
        it("returns the ancestry from the document root down to the node", () => {
            // Arrange
            const model = {
                nodes: {
                    "ND-Root": { xpathRelative: "/*" },
                    "ND-Organizations": {
                        parentId: "ND-Root",
                        xpathRelative: "efac:Organizations",
                    },
                    "ND-Organization": {
                        parentId: "ND-Organizations",
                        xpathRelative: "efac:Organization",
                        repeatable: true,
                    },
                    "ND-Company": {
                        parentId: "ND-Organization",
                        xpathRelative: "efac:Company",
                    },
                },
                fields: {},
            } satisfies EformsSerializationModel;

            // Act
            const chain = nodeChain("ND-Company", model);

            // Assert
            expect(chain).toEqual([
                "ND-Root",
                "ND-Organizations",
                "ND-Organization",
                "ND-Company",
            ]);
        });
    });
});
