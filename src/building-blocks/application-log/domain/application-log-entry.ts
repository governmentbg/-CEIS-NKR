import { createUuid } from "../../domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "../../domain/result";
import { validation } from "../../domain/validation";

export const applicationLogModuleType = {
    user: "User",
    concedent: "Concedent",
    organization: "Organization",
    procedure: "Procedure",
    concession: "Concession",
    fileAndFolder: "FileAndFolder",
    publicContent: "PublicContent",
    news: "News",
    systemPage: "SystemPage",
    procedureBatchPreliminaryControl: "ProcedureBatchPreliminaryControl",
} as const;

export type ApplicationLogModuleType =
    (typeof applicationLogModuleType)[keyof typeof applicationLogModuleType];

export const applicationLogOperationType = {
    logIn: "LogIn",
    logOut: "LogOut",
    register: "Register",
    updateUserStatus: "UpdateUserStatus",
    createConcedent: "CreateConcedent",
    updateConcedent: "UpdateConcedent",
    updateConcedentAsAdmin: "UpdateConcedentAsAdmin",
    updateEmployeeRoles: "UpdateEmployeeRoles",
    updateEmployeeStatus: "UpdateEmployeeStatus",
    createOrganizationInvitation: "CreateOrganizationInvitation",
    cancelOrganizationInvitation: "CancelOrganizationInvitation",
    acceptOrganizationInvitation: "AcceptOrganizationInvitation",
    updateOrganizationStatus: "UpdateOrganizationStatus",
    createProcedure: "CreateProcedure",
    submitProcedureForPublication: "SubmitProcedureForPublication",
    confirmProcedureGazettePublication: "ConfirmProcedureGazettePublication",
    publishProcedureWithoutGazetteIssue: "PublishProcedureWithoutGazetteIssue",
    recordProcedureGazetteIssue: "RecordProcedureGazetteIssue",
    createProcedureAmendment: "CreateProcedureAmendment",
    submitProcedureAmendmentForPublication:
        "SubmitProcedureAmendmentForPublication",
    discardProcedureAmendment: "DiscardProcedureAmendment",
    deleteProcedure: "DeleteProcedure",
    deleteProcedureOpeningNotice: "DeleteProcedureOpeningNotice",
    createProcedureComplaint: "CreateProcedureComplaint",
    recordProcedureComplaintDecision: "RecordProcedureComplaintDecision",
    addProcedureComplaintDecisionRulings:
        "AddProcedureComplaintDecisionRulings",
    deleteProcedureComplaint: "DeleteProcedureComplaint",
    publishProcedureComplaint: "PublishProcedureComplaint",
    suspendProcedure: "SuspendProcedure",
    resumeProcedureFromSuspension: "ResumeProcedureFromSuspension",
    generateOpeningDecisionDocument: "GenerateOpeningDecisionDocument",
    signOpeningDecision: "SignOpeningDecision",
    generateAmendmentDecisionDocument: "GenerateAmendmentDecisionDocument",
    signAmendmentDecision: "SignAmendmentDecision",
    createTerminationDecision: "CreateTerminationDecision",
    generateTerminationDecisionDocument: "GenerateTerminationDecisionDocument",
    signTerminationDecision: "SignTerminationDecision",
    deleteTerminationDecision: "DeleteTerminationDecision",
    createSelectionDecision: "CreateSelectionDecision",
    generateSelectionDecisionDocument: "GenerateSelectionDecisionDocument",
    signSelectionDecision: "SignSelectionDecision",
    deleteSelectionDecision: "DeleteSelectionDecision",
    createSecondRankSelectionDecision: "CreateSecondRankSelectionDecision",
    generateSecondRankSelectionDecisionDocument:
        "GenerateSecondRankSelectionDecisionDocument",
    signSecondRankSelectionDecision: "SignSecondRankSelectionDecision",
    deleteSecondRankSelectionDecision: "DeleteSecondRankSelectionDecision",
    terminateProcedure: "TerminateProcedure",
    completeProcedure: "CompleteProcedure",
    attachProcedureBatchClosingDocument: "AttachProcedureBatchClosingDocument",
    saveProcedureBatchClosingReport: "SaveProcedureBatchClosingReport",
    closeProcedureBatch: "CloseProcedureBatch",
    migratedProcedureBasicDataEnriched: "MigratedProcedureBasicDataEnriched",
    createConcession: "CreateConcession",
    submitConcessionForPublication: "SubmitConcessionForPublication",
    confirmConcessionGazettePublication: "ConfirmConcessionGazettePublication",
    publishConcessionWithoutGazetteIssue:
        "PublishConcessionWithoutGazetteIssue",
    recordConcessionGazetteIssue: "RecordConcessionGazetteIssue",
    withdrawConcessionPublication: "WithdrawConcessionPublication",
    terminateConcession: "TerminateConcession",
    createConcessionAmendment: "CreateConcessionAmendment",
    discardConcessionAmendment: "DiscardConcessionAmendment",
    deleteConcession: "DeleteConcession",
    submitConcessionAmendmentForPublication:
        "SubmitConcessionAmendmentForPublication",
    applyConcessionAmendment: "ApplyConcessionAmendment",
    createConcessionAmendmentNotice: "CreateConcessionAmendmentNotice",
    deleteConcessionAmendmentNotice: "DeleteConcessionAmendmentNotice",
    createConcessionLotFormAmendment: "CreateConcessionLotFormAmendment",
    deleteConcessionLotFormAmendment: "DeleteConcessionLotFormAmendment",
    createConcessionEnrichmentWorkingCopy:
        "CreateConcessionEnrichmentWorkingCopy",
    deleteConcessionAwardNotice: "DeleteConcessionAwardNotice",
    withdrawHeldConcessionPublications: "WithdrawHeldConcessionPublications",
    createConcessionTerminationInfo: "CreateConcessionTerminationInfo",
    generateConcessionTerminationInfoDocument:
        "GenerateConcessionTerminationInfoDocument",
    attachConcessionTerminationInfoSignedDocument:
        "AttachConcessionTerminationInfoSignedDocument",
    removeConcessionTerminationInfoSignedDocument:
        "RemoveConcessionTerminationInfoSignedDocument",
    publishConcessionTerminationInfo: "PublishConcessionTerminationInfo",
    deleteConcessionTerminationInfo: "DeleteConcessionTerminationInfo",
    migratedConcessionBasicDataEnriched: "MigratedConcessionBasicDataEnriched",
    createFolder: "CreateFolder",
    renameFolder: "RenameFolder",
    deleteFolder: "DeleteFolder",
    changeFolderVisibility: "ChangeFolderVisibility",
    updateFolderAccess: "UpdateFolderAccess",
    createFileEntry: "CreateFileEntry",
    renameFileEntry: "RenameFileEntry",
    deleteFileEntry: "DeleteFileEntry",
    changeFileVisibility: "ChangeFileVisibility",
    createPublicContentItem: "CreatePublicContentItem",
    updatePublicContentItem: "UpdatePublicContentItem",
    deletePublicContentItem: "DeletePublicContentItem",
    updatePublicContentItemVisibility: "UpdatePublicContentItemVisibility",
    createNewsArticle: "CreateNewsArticle",
    updateNewsArticle: "UpdateNewsArticle",
    deleteNewsArticle: "DeleteNewsArticle",
    changeNewsArticleVisibility: "ChangeNewsArticleVisibility",
    updateSystemPage: "UpdateSystemPage",
    createProcedureBatchPreliminaryControl:
        "CreateProcedureBatchPreliminaryControl",
    renameProcedureBatchPreliminaryControl:
        "RenameProcedureBatchPreliminaryControl",
    deleteProcedureBatchPreliminaryControl:
        "DeleteProcedureBatchPreliminaryControl",
    generateProcedureBatchPreliminaryControlDocument:
        "GenerateProcedureBatchPreliminaryControlDocument",
} as const;

