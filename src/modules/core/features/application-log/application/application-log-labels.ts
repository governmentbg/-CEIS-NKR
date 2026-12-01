import "server-only";

import {
    type Keyword,
    str,
    type Translator,
} from "@/building-blocks/application/localization";
import {
    type ApplicationLogModuleType,
    type ApplicationLogOperationType,
    applicationLogModuleType,
    applicationLogOperationType,
    applicationLogOperationTypesByModule,
} from "@/building-blocks/application-log";
import {
    type ApplicationLogSearchScope,
    applicationLogSearchScope,
} from "../domain/application-log-search";

const moduleKeywords: Record<ApplicationLogModuleType, Keyword> = {
    [applicationLogModuleType.user]: str.core.applicationLog.modules.user,
    [applicationLogModuleType.concedent]:
        str.core.applicationLog.modules.concedent,
    [applicationLogModuleType.organization]:
        str.core.applicationLog.modules.organization,
    [applicationLogModuleType.procedure]:
        str.core.applicationLog.modules.procedure,
    [applicationLogModuleType.concession]:
        str.core.applicationLog.modules.concession,
    [applicationLogModuleType.fileAndFolder]:
        str.core.applicationLog.modules.fileAndFolder,
    [applicationLogModuleType.publicContent]:
        str.core.applicationLog.modules.publicContent,
    [applicationLogModuleType.news]: str.core.applicationLog.modules.news,
    [applicationLogModuleType.systemPage]:
        str.core.applicationLog.modules.systemPage,
    [applicationLogModuleType.procedureBatchPreliminaryControl]:
        str.core.applicationLog.modules.procedureBatchPreliminaryControl,
};

