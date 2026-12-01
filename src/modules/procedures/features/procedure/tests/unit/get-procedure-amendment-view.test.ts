import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";

import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import * as awaitingGazetteConfirmation from "../../../procedure-publication/application/get-procedure-awaiting-gazette-confirmation/get-procedure-awaiting-gazette-confirmation";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import { getProcedureAmendmentView } from "../../application/get-procedure-amendment-view/get-procedure-amendment-view";
import { ProcedureStatus } from "../../domain/procedure-status";
import { procedureReadOnlyRepository } from "../../infrastructure/procedure-read-only-repository";

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const amendmentId = "019ee082-2000-7000-a92b-02af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";

let requirePermissionsMock: MockInstance<
    typeof authorizationService.requirePermissions
>;
let findAmendmentContextMock: MockInstance<
    typeof procedureReadOnlyRepository.findAmendmentContext
>;
let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let getProcedureAwaitingGazetteConfirmationMock: MockInstance<
    typeof awaitingGazetteConfirmation.getProcedureAwaitingGazetteConfirmation
>;

function buildContext(overrides: Record<string, unknown> = {}) {
    return {
        id: procedureId,
        status: ProcedureStatus.Open,
        concedentOrganizationId,
        amendmentOfProcedureId: null,
        amendmentId,
        amendmentStatus: ProcedureStatus.PendingPublication,
        ...overrides,
    };
}

beforeEach(() => {
    requirePermissionsMock = vi
        .spyOn(authorizationService, "requirePermissions")
        .mockResolvedValue(undefined);
    findAmendmentContextMock = vi.spyOn(
        procedureReadOnlyRepository,
        "findAmendmentContext",
    );
    getProcedureMock = vi.spyOn(getProcedureModule, "getProcedure");
    getProcedureAwaitingGazetteConfirmationMock = vi.spyOn(
        awaitingGazetteConfirmation,
        "getProcedureAwaitingGazetteConfirmation",
    );
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureAmendmentView", () => {
    describe("success", () => {
        it("returns none when the procedure does not exist", async () => {
            // Arrange
            findAmendmentContextMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureAmendmentView(procedureId);

            // Assert
            expect(view).toEqual({ kind: "none" });
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("reports an amendment that cannot be loaded as not awaiting Gazette confirmation", async () => {
            // Arrange
            findAmendmentContextMock.mockResolvedValue(buildContext());
            getProcedureMock.mockResolvedValue(null);

            // Act
            const view = await getProcedureAmendmentView(procedureId);

            // Assert
            expect(getProcedureMock).toHaveBeenCalledWith(amendmentId);
            expect(
                getProcedureAwaitingGazetteConfirmationMock,
            ).not.toHaveBeenCalled();
            expect(view).toMatchObject({
                kind: "original",
                existingAmendmentId: amendmentId,
                existingAmendmentIsPendingPublication: true,
            });
        });
    });
});