export type ApplicationLogOperationType =
    (typeof applicationLogOperationType)[keyof typeof applicationLogOperationType];

export const applicationLogOperationTypesByModule: Record<
    ApplicationLogModuleType,
    readonly ApplicationLogOperationType[]
> = {
    [applicationLogModuleType.user]: [
        applicationLogOperationType.logIn,
        applicationLogOperationType.logOut,
        applicationLogOperationType.register,
        applicationLogOperationType.updateUserStatus,
    ],
    [applicationLogModuleType.concedent]: [
        applicationLogOperationType.createConcedent,
        applicationLogOperationType.updateConcedent,
        applicationLogOperationType.updateConcedentAsAdmin,
    ],
    [applicationLogModuleType.organization]: [
        applicationLogOperationType.updateEmployeeRoles,
        applicationLogOperationType.updateEmployeeStatus,
        applicationLogOperationType.createOrganizationInvitation,
        applicationLogOperationType.cancelOrganizationInvitation,
        applicationLogOperationType.acceptOrganizationInvitation,
        applicationLogOperationType.updateOrganizationStatus,
    ],
    [applicationLogModuleType.procedure]: [
        applicationLogOperationType.createProcedure,
        applicationLogOperationType.submitProcedureForPublication,
        applicationLogOperationType.confirmProcedureGazettePublication,
        applicationLogOperationType.publishProcedureWithoutGazetteIssue,
        applicationLogOperationType.recordProcedureGazetteIssue,
        applicationLogOperationType.createProcedureAmendment,
        applicationLogOperationType.submitProcedureAmendmentForPublication,
        applicationLogOperationType.discardProcedureAmendment,
        applicationLogOperationType.deleteProcedure,
        applicationLogOperationType.deleteProcedureOpeningNotice,
        applicationLogOperationType.createProcedureComplaint,
        applicationLogOperationType.recordProcedureComplaintDecision,
        applicationLogOperationType.addProcedureComplaintDecisionRulings,
        applicationLogOperationType.deleteProcedureComplaint,
        applicationLogOperationType.publishProcedureComplaint,
        applicationLogOperationType.suspendProcedure,
        applicationLogOperationType.resumeProcedureFromSuspension,
        applicationLogOperationType.generateOpeningDecisionDocument,
        applicationLogOperationType.signOpeningDecision,
        applicationLogOperationType.generateAmendmentDecisionDocument,
        applicationLogOperationType.signAmendmentDecision,
        applicationLogOperationType.createTerminationDecision,
        applicationLogOperationType.generateTerminationDecisionDocument,
        applicationLogOperationType.signTerminationDecision,
        applicationLogOperationType.deleteTerminationDecision,
        applicationLogOperationType.createSelectionDecision,
        applicationLogOperationType.generateSelectionDecisionDocument,
        applicationLogOperationType.signSelectionDecision,
        applicationLogOperationType.deleteSelectionDecision,
        applicationLogOperationType.createSecondRankSelectionDecision,
        applicationLogOperationType.generateSecondRankSelectionDecisionDocument,
        applicationLogOperationType.signSecondRankSelectionDecision,
        applicationLogOperationType.deleteSecondRankSelectionDecision,
        applicationLogOperationType.terminateProcedure,
        applicationLogOperationType.completeProcedure,
        applicationLogOperationType.attachProcedureBatchClosingDocument,
        applicationLogOperationType.saveProcedureBatchClosingReport,
        applicationLogOperationType.closeProcedureBatch,
        applicationLogOperationType.migratedProcedureBasicDataEnriched,
    ],
    [applicationLogModuleType.concession]: [
        applicationLogOperationType.createConcession,
        applicationLogOperationType.submitConcessionForPublication,
        applicationLogOperationType.confirmConcessionGazettePublication,
        applicationLogOperationType.publishConcessionWithoutGazetteIssue,
        applicationLogOperationType.recordConcessionGazetteIssue,
        applicationLogOperationType.withdrawConcessionPublication,
        applicationLogOperationType.terminateConcession,
        applicationLogOperationType.createConcessionAmendment,
        applicationLogOperationType.discardConcessionAmendment,
        applicationLogOperationType.deleteConcession,
        applicationLogOperationType.submitConcessionAmendmentForPublication,
        applicationLogOperationType.applyConcessionAmendment,
        applicationLogOperationType.createConcessionAmendmentNotice,
        applicationLogOperationType.deleteConcessionAmendmentNotice,
        applicationLogOperationType.createConcessionLotFormAmendment,
        applicationLogOperationType.deleteConcessionLotFormAmendment,
        applicationLogOperationType.createConcessionEnrichmentWorkingCopy,
        applicationLogOperationType.deleteConcessionAwardNotice,
        applicationLogOperationType.withdrawHeldConcessionPublications,
        applicationLogOperationType.createConcessionTerminationInfo,
        applicationLogOperationType.generateConcessionTerminationInfoDocument,
        applicationLogOperationType.attachConcessionTerminationInfoSignedDocument,
        applicationLogOperationType.removeConcessionTerminationInfoSignedDocument,
        applicationLogOperationType.publishConcessionTerminationInfo,
        applicationLogOperationType.deleteConcessionTerminationInfo,
        applicationLogOperationType.migratedConcessionBasicDataEnriched,
    ],
    [applicationLogModuleType.fileAndFolder]: [
        applicationLogOperationType.createFolder,
        applicationLogOperationType.renameFolder,
        applicationLogOperationType.deleteFolder,
        applicationLogOperationType.changeFolderVisibility,
        applicationLogOperationType.updateFolderAccess,
        applicationLogOperationType.createFileEntry,
        applicationLogOperationType.renameFileEntry,
        applicationLogOperationType.deleteFileEntry,
        applicationLogOperationType.changeFileVisibility,
    ],
    [applicationLogModuleType.publicContent]: [
        applicationLogOperationType.createPublicContentItem,
        applicationLogOperationType.updatePublicContentItem,
        applicationLogOperationType.deletePublicContentItem,
        applicationLogOperationType.updatePublicContentItemVisibility,
    ],
    [applicationLogModuleType.news]: [
        applicationLogOperationType.createNewsArticle,
        applicationLogOperationType.updateNewsArticle,
        applicationLogOperationType.deleteNewsArticle,
        applicationLogOperationType.changeNewsArticleVisibility,
    ],
    [applicationLogModuleType.systemPage]: [
        applicationLogOperationType.updateSystemPage,
    ],
    [applicationLogModuleType.procedureBatchPreliminaryControl]: [
        applicationLogOperationType.createProcedureBatchPreliminaryControl,
        applicationLogOperationType.renameProcedureBatchPreliminaryControl,
        applicationLogOperationType.deleteProcedureBatchPreliminaryControl,
        applicationLogOperationType.generateProcedureBatchPreliminaryControlDocument,
    ],
};

