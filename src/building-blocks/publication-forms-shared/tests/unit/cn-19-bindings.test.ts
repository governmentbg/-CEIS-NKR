import { describe, expect, it } from "vitest";

import { cn19Bindings } from "../../application/providers/eforms/bindings/cn-19.bindings";
import { eformsProvider } from "../../application/providers/eforms/eforms-provider";
import { cn19InstancePath } from "../../application/providers/eforms/subtypes/cn-19.rows";
import {
    answerKey,
    parseAnswerKey,
} from "../../domain/publication-form-answers";
import { TedPublicationFormKey } from "../../domain/ted-form-keys";
import { goldenSdkVersion } from "./fixtures/golden-answers";

const formKey = TedPublicationFormKey.ConcessionNotice;
const { lot: lotInstancePath } = cn19InstancePath;

describe("cn19Bindings", () => {
    describe("success", () => {
        // Subtype 19 asks for the tender-receipt deadline (BT-131) on an open
        // procedure and the request-receipt deadline (BT-1311) on the
        // multi-stage ones. Each pair's time field shows once its date holds a
        // value, so each pair binds to a source the resolver empties for the
        // procedure types that do not use it — a shared source would surface
        // the unused pair's time field without its date.
        it("binds each lot deadline pair to its procedure-type-gated source", () => {
            // Act
            const sourceIdsByNodeKey = new Map(
                cn19Bindings.flatMap((binding) =>
                    "nodeKey" in binding && "sourceId" in binding
                        ? [[binding.nodeKey, binding.sourceId] as const]
                        : [],
                ),
            );

            // Assert
            expect(
                sourceIdsByNodeKey.get(
                    answerKey("BT-131(d)-Lot", lotInstancePath),
                ),
            ).toBe("procedure.tenderSubmissionDeadlineDate");
            expect(
                sourceIdsByNodeKey.get(
                    answerKey("BT-131(t)-Lot", lotInstancePath),
                ),
            ).toBe("procedure.tenderSubmissionDeadlineTime");
            expect(
                sourceIdsByNodeKey.get(
                    answerKey("BT-1311(d)-Lot", lotInstancePath),
                ),
            ).toBe("procedure.requestSubmissionDeadlineDate");
            expect(
                sourceIdsByNodeKey.get(
                    answerKey("BT-1311(t)-Lot", lotInstancePath),
                ),
            ).toBe("procedure.requestSubmissionDeadlineTime");
        });

        it("binds the concession term as a duration period in months", () => {
            // Act
            const durationBinding = cn19Bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    binding.nodeKey === answerKey("BT-36-Lot", lotInstancePath),
            );
            const unitBinding = cn19Bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    binding.nodeKey ===
                        answerKey("BT-36-Lot-Unit", lotInstancePath),
            );

            // Assert
            expect(durationBinding).toEqual({
                nodeKey: answerKey("BT-36-Lot", lotInstancePath),
                sourceId: "procedure.maxDurationMonths",
            });
            expect(unitBinding).toEqual({
                nodeKey: answerKey("BT-36-Lot-Unit", lotInstancePath),
                constant: "MONTH",
            });
        });

        // One row per register location, the country riding it as a constant:
        // the group is bound, so the notice cannot state a place the register
        // does not hold.
        it("fills the lot place-of-performance group from the register location", () => {
            // Act
            const placeBindings = cn19Bindings.filter(
                (binding) =>
                    "sectionId" in binding &&
                    binding.sectionId === "GR-Lot-PlaceOfPerformance",
            );

            // Assert
            expect(placeBindings).toEqual([
                {
                    sectionId: "GR-Lot-PlaceOfPerformance",
                    parentInstancePath: lotInstancePath,
                    nodeId: "BT-5131-Lot",
                    sourceId: "procedure.objectLocationSettlementNames",
                    constants: { "BT-5141-Lot": "BGR" },
                },
            ]);
        });

        // The register accepts any NUTS level while the notice's codelist is
        // level-3 only, and the field is required once the country is stated —
        // so a coarser register code must leave it to the author rather than
        // lock the notice out of submission.
        it("lets the author answer the place NUTS code when the register's is not level 3", () => {
            // Act
            const nutsBinding = cn19Bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    binding.nodeKey ===
                        answerKey(
                            "BT-5071-Lot",
                            cn19InstancePath.lotPlaceOfPerformance,
                        ),
            );

            // Assert
            expect(nutsBinding).toEqual({
                nodeKey: answerKey(
                    "BT-5071-Lot",
                    cn19InstancePath.lotPlaceOfPerformance,
                ),
                sourceId: "procedure.objectNutsLvl3Code",
                omitWhenEmpty: true,
            });
        });

        // The procedure-level place group asks the same question as the lot's
        // above, so it binds the same register location.
        it("fills the procedure place-of-performance group from the same register location as the lot's", () => {
            // Act
            const placeBindings = cn19Bindings.filter(
                (binding) =>
                    "sectionId" in binding &&
                    binding.sectionId === "GR-Procedure-PlaceOfPerformance",
            );
            const nutsBinding = cn19Bindings.find(
                (binding) =>
                    "nodeKey" in binding &&
                    binding.nodeKey ===
                        answerKey(
                            "BT-5071-Procedure",
                            cn19InstancePath.procedurePlaceOfPerformance,
                        ),
            );

            // Assert
            expect(placeBindings).toEqual([
                {
                    sectionId: "GR-Procedure-PlaceOfPerformance",
                    parentInstancePath: "0",
                    nodeId: "BT-5131-Procedure",
                    sourceId: "procedure.objectLocationSettlementNames",
                    constants: { "BT-5141-Procedure": "BGR" },
                },
            ]);
            expect(nutsBinding).toEqual({
                nodeKey: answerKey(
                    "BT-5071-Procedure",
                    cn19InstancePath.procedurePlaceOfPerformance,
                ),
                sourceId: "procedure.objectNutsLvl3Code",
                omitWhenEmpty: true,
            });
        });

        it("binds only nodes its own schema declares", async () => {
            // Arrange
            const schema = await eformsProvider.compileSchema(
                formKey,
                goldenSdkVersion,
            );
            const boundNodeIds = cn19Bindings.flatMap((binding) =>
                "nodeKey" in binding
                    ? [parseAnswerKey(binding.nodeKey).nodeId]
                    : [binding.nodeId, ...Object.keys(binding.constants ?? {})],
            );
            // A currency or unit selector is not a node of its own: the schema
            // declares it on the amount or measure it decorates.
            const companionNodeIds = new Set(
                Object.values(schema.nodes).flatMap((node) =>
                    [node.currency?.nodeId, node.unit?.nodeId].filter(
                        (nodeId): nodeId is string => nodeId !== undefined,
                    ),
                ),
            );

            // Act
            const unknown = boundNodeIds.filter(
                (nodeId) =>
                    schema.nodes[nodeId] === undefined &&
                    !companionNodeIds.has(nodeId),
            );

            // Assert
            expect(boundNodeIds.length).toBeGreaterThan(0);
            expect(unknown).toEqual([]);
        });
    });
});