const operationKeywords: Record<ApplicationLogOperationType, Keyword> = {
    [applicationLogOperationType.logIn]:
        str.core.applicationLog.operations.logIn,
    [applicationLogOperationType.logOut]:
        str.core.applicationLog.operations.logOut,
    [applicationLogOperationType.register]:
        str.core.applicationLog.operations.register,
    [applicationLogOperationType.updateUserStatus]:
        str.core.applicationLog.operations.updateUserStatus,
    [applicationLogOperationType.createConcedent]:
        str.core.applicationLog.operations.createConcedent,
    [applicationLogOperationType.updateConcedent]:
        str.core.applicationLog.operations.updateConcedent,
    [applicationLogOperationType.updateConcedentAsAdmin]:
        str.core.applicationLog.operations.updateConcedentAsAdmin,
    [applicationLogOperationType.updateEmployeeRoles]:
        str.core.applicationLog.operations.updateEmployeeRoles,
    [applicationLogOperationType.updateEmployeeStatus]:
        str.core.applicationLog.operations.updateEmployeeStatus,
    [applicationLogOperationType.createOrganizationInvitation]:
        str.core.applicationLog.operations.createOrganizationInvitation,
    [applicationLogOperationType.cancelOrganizationInvitation]:
        str.core.applicationLog.operations.cancelOrganizationInvitation,
    [applicationLogOperationType.acceptOrganizationInvitation]:
        str.core.applicationLog.operations.acceptOrganizationInvitation,
    [applicationLogOperationType.updateOrganizationStatus]:
        str.core.applicationLog.operations.updateOrganizationStatus,
    [applicationLogOperationType.createProcedure]:
        str.core.applicationLog.operations.createProcedure,
    [applicationLogOperationType.submitProcedureForPublication]:
        str.core.applicationLog.operations.submitProcedureForPublication,
    [applicationLogOperationType.confirmProcedureGazettePublication]:
        str.core.applicationLog.operations.confirmProcedureGazettePublication,
    [applicationLogOperationType.publishProcedureWithoutGazetteIssue]:
        str.core.applicationLog.operations.publishProcedureWithoutGazetteIssue,
    [applicationLogOperationType.recordProcedureGazetteIssue]:
        str.core.applicationLog.operations.recordProcedureGazetteIssue,
    [applicationLogOperationType.createProcedureAmendment]:
        str.core.applicationLog.operations.createProcedureAmendment,
    [applicationLogOperationType.submitProcedureAmendmentForPublication]:
        str.core.applicationLog.operations
            .submitProcedureAmendmentForPublication,
    [applicationLogOperationType.discardProcedureAmendment]:
        str.core.applicationLog.operations.discardProcedureAmendment,
    [applicationLogOperationType.deleteProcedure]:
        str.core.applicationLog.operations.deleteProcedure,
    [applicationLogOperationType.createProcedureComplaint]:
        str.core.applicationLog.operations.createProcedureComplaint,
    [applicationLogOperationType.recordProcedureComplaintDecision]:
        str.core.applicationLog.operations.recordProcedureComplaintDecision,
    [applicationLogOperationType.addProcedureComplaintDecisionRulings]:
        str.core.applicationLog.operations.addProcedureComplaintDecisionRulings,
    [applicationLogOperationType.deleteProcedureComplaint]:
        str.core.applicationLog.operations.deleteProcedureComplaint,
    [applicationLogOperationType.publishProcedureComplaint]:
        str.core.applicationLog.operations.publishProcedureComplaint,
    [applicationLogOperationType.suspendProcedure]:
        str.core.applicationLog.operations.suspendProcedure,
    [applicationLogOperationType.resumeProcedureFromSuspension]:
        str.core.applicationLog.operations.resumeProcedureFromSuspension,
    [applicationLogOperationType.generateOpeningDecisionDocument]:
        str.core.applicationLog.operations.generateOpeningDecisionDocument,
    [applicationLogOperationType.signOpeningDecision]:
        str.core.applicationLog.operations.signOpeningDecision,
    [applicationLogOperationType.generateAmendmentDecisionDocument]:
        str.core.applicationLog.operations.generateAmendmentDecisionDocument,
    [applicationLogOperationType.signAmendmentDecision]:
        str.core.applicationLog.operations.signAmendmentDecision,
    [applicationLogOperationType.createTerminationDecision]:
        str.core.applicationLog.operations.createTerminationDecision,
    [applicationLogOperationType.generateTerminationDecisionDocument]:
        str.core.applicationLog.operations.generateTerminationDecisionDocument,
    [applicationLogOperationType.signTerminationDecision]:
        str.core.applicationLog.operations.signTerminationDecision,
    [applicationLogOperationType.deleteTerminationDecision]:
        str.core.applicationLog.operations.deleteTerminationDecision,
    [applicationLogOperationType.createSelectionDecision]:
        str.core.applicationLog.operations.createSelectionDecision,
    [applicationLogOperationType.generateSelectionDecisionDocument]:
        str.core.applicationLog.operations.generateSelectionDecisionDocument,
    [applicationLogOperationType.signSelectionDecision]:
        str.core.applicationLog.operations.signSelectionDecision,
    [applicationLogOperationType.deleteSelectionDecision]:
        str.core.applicationLog.operations.deleteSelectionDecision,
    [applicationLogOperationType.createSecondRankSelectionDecision]:
        str.core.applicationLog.operations.createSecondRankSelectionDecision,
    [applicationLogOperationType.generateSecondRankSelectionDecisionDocument]:
        str.core.applicationLog.operations
            .generateSecondRankSelectionDecisionDocument,
    [applicationLogOperationType.signSecondRankSelectionDecision]:
        str.core.applicationLog.operations.signSecondRankSelectionDecision,
    [applicationLogOperationType.deleteSecondRankSelectionDecision]:
        str.core.applicationLog.operations.deleteSecondRankSelectionDecision,
    [applicationLogOperationType.terminateProcedure]:
        str.core.applicationLog.operations.terminateProcedure,
    [applicationLogOperationType.completeProcedure]:
        str.core.applicationLog.operations.completeProcedure,
    [applicationLogOperationType.attachProcedureBatchClosingDocument]:
        str.core.applicationLog.operations.attachProcedureBatchClosingDocument,
    [applicationLogOperationType.saveProcedureBatchClosingReport]:
        str.core.applicationLog.operations.saveProcedureBatchClosingReport,
    [applicationLogOperationType.closeProcedureBatch]:
        str.core.applicationLog.operations.closeProcedureBatch,
    [applicationLogOperationType.migratedProcedureBasicDataEnriched]:
        str.core.applicationLog.operations.migratedProcedureBasicDataEnriched,
    [applicationLogOperationType.createConcession]:
        str.core.applicationLog.operations.createConcession,
    [applicationLogOperationType.submitConcessionForPublication]:
        str.core.applicationLog.operations.submitConcessionForPublication,
    [applicationLogOperationType.confirmConcessionGazettePublication]:
        str.core.applicationLog.operations.confirmConcessionGazettePublication,
    [applicationLogOperationType.publishConcessionWithoutGazetteIssue]:
        str.core.applicationLog.operations.publishConcessionWithoutGazetteIssue,
    [applicationLogOperationType.recordConcessionGazetteIssue]:
        str.core.applicationLog.operations.recordConcessionGazetteIssue,
    [applicationLogOperationType.withdrawConcessionPublication]:
        str.core.applicationLog.operations.withdrawConcessionPublication,
    [applicationLogOperationType.terminateConcession]:
        str.core.applicationLog.operations.terminateConcession,
    [applicationLogOperationType.createConcessionAmendment]:
        str.core.applicationLog.operations.createConcessionAmendment,
    [applicationLogOperationType.discardConcessionAmendment]:
        str.core.applicationLog.operations.discardConcessionAmendment,
    [applicationLogOperationType.deleteConcession]:
        str.core.applicationLog.operations.deleteConcession,
    [applicationLogOperationType.submitConcessionAmendmentForPublication]:
        str.core.applicationLog.operations
            .submitConcessionAmendmentForPublication,
    [applicationLogOperationType.applyConcessionAmendment]:
        str.core.applicationLog.operations.applyConcessionAmendment,
    [applicationLogOperationType.createConcessionAmendmentNotice]:
        str.core.applicationLog.operations.createConcessionAmendmentNotice,
    [applicationLogOperationType.deleteConcessionAmendmentNotice]:
        str.core.applicationLog.operations.deleteConcessionAmendmentNotice,
    [applicationLogOperationType.createConcessionLotFormAmendment]:
        str.core.applicationLog.operations.createConcessionLotFormAmendment,
    [applicationLogOperationType.deleteConcessionLotFormAmendment]:
        str.core.applicationLog.operations.deleteConcessionLotFormAmendment,
    [applicationLogOperationType.createConcessionEnrichmentWorkingCopy]:
        str.core.applicationLog.operations
            .createConcessionEnrichmentWorkingCopy,
    [applicationLogOperationType.deleteConcessionAwardNotice]:
        str.core.applicationLog.operations.deleteConcessionAwardNotice,
    [applicationLogOperationType.deleteProcedureOpeningNotice]:
        str.core.applicationLog.operations.deleteProcedureOpeningNotice,
    [applicationLogOperationType.withdrawHeldConcessionPublications]:
        str.core.applicationLog.operations.withdrawHeldConcessionPublications,
    [applicationLogOperationType.createConcessionTerminationInfo]:
        str.core.applicationLog.operations.createConcessionTerminationInfo,
    [applicationLogOperationType.generateConcessionTerminationInfoDocument]:
        str.core.applicationLog.operations
            .generateConcessionTerminationInfoDocument,
    [applicationLogOperationType.attachConcessionTerminationInfoSignedDocument]:
        str.core.applicationLog.operations
            .attachConcessionTerminationInfoSignedDocument,
    [applicationLogOperationType.removeConcessionTerminationInfoSignedDocument]:
        str.core.applicationLog.operations
            .removeConcessionTerminationInfoSignedDocument,
    [applicationLogOperationType.publishConcessionTerminationInfo]:
        str.core.applicationLog.operations.publishConcessionTerminationInfo,
    [applicationLogOperationType.deleteConcessionTerminationInfo]:
        str.core.applicationLog.operations.deleteConcessionTerminationInfo,
    [applicationLogOperationType.migratedConcessionBasicDataEnriched]:
        str.core.applicationLog.operations.migratedConcessionBasicDataEnriched,
    [applicationLogOperationType.createFolder]:
        str.core.applicationLog.operations.createFolder,
    [applicationLogOperationType.renameFolder]:
        str.core.applicationLog.operations.renameFolder,
    [applicationLogOperationType.deleteFolder]:
        str.core.applicationLog.operations.deleteFolder,
    [applicationLogOperationType.changeFolderVisibility]:
        str.core.applicationLog.operations.changeFolderVisibility,
    [applicationLogOperationType.updateFolderAccess]:
        str.core.applicationLog.operations.updateFolderAccess,
    [applicationLogOperationType.createFileEntry]:
        str.core.applicationLog.operations.createFileEntry,
    [applicationLogOperationType.renameFileEntry]:
        str.core.applicationLog.operations.renameFileEntry,
    [applicationLogOperationType.deleteFileEntry]:
        str.core.applicationLog.operations.deleteFileEntry,
    [applicationLogOperationType.changeFileVisibility]:
        str.core.applicationLog.operations.changeFileVisibility,
    [applicationLogOperationType.createPublicContentItem]:
        str.core.applicationLog.operations.createPublicContentItem,
    [applicationLogOperationType.updatePublicContentItem]:
        str.core.applicationLog.operations.updatePublicContentItem,
    [applicationLogOperationType.deletePublicContentItem]:
        str.core.applicationLog.operations.deletePublicContentItem,
    [applicationLogOperationType.updatePublicContentItemVisibility]:
        str.core.applicationLog.operations.updatePublicContentItemVisibility,
    [applicationLogOperationType.createNewsArticle]:
        str.core.applicationLog.operations.createNewsArticle,
    [applicationLogOperationType.updateNewsArticle]:
        str.core.applicationLog.operations.updateNewsArticle,
    [applicationLogOperationType.deleteNewsArticle]:
        str.core.applicationLog.operations.deleteNewsArticle,
    [applicationLogOperationType.changeNewsArticleVisibility]:
        str.core.applicationLog.operations.changeNewsArticleVisibility,
    [applicationLogOperationType.updateSystemPage]:
        str.core.applicationLog.operations.updateSystemPage,
    [applicationLogOperationType.createProcedureBatchPreliminaryControl]:
        str.core.applicationLog.operations
            .createProcedureBatchPreliminaryControl,
    [applicationLogOperationType.renameProcedureBatchPreliminaryControl]:
        str.core.applicationLog.operations
            .renameProcedureBatchPreliminaryControl,
    [applicationLogOperationType.deleteProcedureBatchPreliminaryControl]:
        str.core.applicationLog.operations
            .deleteProcedureBatchPreliminaryControl,
    [applicationLogOperationType.generateProcedureBatchPreliminaryControlDocument]:
        str.core.applicationLog.operations
            .generateProcedureBatchPreliminaryControlDocument,
};