export type ApplicationLogContext = Record<string, unknown>;

export interface ApplicationLogEntry {
    readonly id: string;
    readonly moduleType: ApplicationLogModuleType;
    readonly operationType: ApplicationLogOperationType;
    readonly createdByUserId: string;
    readonly context: ApplicationLogContext | null;
    readonly ipAddress: string | null;
}

export interface CreateApplicationLogEntryInput {
    readonly moduleType: ApplicationLogModuleType;
    readonly operationType: ApplicationLogOperationType;
    readonly createdByUserId: string;
    readonly context?: ApplicationLogContext | null;
    readonly ipAddress?: string | null;
}

const invalidApplicationLogEntryKeyword = "str_core_application_log_invalid";

export function createApplicationLogEntry(
    input: CreateApplicationLogEntryInput,
): Result<ApplicationLogEntry> {
    const createdByUserId = input.createdByUserId.trim();
    const ipAddress = input.ipAddress?.trim() || null;
    const context = input.context ?? null;
    const issues = [
        ...validation.validateUuId({
            path: ["createdByUserId"],
            value: createdByUserId,
            isRequired: true,
        }),
        ...validateModuleType(input.moduleType),
        ...validateOperationType(input.operationType),
        ...validateOperationBelongsToModule(
            input.moduleType,
            input.operationType,
        ),
    ];

    if (issues.length > 0) {
        return failure({
            kind: failureKind.validation,
            messageKeyword: invalidApplicationLogEntryKeyword,
            issues,
        });
    }

    return success({
        id: createUuid(),
        moduleType: input.moduleType,
        operationType: input.operationType,
        createdByUserId,
        context,
        ipAddress,
    });
}

