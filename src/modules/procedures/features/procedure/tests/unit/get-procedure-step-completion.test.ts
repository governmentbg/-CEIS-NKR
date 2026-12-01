import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    type MockInstance,
    vi,
} from "vitest";
import { str } from "@/building-blocks/application/localization";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { authorizationService } from "@/building-blocks/infrastructure/authorization";
import { PublicationFormStatus } from "@/building-blocks/publication-forms-shared";
import * as amendmentDecision from "../../../amendment-decision";
import * as concessionaireSelectionDecision from "../../../concessionaire-selection-decision";
import * as openingDecision from "../../../opening-decision";
import * as procedureComplaint from "../../../procedure-complaint";
import * as procedureDocuments from "../../../procedure-documents";
import * as procedurePublication from "../../../procedure-publication";
import * as corrigendumSubmitState from "../../../procedure-publication/application/get-procedure-corrigendum-submit-state/get-procedure-corrigendum-submit-state";
import * as terminationDecision from "../../../termination-decision";
import * as getProcedureModule from "../../application/get-procedure/get-procedure";
import * as getProcedureBatchViewModule from "../../application/get-procedure-batch-view/get-procedure-batch-view";
import * as getProcedureDecisionsNavModule from "../../application/get-procedure-decisions-nav/get-procedure-decisions-nav";
import { getProcedureStepCompletion } from "../../application/get-procedure-step-completion/get-procedure-step-completion";
import { ProcedureStatus } from "../../domain/procedure-status";

let getProcedureMock: MockInstance<typeof getProcedureModule.getProcedure>;
let requirePermissionsMock: MockInstance<
    typeof authorizationService.requirePermissions
>;
let validateAmendmentDocumentationChangeMock: MockInstance<
    typeof procedureDocuments.validateAmendmentDocumentationChange
>;

const procedureId = "019ee082-1de6-7000-a92b-01af505a2bb6";
const concedentOrganizationId = "019ee082-0000-7000-a92b-00af505a2bb6";
const draftFormId = "019ee082-5000-7000-a92b-05af505a2bb6";
const unstartedFormId = "019ee082-6000-7000-a92b-06af505a2bb6";

function buildProcedure(overrides: Record<string, unknown> = {}) {
    return {
        id: procedureId,
        status: ProcedureStatus.Open,
        isAmendment: false,
        concedentOrganizationId,
        validateForPublication: () => success(),
        ...overrides,
    };
}

function buildNavEntry(
    publicationId: string,
    status: PublicationFormStatus | null,
) {
    return {
        publicationId,
        formTitleKeyword: "title",
        isAvailable: true,
        status,
        statusKeyword: null,
        sections: [],
    };
}

beforeEach(() => {
    getProcedureMock = vi
        .spyOn(getProcedureModule, "getProcedure")
        .mockResolvedValue(buildProcedure() as never);
    requirePermissionsMock = vi
        .spyOn(authorizationService, "requirePermissions")
        .mockResolvedValue(undefined);
    vi.spyOn(
        procedurePublication,
        "getProcedurePublicationNav",
    ).mockResolvedValue([
        buildNavEntry(draftFormId, PublicationFormStatus.Draft),
        buildNavEntry(unstartedFormId, null),
    ] as never);
    vi.spyOn(
        getProcedureDecisionsNavModule,
        "getProcedureDecisionsNav",
    ).mockResolvedValue(null as never);
    vi.spyOn(
        amendmentDecision,
        "getAmendmentDecisionByProcedureId",
    ).mockResolvedValue(null as never);
    vi.spyOn(
        concessionaireSelectionDecision,
        "getConcessionaireSelectionDecisions",
    ).mockResolvedValue([] as never);
    vi.spyOn(openingDecision, "getProcedureOpeningAct").mockResolvedValue(
        null as never,
    );
    vi.spyOn(
        procedureComplaint,
        "getProcedureComplaintsSummary",
    ).mockResolvedValue(null as never);
    vi.spyOn(
        procedureDocuments,
        "ensureProcedureDocumentsAddable",
    ).mockResolvedValue(success() as never);
    vi.spyOn(
        procedureDocuments,
        "validateProcedureDocuments",
    ).mockResolvedValue(success() as never);
    validateAmendmentDocumentationChangeMock = vi
        .spyOn(procedureDocuments, "validateAmendmentDocumentationChange")
        .mockResolvedValue(success());
    vi.spyOn(
        procedurePublication,
        "getProcedureAwaitingGazetteConfirmation",
    ).mockResolvedValue(null as never);
    vi.spyOn(
        procedurePublication,
        "getProcedurePublicationSubmitState",
    ).mockResolvedValue(success() as never);
    vi.spyOn(
        corrigendumSubmitState,
        "getProcedureCorrigendumSubmitState",
    ).mockResolvedValue(success() as never);
    vi.spyOn(
        terminationDecision,
        "getTerminationDecisionByProcedureId",
    ).mockResolvedValue(null as never);
    vi.spyOn(
        getProcedureBatchViewModule,
        "getProcedureBatchView",
    ).mockResolvedValue(null as never);
});

afterEach(() => {
    vi.restoreAllMocks();
});

describe("getProcedureStepCompletion", () => {
    describe("success", () => {
        it("returns no completion for a procedure that does not exist", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(null);

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(completion).toBeNull();
            expect(requirePermissionsMock).not.toHaveBeenCalled();
        });

        it("leaves a publication form that has no status out of the form completion", async () => {
            // Arrange

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(Object.keys(completion?.publicationFormsById ?? {})).toEqual(
                [draftFormId],
            );
        });

        it("reports no amendment decisions when the procedure has no decisions navigation", async () => {
            // Arrange

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(completion?.amendmentDecisionsById).toEqual({});
        });

        it("leaves the documents of an amendment in progress while its decision announces documentation changes none were made for", async () => {
            // Arrange
            getProcedureMock.mockResolvedValue(
                buildProcedure({
                    status: ProcedureStatus.Draft,
                    isAmendment: true,
                }) as never,
            );
            vi.spyOn(
                amendmentDecision,
                "getAmendmentDecisionByProcedureId",
            ).mockResolvedValue({ hasDocumentationChanges: true } as never);
            validateAmendmentDocumentationChangeMock.mockResolvedValue(
                failure({
                    kind: failureKind.validation,
                    messageKeyword:
                        str.procedures.errors
                            .amendmentDocumentationChangeMissing,
                }),
            );

            // Act
            const completion = await getProcedureStepCompletion(procedureId);

            // Assert
            expect(
                validateAmendmentDocumentationChangeMock,
            ).toHaveBeenCalledWith(procedureId);
            expect(completion?.documents).toBe("inProgress");
        });
    });
});
