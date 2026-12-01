import { str } from "../application/localization/keywords";

export const keywords = {
    migratedRecord: {
        errors: {
            notAwaitingEnrichment:
                str.common.migratedRecord.errors.notAwaitingEnrichment,
            awaitingEnrichment:
                str.common.migratedRecord.errors.awaitingEnrichment,
            enrichmentRequiresWorkingCopy:
                str.common.migratedRecord.errors.enrichmentRequiresWorkingCopy,
            workingCopyNotAvailable:
                str.common.migratedRecord.errors.workingCopyNotAvailable,
            workingCopyNotDiscardable:
                str.common.migratedRecord.errors.workingCopyNotDiscardable,
        },
    },
    organization: {
        notConcedent: str.core.concedents.errors.organizationNotConcedent,
    },
    invitation: {
        notAcceptable: str.core.invitations.errors.invitationUnavailable,
        notCancellable: str.core.invitations.errors.invitationNotCancellable,
    },
    contentLibrary: {
        errors: {
            systemFolderAccessCannotBeUpdated:
                str.contentLibrary.errors.systemFolderAccessCannotBeUpdated,
            folderAccessAlreadyGranted:
                str.contentLibrary.errors.folderAccessAlreadyGranted,
            folderAccessNotFound:
                str.contentLibrary.errors.folderAccessNotFound,
            folderAlreadyIsConcedentRoot:
                str.contentLibrary.errors.folderAlreadyIsConcedentRoot,
            folderIsNotConcedentRoot:
                str.contentLibrary.errors.folderIsNotConcedentRoot,
            systemFolderVisibilityCannotBeChanged:
                str.contentLibrary.errors.systemFolderVisibilityCannotBeChanged,
            systemFolderCannotBeDeleted:
                str.contentLibrary.errors.systemFolderCannotBeDeleted,
            externalLinkTypeMismatch:
                str.contentLibrary.errors.externalLinkTypeMismatch,
            internalLinkTypeMismatch:
                str.contentLibrary.errors.internalLinkTypeMismatch,
        },
    },
    preliminaryControl: {
        errors: {
            invalidDocumentState:
                str.preliminaryControl.errors.invalidDocumentState,
        },
    },
    publicationForms: {
        errors: {
            notFound: str.publicationForms.errors.notFound,
            unknownForm: str.publicationForms.errors.unknownForm,
            invalid: str.publicationForms.errors.invalid,
            notEditable: str.publicationForms.errors.notEditable,
            submissionInFlight: str.publicationForms.errors.submissionInFlight,
            invalidStatusTransition:
                str.publicationForms.errors.invalidStatusTransition,
            validationServiceError:
                str.publicationForms.errors.validationServiceError,
            exportServiceError: str.publicationForms.errors.exportServiceError,
            exportedDocumentAlreadyAttached:
                str.publicationForms.errors.exportedDocumentAlreadyAttached,
            publishedNoticeUnavailable:
                str.publicationForms.errors.publishedNoticeUnavailable,
            publishedNoticeDocumentSuperseded:
                str.publicationForms.errors.publishedNoticeDocumentSuperseded,
            internalOnly: str.publicationForms.errors.internalOnly,
            corrigendumSourceNotPublished:
                str.publicationForms.errors.corrigendumSourceNotPublished,
        },
    },
    procedures: {
        errors: {
            notFound: str.procedures.errors.notFound,
            forbidden: str.procedures.errors.forbidden,
            notInDraftStatus: str.procedures.errors.notInDraftStatus,
            invalidStatusTransition:
                str.procedures.errors.invalidStatusTransition,
            invalidSubjectTypeCombination:
                str.procedures.errors.invalidSubjectTypeCombination,
            socialSpecificRequiresSocialAnnex3:
                str.procedures.errors.socialSpecificRequiresSocialAnnex3,
            awardCriteriaWeightsMustSum100:
                str.procedures.errors.awardCriteriaWeightsMustSum100,
            submissionDeadlineMustBeFuture:
                str.procedures.errors.submissionDeadlineMustBeFuture,
            settlementNotInMunicipality:
                str.procedures.errors.settlementNotInMunicipality,
            announcementTypeNotAllowedForThreshold:
                str.procedures.errors.announcementTypeNotAllowedForThreshold,
            entryConditionsMustBeEmpty:
                str.procedures.errors.entryConditionsMustBeEmpty,
            openingDecisionNotEditable:
                str.procedures.errors.openingDecisionNotEditable,
            openingDecisionNotApproved:
                str.procedures.errors.openingDecisionNotApproved,
            openingDecisionNotReadyForApproval:
                str.procedures.errors.openingDecisionNotReadyForApproval,
            preliminaryControlNotAllowedBelowThreshold:
                str.procedures.errors
                    .preliminaryControlNotAllowedBelowThreshold,
            openingDecisionSigned: str.procedures.errors.openingDecisionSigned,
            openingDecisionNotSigned:
                str.procedures.errors.openingDecisionNotSigned,
            openingDecisionCannotBeSigned:
                str.procedures.errors.openingDecisionCannotBeSigned,
            signatoryNameTooFewWords:
                str.procedures.errors.signatoryNameTooFewWords,
            decisionDateMustNotBeInFuture:
                str.procedures.errors.decisionDateMustNotBeInFuture,
            approvalActDateMustNotBeInFuture:
                str.procedures.errors.approvalActDateMustNotBeInFuture,
            publicationFormNotReadyToSubmit:
                str.procedures.errors.publicationFormNotReadyToSubmit,
            publicationNumberGrantorTypeUnsupported:
                str.procedures.errors.publicationNumberGrantorTypeUnsupported,
            publicationNumberSubjectTypeUnsupported:
                str.procedures.errors.publicationNumberSubjectTypeUnsupported,
            publicationNumberSequenceMissing:
                str.procedures.errors.publicationNumberSequenceMissing,
            batchNotOpen: str.procedures.errors.batchNotOpen,
            batchNotClosable: str.procedures.errors.batchNotClosable,
            batchClosingDocumentRequired:
                str.procedures.errors.batchClosingDocumentRequired,
            batchClosingReminderNotDue:
                str.procedures.errors.batchClosingReminderNotDue,
            closingReportIncomplete:
                str.procedures.errors.closingReportIncomplete,
            closingReportSubmitted:
                str.procedures.errors.closingReportSubmitted,
            procedureDocumentDeleted:
                str.procedures.errors.procedureDocumentDeleted,
            procedureDocumentAlreadyDeleted:
                str.procedures.errors.procedureDocumentAlreadyDeleted,
            procedureDocumentEntryNotFound:
                str.procedures.errors.procedureDocumentEntryNotFound,
            amendmentRequiresLiveProcedure:
                str.procedures.errors.amendmentRequiresLiveProcedure,
            procedureDocumentsChangeRequiresAmendment:
                str.procedures.errors.procedureDocumentsChangeRequiresAmendment,
            amendmentCannotGoLive: str.procedures.errors.amendmentCannotGoLive,
            subjectLockedByOpeningNotice:
                str.procedures.errors.subjectLockedByOpeningNotice,
            notAnAmendment: str.procedures.errors.notAnAmendment,
            amendmentDiscardRequiresDraft:
                str.procedures.errors.amendmentDiscardRequiresDraft,
            amendmentCannotBeDeleted:
                str.procedures.errors.amendmentCannotBeDeleted,
            amendmentDecisionNotEditable:
                str.procedures.errors.amendmentDecisionNotEditable,
            amendmentDecisionNotReadyForDownload:
                str.procedures.errors.amendmentDecisionNotReadyForDownload,
            amendmentDecisionCannotBeSigned:
                str.procedures.errors.amendmentDecisionCannotBeSigned,
            amendmentDecisionNotSigned:
                str.procedures.errors.amendmentDecisionNotSigned,
            legalBasisCorrectionRequired:
                str.procedures.errors.legalBasisCorrectionRequired,
            documentationChangesRequired:
                str.procedures.errors.documentationChangesRequired,
            terminationDecisionNotEditable:
                str.procedures.errors.terminationDecisionNotEditable,
            terminationDecisionNotApproved:
                str.procedures.errors.terminationDecisionNotApproved,
            terminationDecisionNotReadyForApproval:
                str.procedures.errors.terminationDecisionNotReadyForApproval,
            terminationDecisionSigned:
                str.procedures.errors.terminationDecisionSigned,
            terminationDecisionNotDeletable:
                str.procedures.errors.terminationDecisionNotDeletable,
            terminationDecisionNotSigned:
                str.procedures.errors.terminationDecisionNotSigned,
            terminationDecisionCannotBeSigned:
                str.procedures.errors.terminationDecisionCannotBeSigned,
            terminationDecisionAlreadyExists:
                str.procedures.errors.terminationDecisionAlreadyExists,
            terminationDecisionNotFound:
                str.procedures.errors.terminationDecisionNotFound,
            terminationLegalBasisNotAvailable:
                str.procedures.errors.terminationLegalBasisNotAvailable,
            terminationNewProcedureDataMustBeEmpty:
                str.procedures.errors.terminationNewProcedureDataMustBeEmpty,
            terminationRepeatProcedureDataMustBeEmpty:
                str.procedures.errors.terminationRepeatProcedureDataMustBeEmpty,
            terminationContractEntryConditionsMustBeEmpty:
                str.procedures.errors
                    .terminationContractEntryConditionsMustBeEmpty,
            terminationChangesMustBeEmpty:
                str.procedures.errors.terminationChangesMustBeEmpty,
            procedureNotTerminable:
                str.procedures.errors.procedureNotTerminable,
            complaintDeleteRequiresDraft:
                str.procedures.errors.complaintDeleteRequiresDraft,
            complaintPublishRequiresFilled:
                str.procedures.errors.complaintPublishRequiresFilled,
            complaintAdditionalDocumentsLimit:
                str.procedures.errors.complaintAdditionalDocumentsLimit,
            complaintAdditionalDocumentDuplicate:
                str.procedures.errors.complaintAdditionalDocumentDuplicate,
            complaintSubmitDateMustNotBeInFuture:
                str.procedures.errors.complaintSubmitDateMustNotBeInFuture,
            complaintReceiptDateMustNotBeInFuture:
                str.procedures.errors.complaintReceiptDateMustNotBeInFuture,
            complaintReceiptDateBeforeSubmitDate:
                str.procedures.errors.complaintReceiptDateBeforeSubmitDate,
            complaintSubjectRequired:
                str.procedures.errors.complaintSubjectRequired,
            complaintDecisionRequiresPublished:
                str.procedures.errors.complaintDecisionRequiresPublished,
            complaintDocumentAlreadyAttached:
                str.procedures.errors.complaintDocumentAlreadyAttached,
            complaintDecisionDateMustNotBeInFuture:
                str.procedures.errors.complaintDecisionDateMustNotBeInFuture,
            complaintDecisionDateBeforeReceiptDate:
                str.procedures.errors.complaintDecisionDateBeforeReceiptDate,
            procedureSuspensionRequiresOpenStatus:
                str.procedures.errors.procedureSuspensionRequiresOpenStatus,
            amendmentCannotBeSuspended:
                str.procedures.errors.amendmentCannotBeSuspended,
            concessionaireSelectionDecisionNotEditable:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotEditable,
            concessionaireSelectionDecisionNotReadyForDownload:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotReadyForDownload,
            concessionaireSelectionDecisionNotReadyForSign:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotReadyForSign,
            concessionaireSelectionDecisionCannotBeSigned:
                str.procedures.errors
                    .concessionaireSelectionDecisionCannotBeSigned,
            concessionaireSelectionDecisionSigned:
                str.procedures.errors.concessionaireSelectionDecisionSigned,
            concessionaireSelectionDecisionNotSigned:
                str.procedures.errors.concessionaireSelectionDecisionNotSigned,
            concessionaireSelectionDecisionNotDeletable:
                str.procedures.errors
                    .concessionaireSelectionDecisionNotDeletable,
            concessionaireSelectionRequiresOpenProcedure:
                str.procedures.errors
                    .concessionaireSelectionRequiresOpenProcedure,
            technicalFunctionalRequirementsRequired:
                str.procedures.errors.technicalFunctionalRequirementsRequired,
            legalRequirementsRequired:
                str.procedures.errors.legalRequirementsRequired,
            groupMembersRequired: str.procedures.errors.groupMembersRequired,
            groupDataMustBeEmpty: str.procedures.errors.groupDataMustBeEmpty,
            procedureResumeRequiresSuspension:
                str.procedures.errors.procedureResumeRequiresSuspension,
            stateGazetteIssueDateInFuture:
                str.procedures.errors.stateGazetteIssueDateInFuture,
            publicationNotAwaitingConfirmation:
                str.procedures.errors.publicationNotAwaitingConfirmation,
            stateGazetteIssueNotPending:
                str.procedures.errors.stateGazetteIssueNotPending,
            corrigendumNoticeDocumentNotAttachable:
                str.procedures.errors.corrigendumNoticeDocumentNotAttachable,
            corrigendumAmendmentDecisionAlreadyLinked:
                str.procedures.errors.corrigendumAmendmentDecisionAlreadyLinked,
        },
    },
    concessions: {
        errors: {
            notInDraftStatus: str.concessions.errors.notInDraftStatus,
            notInOpenStatus: str.concessions.errors.notInOpenStatus,
            invalidStatusTransition:
                str.concessions.errors.invalidStatusTransition,
            manualCreationLawUnsupported:
                str.concessions.errors.manualCreationLawUnsupported,
            manualCreationLawUnavailableForMunicipalConcedent:
                str.concessions.errors
                    .manualCreationLawUnavailableForMunicipalConcedent,
            subjectTypeNotEditable:
                str.concessions.errors.subjectTypeNotEditable,
            settlementNotInMunicipality:
                str.concessions.errors.settlementNotInMunicipality,
            concessionaireGroupMembersRequired:
                str.concessions.errors.concessionaireGroupMembersRequired,
            concessionaireGroupDataMustBeEmpty:
                str.concessions.errors.concessionaireGroupDataMustBeEmpty,
            euProjectInformationMustBeEmpty:
                str.concessions.errors.euProjectInformationMustBeEmpty,
            publicationNumberGrantorTypeUnsupported:
                str.concessions.errors.publicationNumberGrantorTypeUnsupported,
            publicationNumberSubjectTypeUnsupported:
                str.concessions.errors.publicationNumberSubjectTypeUnsupported,
            publicationNumberSequenceMissing:
                str.concessions.errors.publicationNumberSequenceMissing,
            publicationFormNotReadyToSubmit:
                str.concessions.errors.publicationFormNotReadyToSubmit,
            europeanThresholdMissing:
                str.concessions.errors.europeanThresholdMissing,
            stateGazetteIssueDateInFuture:
                str.concessions.errors.stateGazetteIssueDateInFuture,
            publicationNotAwaitingConfirmation:
                str.concessions.errors.publicationNotAwaitingConfirmation,
            stateGazetteIssueNotPending:
                str.concessions.errors.stateGazetteIssueNotPending,
            documentTypeNotApplicableForLaw:
                str.concessions.errors.documentTypeNotApplicableForLaw,
            documentDeleted: str.concessions.errors.documentDeleted,
            documentAlreadyDeleted:
                str.concessions.errors.documentAlreadyDeleted,
            documentEntryNotFound: str.concessions.errors.documentEntryNotFound,
            documentAlreadyAmendmentCopy:
                str.concessions.errors.documentAlreadyAmendmentCopy,
            documentEntryAlreadyAmendmentCopy:
                str.concessions.errors.documentEntryAlreadyAmendmentCopy,
            amendmentRequiresOpenStatus:
                str.concessions.errors.amendmentRequiresOpenStatus,
            concessionAlreadyAmendment:
                str.concessions.errors.concessionAlreadyAmendment,
            contractTermExtensionExceeded:
                str.concessions.errors.contractTermExtensionExceeded,
            amendmentCannotGoLive: str.concessions.errors.amendmentCannotGoLive,
            awardNoticeRegimeChoiceMissing:
                str.concessions.errors.awardNoticeRegimeChoiceMissing,
            awardNoticeRegimeNotApplicable:
                str.concessions.errors.awardNoticeRegimeNotApplicable,
            subjectLockedByAwardNotice:
                str.concessions.errors.subjectLockedByAwardNotice,
            notAnAmendment: str.concessions.errors.notAnAmendment,
            specialLawConcessionRequiresDedicatedUpdate:
                str.concessions.errors
                    .specialLawConcessionRequiresDedicatedUpdate,
            amendmentDiscardRequiresDraft:
                str.concessions.errors.amendmentDiscardRequiresDraft,
            amendmentCannotBeDeleted:
                str.concessions.errors.amendmentCannotBeDeleted,
            procedureConcessionCannotBeDeleted:
                str.concessions.errors.procedureConcessionCannotBeDeleted,
            amendmentModificationGroundMissing:
                str.concessions.errors.amendmentModificationGroundMissing,
            amendmentModificationGroundNotApplicable:
                str.concessions.errors.amendmentModificationGroundNotApplicable,
            subcontractingActivityNotFound:
                str.concessions.errors.subcontractingActivityNotFound,
            subcontractingContractProvidedDateBeforeSignedDate:
                str.concessions.errors
                    .subcontractingContractProvidedDateBeforeSignedDate,
            subcontractingContractEffectiveDateBeforeProvidedDate:
                str.concessions.errors
                    .subcontractingContractEffectiveDateBeforeProvidedDate,
            concessionTerminationInfoNotAvailable:
                str.concessions.errors.concessionTerminationInfoNotAvailable,
            concessionTerminationInfoNotEditable:
                str.concessions.errors.concessionTerminationInfoNotEditable,
            concessionTerminationInfoNotReadyForDownload:
                str.concessions.errors
                    .concessionTerminationInfoNotReadyForDownload,
            concessionTerminationInfoSignedDocumentAttached:
                str.concessions.errors
                    .concessionTerminationInfoSignedDocumentAttached,
            concessionTerminationInfoNotReadyForSign:
                str.concessions.errors.concessionTerminationInfoNotReadyForSign,
            concessionTerminationInfoNotSigned:
                str.concessions.errors.concessionTerminationInfoNotSigned,
            concessionTerminationInfoNotDeletable:
                str.concessions.errors.concessionTerminationInfoNotDeletable,
            terminationDateBeforeContractSigning:
                str.concessions.errors.terminationDateBeforeContractSigning,
            terminationActDateBeforeContractSigning:
                str.concessions.errors.terminationActDateBeforeContractSigning,
        },
        executionInfo: {
            errors: {
                concessionNotOpen:
                    str.concessions.executionInfo.errors.concessionNotOpen,
                yearInvalid: str.concessions.executionInfo.errors.yearInvalid,
                yearInFuture: str.concessions.executionInfo.errors.yearInFuture,
                yearBeforeContract:
                    str.concessions.executionInfo.errors.yearBeforeContract,
            },
        },
    },
} as const;
