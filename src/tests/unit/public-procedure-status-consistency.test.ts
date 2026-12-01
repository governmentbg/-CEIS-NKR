import { describe, expect, it } from "vitest";
import {
    isPublishedProcedureStatus,
    ProcedureStatus,
} from "../../modules/procedures/features/procedure/domain/procedure-status";
import { publicProcedureStatuses } from "../../modules/public-procedures/features/procedure-register/domain/public-procedure-register-query";

// The two definitions of "publicly visible" are declared independently: the
// public register decides which procedures it shows, and the procedures module
// decides which documents and decisions it hands to an anonymous caller. Should
// they drift, the public procedure page would render download links its own
// endpoints reject — or admit a procedure whose documents stay unreachable.
//
// The check lives outside `src/modules` because it is the one place both
// definitions may be read at once: the modules themselves must not import each
// other, which is also why the duplication exists in the first place.

describe("publicProcedureStatuses", () => {
    describe("success", () => {
        it("admits exactly the statuses the procedures module treats as published", () => {
            // Arrange
            const publishedByProceduresModule = Object.values(
                ProcedureStatus,
            ).filter((status) => isPublishedProcedureStatus(status));

            // Act
            const admittedByPublicRegister = [...publicProcedureStatuses];

            // Assert
            expect(admittedByPublicRegister.toSorted()).toEqual(
                publishedByProceduresModule.toSorted(),
            );
        });
    });
});