const searchScopeKeywords: Record<ApplicationLogSearchScope, Keyword> = {
    [applicationLogSearchScope.user]: str.core.applicationLog.scopes.user,
    [applicationLogSearchScope.context]: str.core.applicationLog.scopes.context,
    [applicationLogSearchScope.ipAddress]:
        str.core.applicationLog.scopes.ipAddress,
};

export type ApplicationLogFilterOption = {
    readonly value: string;
    readonly label: string;
};

export type ApplicationLogFilterOptionGroup = {
    readonly id: string;
    readonly label: string;
    readonly options: readonly ApplicationLogFilterOption[];
};

type ApplicationLogModuleOption = {
    readonly value: ApplicationLogModuleType;
    readonly label: string;
};

/**
 * Renders a log entry's context as `key: value` pairs. The keys are system
 * identifiers chosen by the operation that wrote the entry, not interface copy,
 * so they are shown verbatim rather than translated.
 */
export function formatApplicationLogContext(
    context: Readonly<Record<string, unknown>> | null,
): string {
    if (!context) {
        return "";
    }

    return Object.entries(context)
        .map(([key, value]) => `${key}: ${formatContextValue(value)}`)
        .join("; ");
}

function formatContextValue(value: unknown): string {
    if (value === null || value === undefined) {
        return "";
    }

    return typeof value === "object" ? JSON.stringify(value) : String(value);
}