function validateModuleType(
    moduleType: ApplicationLogModuleType,
): readonly ValidationIssue[] {
    if (!isKnownModuleType(moduleType)) {
        return [
            {
                path: ["moduleType"],
                messageKeyword: invalidApplicationLogEntryKeyword,
            },
        ];
    }

    return [];
}

function validateOperationType(
    operationType: ApplicationLogOperationType,
): readonly ValidationIssue[] {
    if (!isKnownOperationType(operationType)) {
        return [
            {
                path: ["operationType"],
                messageKeyword: invalidApplicationLogEntryKeyword,
            },
        ];
    }

    return [];
}

function validateOperationBelongsToModule(
    moduleType: ApplicationLogModuleType,
    operationType: ApplicationLogOperationType,
): readonly ValidationIssue[] {
    if (
        !isKnownModuleType(moduleType) ||
        !isKnownOperationType(operationType)
    ) {
        return [];
    }

    if (
        !applicationLogOperationTypesByModule[moduleType].includes(
            operationType,
        )
    ) {
        return [
            {
                path: ["operationType"],
                messageKeyword: invalidApplicationLogEntryKeyword,
            },
        ];
    }

    return [];
}

function isKnownModuleType(value: string): value is ApplicationLogModuleType {
    return Object.values(applicationLogModuleType).includes(
        value as ApplicationLogModuleType,
    );
}

function isKnownOperationType(
    value: string,
): value is ApplicationLogOperationType {
    return Object.values(applicationLogOperationType).includes(
        value as ApplicationLogOperationType,
    );
}
