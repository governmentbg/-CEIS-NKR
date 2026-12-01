import { describe, expect, it } from "vitest";
import { signedDecisionKinds } from "../../modules/procedures/features/procedure/domain/signed-decision-kind";
import { PublicSignedDecisionKind } from "../../modules/public-procedures/features/procedure-detail/domain/public-procedure-detail-query";

// The kind travels in the public download URL: the public procedure page builds
// the href from its own set, and the procedures module validates the segment
// against its set before looking up the decision. Should they drift, every
// download link of the renamed kind would 404 with no type error to catch it.
//
// The check lives outside `src/modules` because it is the one place both
// definitions may be read at once: the modules themselves must not import each
// other, which is also why the duplication exists in the first place.

describe("PublicSignedDecisionKind", () => {
    describe("success", () => {
        it("declares exactly the decision kinds the procedures module accepts in a download url", () => {
            // Arrange
            const acceptedByProceduresModule = [...signedDecisionKinds];

            // Act
            const linkedByPublicProcedurePage = Object.values(
                PublicSignedDecisionKind,
            );

            // Assert
            expect(linkedByPublicProcedurePage.toSorted()).toEqual(
                acceptedByProceduresModule.toSorted(),
            );
        });
    });
});