export function translateModuleType(
    moduleType: ApplicationLogModuleType,
    t: Translator,
): string {
    return t(moduleKeywords[moduleType]);
}

export function translateOperationType(
    operationType: ApplicationLogOperationType,
    t: Translator,
): string {
    return t(operationKeywords[operationType]);
}

export function buildModuleOptions(
    t: Translator,
): readonly ApplicationLogModuleOption[] {
    return Object.values(applicationLogModuleType)
        .map((moduleType) => ({
            value: moduleType,
            label: translateModuleType(moduleType, t),
        }))
        .sort((first, second) => first.label.localeCompare(second.label));
}

/**
 * Actions selectable for the chosen module, so the two filters can never be
 * combined into a pair that no entry could ever match. Without a chosen module
 * every action is selectable, grouped under its module so an action name stays
 * attributable while the whole list is shown.
 */
export function buildOperationOptions(
    moduleType: ApplicationLogModuleType | undefined,
    t: Translator,
): readonly (ApplicationLogFilterOption | ApplicationLogFilterOptionGroup)[] {
    if (moduleType) {
        return buildModuleOperationOptions(moduleType, t);
    }

    return buildModuleOptions(t).map((module) => ({
        id: module.value,
        label: module.label,
        options: buildModuleOperationOptions(module.value, t),
    }));
}

function buildModuleOperationOptions(
    moduleType: ApplicationLogModuleType,
    t: Translator,
): readonly ApplicationLogFilterOption[] {
    return applicationLogOperationTypesByModule[moduleType]
        .map((operationType) => ({
            value: operationType,
            label: translateOperationType(operationType, t),
        }))
        .sort((first, second) => first.label.localeCompare(second.label));
}

export function buildSearchScopeOptions(
    t: Translator,
): readonly ApplicationLogFilterOption[] {
    return Object.values(applicationLogSearchScope).map((scope) => ({
        value: scope,
        label: t(searchScopeKeywords[scope]),
    }));
}
