import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    copyJointConcedents,
    type JointConcedent,
    renameJointConcedents,
    validateConcedentName,
    validateJointConcedentNames,
} from "@/building-blocks/domain/joint-concedent";
import {
    cpvCodes,
    municipalities,
    nutsCodes,
    settlements,
} from "@/building-blocks/domain/nomenclatures";
import {
    type FailureResult,
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    ConcessionSubjectType,
    isLegacyConcessionSubjectType,
    isValidConcessionSubjectType,
} from "./concession-subject-type";
import {
    ConstructionSubType,
    isValidConstructionSubType,
} from "./construction-sub-type";
import { ProcedureCompletedEvent } from "./domain-events";
import {
    isAmendableProcedureStatus,
    isAwaitingProcedureEnrichment,
    isLiveProcedureStatus,
    ProcedureStatus,
} from "./procedure-status";
import { isValidProcedureType, ProcedureType } from "./procedure-type";
import { isValidServicesSubType, ServicesSubType } from "./services-sub-type";

// Matches the `estimatedValueEur Decimal(15, 2)` column: 13 integer digits plus
// 2 fractional. Values beyond this would be silently rounded or rejected on write.
const MAX_ESTIMATED_VALUE_EUR = 9_999_999_999_999.99;

export interface AwardCriterion {
    readonly criterionName: string;
    readonly relativeWeight: number;
}

export interface ProcedureBusinessActivity {
    readonly key: string;
    readonly description: string;
}

export interface CompleteProcedureResult {
    readonly domainEvents: readonly ProcedureCompletedEvent[];
}

export interface ProcedureProps extends IAuditedEntity {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly status: ProcedureStatus;
    // Soft-delete marker, set only alongside a `Deleted` status. A background
    // job hard-deletes the row once this is old enough (see `ensureDeletable`).
    readonly deletedAt: Date | null;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly isMigrated: boolean;
    readonly basicDataEnrichedAt: Date | null;
    readonly legacyOjsNumber: string | null;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly constructionSubTypes: string[];
    readonly servicesSubTypes: string[];
    readonly isSectorActivity: boolean | null;
    readonly isReservedConcession: boolean | null;
    readonly subjectShortDescription: string | null;
    readonly cpvMain: string | null;
    readonly cpvAdditional: string[];
    readonly businessActivities: ProcedureBusinessActivity[];
    readonly objectSettlement: string | null;
    readonly objectMunicipality: string | null;
    readonly objectNutsCode: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly hasAccessories: boolean | null;
    readonly accessoriesDescription: string | null;
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly estimatedValueEur: number | null;
    readonly estimatedValueBgn: number | null;
    readonly maxDurationMonths: number | null;
    readonly durationCanChangeByOffer: boolean | null;
    readonly procedureType: ProcedureType | null;
    readonly submissionDeadline: Date | null;
    readonly awardCriteria: AwardCriterion[] | null;
    readonly euFunded: boolean | null;
    readonly euProjectInfo: string | null;
    readonly batchId: string | null;
    readonly jointConcedents: readonly JointConcedent[];
    readonly amendmentOfProcedureId: string | null;
    readonly repeatOfProcedureId: string | null;
    readonly finishedAt: Date | null;
    readonly suspendedAt: Date | null;
    readonly resumptionAt: Date | null;
    // The deadline in force on the original an amendment changes, read with
    // the amendment and never stored on it; null for anything else.
    readonly originalSubmissionDeadline: Date | null;
}

// Everything the basic-data step owns, derived from `ProcedureProps` by
// subtracting the identity, lifecycle and registry-file columns, so a field
// added to the procedure joins the clone that a repeat or an amendment starts
// from instead of being silently dropped.
type ProcedureBasicDataProps = Omit<
    ProcedureProps,
    | keyof IAuditedEntity
    | "id"
    | "concedentOrganizationId"
    | "status"
    | "deletedAt"
    | "isMigrated"
    | "basicDataEnrichedAt"
    | "legacyOjsNumber"
    | "estimatedValueBgn"
    | "batchId"
    | "jointConcedents"
    | "amendmentOfProcedureId"
    | "repeatOfProcedureId"
    | "finishedAt"
    | "suspendedAt"
    | "resumptionAt"
    | "originalSubmissionDeadline"
>;

export interface CreateProcedureInput {
    readonly concedentOrganizationId: string;
    readonly concedentName: string;
    readonly concessionName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly jointConcedents: readonly JointConcedent[];
}

export interface ProcedureUpdateDraftBasicDataInput {
    readonly concessionName: string;
    readonly concedentName?: string;
    readonly jointConcedentNames?: readonly JointConcedent[];
    readonly concessionSubjectType?: ConcessionSubjectType | null;
    readonly constructionSubTypes?: string[];
    readonly servicesSubTypes?: string[];
    readonly isSectorActivity?: boolean | null;
    readonly isReservedConcession?: boolean | null;
    readonly subjectShortDescription?: string | null;
    readonly cpvMain?: string | null;
    readonly cpvAdditional?: string[];
    readonly businessActivities?: ProcedureBusinessActivity[];
    readonly objectSettlement?: string | null;
    readonly objectMunicipality?: string | null;
    readonly objectNutsCode?: string | null;
    readonly objectShortDescription?: string | null;
    readonly concessionTerritory?: string | null;
    readonly hasAccessories?: boolean | null;
    readonly accessoriesDescription?: string | null;
    readonly geoLat?: number | null;
    readonly geoLng?: number | null;
    readonly estimatedValueEur?: number | null;
    readonly maxDurationMonths?: number | null;
    readonly durationCanChangeByOffer?: boolean | null;
    readonly procedureType?: ProcedureType | null;
    readonly submissionDeadline?: Date | null;
    readonly awardCriteria?: AwardCriterion[] | null;
    readonly euFunded?: boolean | null;
    readonly euProjectInfo?: string | null;
}

export type ProcedureEnrichBasicDataInput =
    Required<ProcedureUpdateDraftBasicDataInput>;

interface ProcedureUpdateDraftBasicDataOptions {
    // Whether the subject type and the sub-types are read-only because an
    // opening notice exists above the European threshold. Computed by the
    // caller: the procedure cannot see its publications
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly isSubjectLocked?: boolean;
}

export interface OpenProcedureInput {
    // The registry file opened for this procedure's Lot ID. Null when the
    // procedure already belongs to the file it continues — a repeat procedure —
    // so no new file is opened and no sequence value is consumed.
    readonly batchId: string | null;
}

export interface DeleteProcedureInput {
    readonly deletedAt: Date;
}

export class Procedure extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concedentOrganizationId: string;
    private _status: ProcedureStatus;
    private _deletedAt: Date | null;
    private _concessionName: string;
    private _concedentName: string;
    private _isAboveEuropeanThreshold: boolean;
    private readonly _isMigrated: boolean;
    private _basicDataEnrichedAt: Date | null;
    private readonly _legacyOjsNumber: string | null;
    private _concessionSubjectType: ConcessionSubjectType | null;
    private _constructionSubTypes: ConstructionSubType[];
    private _servicesSubTypes: ServicesSubType[];
    private _isSectorActivity: boolean | null;
    private _isReservedConcession: boolean | null;
    private _subjectShortDescription: string | null;
    private _cpvMain: string | null;
    private _cpvAdditional: string[];
    private _businessActivities: ProcedureBusinessActivity[];
    private _objectSettlement: string | null;
    private _objectMunicipality: string | null;
    private _objectNutsCode: string | null;
    private _objectShortDescription: string | null;
    private _concessionTerritory: string | null;
    private _hasAccessories: boolean | null;
    private _accessoriesDescription: string | null;
    private _geoLat: number | null;
    private _geoLng: number | null;
    private _estimatedValueEur: number | null;
    private readonly _estimatedValueBgn: number | null;
    private _maxDurationMonths: number | null;
    private _durationCanChangeByOffer: boolean | null;
    private _procedureType: ProcedureType | null;
    private _submissionDeadline: Date | null;
    private _awardCriteria: AwardCriterion[] | null;
    private _euFunded: boolean | null;
    private _euProjectInfo: string | null;
    private _batchId: string | null;
    private _jointConcedents: readonly JointConcedent[];
    private readonly _amendmentOfProcedureId: string | null;
    private readonly _repeatOfProcedureId: string | null;
    private _finishedAt: Date | null;
    private _suspendedAt: Date | null;
    private _resumptionAt: Date | null;
    private readonly _originalSubmissionDeadline: Date | null;

    public constructor(props: ProcedureProps) {
        super(props);
        this._id = props.id;
        this._concedentOrganizationId = props.concedentOrganizationId;
        this._status = props.status;
        this._deletedAt = props.deletedAt ? new Date(props.deletedAt) : null;
        this._concessionName = props.concessionName;
        this._concedentName = props.concedentName;
        this._isAboveEuropeanThreshold = props.isAboveEuropeanThreshold;
        this._isMigrated = props.isMigrated;
        this._basicDataEnrichedAt = props.basicDataEnrichedAt;
        this._legacyOjsNumber = props.legacyOjsNumber;
        this._concessionSubjectType = props.concessionSubjectType;
        this._constructionSubTypes =
            props.constructionSubTypes as ConstructionSubType[];
        this._servicesSubTypes = props.servicesSubTypes as ServicesSubType[];
        this._isSectorActivity = props.isSectorActivity;
        this._isReservedConcession = props.isReservedConcession;
        this._subjectShortDescription = props.subjectShortDescription;
        this._cpvMain = props.cpvMain;
        this._cpvAdditional = props.cpvAdditional;
        this._businessActivities = props.businessActivities.map((activity) => ({
            ...activity,
        }));
        this._objectSettlement = props.objectSettlement;
        this._objectMunicipality = props.objectMunicipality;
        this._objectNutsCode = props.objectNutsCode;
        this._objectShortDescription = props.objectShortDescription;
        this._concessionTerritory = props.concessionTerritory;
        this._hasAccessories = props.hasAccessories;
        this._accessoriesDescription = props.accessoriesDescription;
        this._geoLat = props.geoLat;
        this._geoLng = props.geoLng;
        this._estimatedValueEur = props.estimatedValueEur;
        this._estimatedValueBgn = props.estimatedValueBgn;
        this._maxDurationMonths = props.maxDurationMonths;
        this._durationCanChangeByOffer = props.durationCanChangeByOffer;
        this._procedureType = props.procedureType;
        this._submissionDeadline = props.submissionDeadline;
        this._awardCriteria = props.awardCriteria;
        this._euFunded = props.euFunded;
        this._euProjectInfo = props.euProjectInfo;
        this._batchId = props.batchId;
        this._jointConcedents = copyJointConcedents(props.jointConcedents);
        this._amendmentOfProcedureId = props.amendmentOfProcedureId;
        this._repeatOfProcedureId = props.repeatOfProcedureId;
        this._finishedAt = props.finishedAt;
        this._suspendedAt = props.suspendedAt;
        this._resumptionAt = props.resumptionAt;
        this._originalSubmissionDeadline = props.originalSubmissionDeadline;
    }

    public get id(): string {
        return this._id;
    }

    public get concedentOrganizationId(): string {
        return this._concedentOrganizationId;
    }

    public get status(): ProcedureStatus {
        return this._status;
    }

    public get deletedAt(): Date | null {
        return this._deletedAt ? new Date(this._deletedAt) : null;
    }

    public get concessionName(): string {
        return this._concessionName;
    }

    public get concedentName(): string {
        return this._concedentName;
    }

    public get isAboveEuropeanThreshold(): boolean {
        return this._isAboveEuropeanThreshold;
    }

    public get isMigrated(): boolean {
        return this._isMigrated;
    }

    public get basicDataEnrichedAt(): Date | null {
        return this._basicDataEnrichedAt;
    }

    public get legacyOjsNumber(): string | null {
        return this._legacyOjsNumber;
    }

    public get isAwaitingEnrichment(): boolean {
        return isAwaitingProcedureEnrichment({
            status: this._status,
            isMigrated: this._isMigrated,
            basicDataEnrichedAt: this._basicDataEnrichedAt,
        });
    }

    public get concessionSubjectType(): ConcessionSubjectType | null {
        return this._concessionSubjectType;
    }

    public get constructionSubTypes(): ConstructionSubType[] {
        return this._constructionSubTypes;
    }

    public get servicesSubTypes(): ServicesSubType[] {
        return this._servicesSubTypes;
    }

    public get isSectorActivity(): boolean | null {
        return this._isSectorActivity;
    }

    public get isReservedConcession(): boolean | null {
        return this._isReservedConcession;
    }

    public get subjectShortDescription(): string | null {
        return this._subjectShortDescription;
    }

    public get cpvMain(): string | null {
        return this._cpvMain;
    }

    public get cpvAdditional(): string[] {
        return this._cpvAdditional;
    }

    public get businessActivities(): ProcedureBusinessActivity[] {
        return this._businessActivities;
    }

    public get objectSettlement(): string | null {
        return this._objectSettlement;
    }

    public get objectMunicipality(): string | null {
        return this._objectMunicipality;
    }

    public get objectNutsCode(): string | null {
        return this._objectNutsCode;
    }

    public get objectShortDescription(): string | null {
        return this._objectShortDescription;
    }

    public get concessionTerritory(): string | null {
        return this._concessionTerritory;
    }

    public get hasAccessories(): boolean | null {
        return this._hasAccessories;
    }

    public get accessoriesDescription(): string | null {
        return this._accessoriesDescription;
    }

    public get geoLat(): number | null {
        return this._geoLat;
    }

    public get geoLng(): number | null {
        return this._geoLng;
    }

    public get estimatedValueEur(): number | null {
        return this._estimatedValueEur;
    }

    public get estimatedValueBgn(): number | null {
        return this._estimatedValueBgn;
    }

    public get maxDurationMonths(): number | null {
        return this._maxDurationMonths;
    }

    public get durationCanChangeByOffer(): boolean | null {
        return this._durationCanChangeByOffer;
    }

    public get procedureType(): ProcedureType | null {
        return this._procedureType;
    }

    public get submissionDeadline(): Date | null {
        return this._submissionDeadline;
    }

    public get awardCriteria(): AwardCriterion[] | null {
        return this._awardCriteria;
    }

    public get euFunded(): boolean | null {
        return this._euFunded;
    }

    public get euProjectInfo(): string | null {
        return this._euProjectInfo;
    }

    public get batchId(): string | null {
        return this._batchId;
    }

    public get jointConcedents(): readonly JointConcedent[] {
        return this._jointConcedents;
    }

    public get jointConcedentOrganizationIds(): readonly string[] {
        return this._jointConcedents.map((row) => row.organizationId);
    }

    public get amendmentOfProcedureId(): string | null {
        return this._amendmentOfProcedureId;
    }

    public get repeatOfProcedureId(): string | null {
        return this._repeatOfProcedureId;
    }

    public get finishedAt(): Date | null {
        return this._finishedAt;
    }

    public get suspendedAt(): Date | null {
        return this._suspendedAt;
    }

    public get resumptionAt(): Date | null {
        return this._resumptionAt;
    }

    public get isAmendment(): boolean {
        return this._amendmentOfProcedureId !== null;
    }

    public get isRepeat(): boolean {
        return this._repeatOfProcedureId !== null;
    }

    // Joint-ness has exactly one representation — the references to the other
    // concedents — so it cannot drift from the parties it depends on.
    public get isJointProcedure(): boolean {
        return this._jointConcedents.length > 0;
    }

    // The procedure whose publication history this one reads. An amendment owns
    // no publications of its own (they stay on the original and are read through
    // the self-relation), so it resolves to its original; any other procedure
    // owns its own publications.
    public get publicationOwningProcedureId(): string {
        return this._amendmentOfProcedureId ?? this._id;
    }

    public static create(
        input: CreateProcedureInput,
    ): Result<{ procedure: Procedure }> {
        const trimmedConcessionName = input.concessionName.trim();
        const issues = [
            ...validateConcessionName(
                trimmedConcessionName,
                input.isAboveEuropeanThreshold,
            ),
            ...validateJointConcedentOrganizationIds(
                input.jointConcedents.map((row) => row.organizationId),
                input.concedentOrganizationId,
            ),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const procedure = new Procedure({
            id: createUuid(),
            concedentOrganizationId: input.concedentOrganizationId,
            status: ProcedureStatus.Draft,
            deletedAt: null,
            concessionName: trimmedConcessionName,
            concedentName: input.concedentName.trim(),
            isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
            isMigrated: false,
            basicDataEnrichedAt: null,
            legacyOjsNumber: null,
            estimatedValueBgn: null,
            concessionSubjectType: null,
            constructionSubTypes: [],
            servicesSubTypes: [],
            isSectorActivity: null,
            isReservedConcession: null,
            subjectShortDescription: null,
            cpvMain: null,
            cpvAdditional: [],
            businessActivities: [],
            objectSettlement: null,
            objectMunicipality: null,
            objectNutsCode: null,
            objectShortDescription: null,
            concessionTerritory: null,
            hasAccessories: null,
            accessoriesDescription: null,
            geoLat: null,
            geoLng: null,
            estimatedValueEur: null,
            maxDurationMonths: null,
            durationCanChangeByOffer: null,
            procedureType: null,
            submissionDeadline: null,
            awardCriteria: null,
            euFunded: null,
            euProjectInfo: null,
            batchId: null,
            jointConcedents: input.jointConcedents.map((row) => ({
                organizationId: row.organizationId,
                concedentName: row.concedentName.trim(),
            })),
            amendmentOfProcedureId: null,
            repeatOfProcedureId: null,
            finishedAt: null,
            suspendedAt: null,
            resumptionAt: null,
            originalSubmissionDeadline: null,
        });

        return success({ procedure });
    }

    // An amendment is an isolated, editable copy of this procedure used to
    // publish a change set through a corrigendum. Only a live procedure (open
    // or suspended) can be amended; the copy holds DRAFT status so the whole
    // existing draft-edit pipeline makes it editable in isolation, belongs to no
    // registry file of its own (the original keeps its batch under apply-back),
    // and points back at this original via amendmentOfProcedureId.
    // Audit fields are stamped by the infrastructure layer, so the amendment
    // records whoever created it.
    public createAmendment(): Result<{ amendment: Procedure }> {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (!this.isAmendableStatus) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentRequiresLiveProcedure,
            });
        }

        const amendment = new Procedure({
            id: createUuid(),
            concedentOrganizationId: this._concedentOrganizationId,
            status: ProcedureStatus.Draft,
            deletedAt: null,
            // The working copy of a migrated procedure is that same record
            // being changed, so it keeps the original's flag.
            isMigrated: this._isMigrated,
            basicDataEnrichedAt: null,
            legacyOjsNumber: this._legacyOjsNumber,
            ...this.copyBasicData(),
            estimatedValueBgn: null,
            batchId: null,
            jointConcedents: copyJointConcedents(this._jointConcedents),
            amendmentOfProcedureId: this._id,
            repeatOfProcedureId: null,
            finishedAt: null,
            suspendedAt: null,
            resumptionAt: null,
            originalSubmissionDeadline: this._submissionDeadline,
        });

        return success({ amendment });
    }

    // Discarding is deliberately narrow: only an amendment may ever be
    // discarded — an original carries the published concession and must survive
    // any discard — and only while the amendment is still a draft, because
    // leaving DRAFT means its corrigendum is already in the publication
    // pipeline. Yields the original that the discard frees up to be amended again.
    public ensureDiscardableAmendment(): Result<{
        originalProcedureId: string;
    }> {
        if (this._amendmentOfProcedureId === null) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.notAnAmendment,
            });
        }

        if (this._status !== ProcedureStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentDiscardRequiresDraft,
            });
        }

        return success({ originalProcedureId: this._amendmentOfProcedureId });
    }

    public applyAmendment(amendment: Procedure): Result {
        if (amendment.amendmentOfProcedureId !== this._id) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.notAnAmendment,
            });
        }

        this._concessionName = amendment.concessionName;
        this._concedentName = amendment.concedentName;
        this._jointConcedents = renameJointConcedents(
            this._jointConcedents,
            amendment.jointConcedents,
        );
        this._isAboveEuropeanThreshold = amendment.isAboveEuropeanThreshold;
        this._concessionSubjectType = amendment.concessionSubjectType;
        this._constructionSubTypes = [...amendment.constructionSubTypes];
        this._servicesSubTypes = [...amendment.servicesSubTypes];
        this._isSectorActivity = amendment.isSectorActivity;
        this._isReservedConcession = amendment.isReservedConcession;
        this._subjectShortDescription = amendment.subjectShortDescription;
        this._cpvMain = amendment.cpvMain;
        this._cpvAdditional = [...amendment.cpvAdditional];
        this._businessActivities = amendment.businessActivities.map(
            (activity) => ({ ...activity }),
        );
        this._objectSettlement = amendment.objectSettlement;
        this._objectMunicipality = amendment.objectMunicipality;
        this._objectNutsCode = amendment.objectNutsCode;
        this._objectShortDescription = amendment.objectShortDescription;
        this._concessionTerritory = amendment.concessionTerritory;
        this._hasAccessories = amendment.hasAccessories;
        this._accessoriesDescription = amendment.accessoriesDescription;
        this._geoLat = amendment.geoLat;
        this._geoLng = amendment.geoLng;
        this._estimatedValueEur = amendment.estimatedValueEur;
        this._maxDurationMonths = amendment.maxDurationMonths;
        this._durationCanChangeByOffer = amendment.durationCanChangeByOffer;
        this._procedureType = amendment.procedureType;
        this._submissionDeadline = amendment.submissionDeadline;
        this._awardCriteria = amendment.awardCriteria
            ? amendment.awardCriteria.map((criterion) => ({ ...criterion }))
            : null;
        this._euFunded = amendment.euFunded;
        this._euProjectInfo = amendment.euProjectInfo;

        return success();
    }

    // A procedure can only be terminated while it is live: open or suspended.
    // Anything earlier has nothing
    // published to terminate, and anything later is already finished. An
    // amendment is a working copy rather than the live procedure, so it is never
    // the thing that gets terminated.
    public ensureTerminable(): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this.isAmendment || !isLiveProcedureStatus(this._status)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.procedureNotTerminable,
            });
        }

        return success();
    }

    // Terminating is an exit from suspension like any other, so both suspension
    // dates are cleared: the procedure is never coming back.
    public terminate(input: { readonly finishedAt: Date }): Result {
        const terminableResult = this.ensureTerminable();
        if (!terminableResult.isSuccess) {
            return terminableResult;
        }

        this._status = ProcedureStatus.Terminated;
        this._finishedAt = input.finishedAt;
        this._suspendedAt = null;
        this._resumptionAt = null;

        return success();
    }

    // The precondition for the soft-delete UI action: still a draft, and never
    // an amendment copy — an amendment is discarded instead, immediately,
    // through its own dedicated flow. Unlike Concession, no law can single out a
    // subset of drafts to protect: a procedure carries no law of its own, so
    // every draft this reaches is eligible.
    public ensureDeletable(): Result {
        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        if (this._amendmentOfProcedureId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentCannotBeDeleted,
            });
        }

        return success();
    }

    // Soft delete: the draft leaves every listing and can no longer be edited or
    // published, exactly like every other terminal status. Nothing is removed —
    // a background job hard-deletes it once `deletedAt` is old enough.
    public delete(input: DeleteProcedureInput): Result {
        const deletableResult = this.ensureDeletable();
        if (!deletableResult.isSuccess) {
            return deletableResult;
        }

        this._status = ProcedureStatus.Deleted;
        this._deletedAt = new Date(input.deletedAt);

        return success();
    }

    // The fresh procedure a "terminate and repeat" decision opens. It restarts
    // the same concession as a draft with the terminated procedure's basic data
    // already filled in — the repeat runs under the same conditions except the
    // deadlines, and the concedent edits from there. It continues the
    // terminated procedure's registry file ("партида") rather than opening a new
    // one, so it is created inside that procedure's batch and anchors to the
    // procedure it directly repeats. A repeat that is itself terminated and
    // repeated extends that chain link by link; anchoring every repeat to the
    // first procedure instead would break `repeatOfProcedureId`'s one-repeat-per-
    // procedure uniqueness on the second repeat. It also carries the joint
    // concession pairing: the inherited number already encodes the joint grantor
    // digit, so dropping the pairing would leave the repeat presenting itself as
    // a plain state or municipal procedure under a joint Lot ID.
    public createRepeat(): Result<{ repeatProcedure: Procedure }> {
        const terminableResult = this.ensureTerminable();
        if (!terminableResult.isSuccess) {
            return terminableResult;
        }

        if (this._batchId === null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.publicationNumberSequenceMissing,
            });
        }

        const repeatProcedure = new Procedure({
            id: createUuid(),
            concedentOrganizationId: this._concedentOrganizationId,
            status: ProcedureStatus.Draft,
            deletedAt: null,
            // A repeat is a new procedure run in this registry, even when it
            // repeats a migrated one.
            isMigrated: false,
            basicDataEnrichedAt: null,
            legacyOjsNumber: null,
            estimatedValueBgn: null,
            ...this.copyBasicData(),
            // The one basic-data field a repeat never inherits: the terminated
            // procedure's deadline has passed or is about to, and the repeat
            // runs to a deadline of its own.
            submissionDeadline: null,
            batchId: this._batchId,
            jointConcedents: copyJointConcedents(this._jointConcedents),
            amendmentOfProcedureId: null,
            repeatOfProcedureId: this._id,
            finishedAt: null,
            suspendedAt: null,
            resumptionAt: null,
            originalSubmissionDeadline: null,
        });

        return success({ repeatProcedure });
    }

    // The concessionaire is selected while the procedure is open, whether or not
    // its submission deadline has passed: the register records what the
    // concedent did rather than policing the deadline. An amendment is a working
    // copy rather than the live procedure, so it never selects a concessionaire.
    public ensureOpen(): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this.isAmendment || this._status !== ProcedureStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .concessionaireSelectionRequiresOpenProcedure,
            });
        }

        return success();
    }

    // A procedure completes once its signed concessionaire-selection decision
    // has determined the concessionaire; the caller checks the decision, this
    // transition guards the procedure's own status.
    // Completion is what produces the concession, so the procedure announces it
    // rather than leaving the caller to remember: the event is minted here, with
    // the transition that earns it.
    public markCompleted(input: {
        readonly finishedAt: Date;
    }): Result<CompleteProcedureResult> {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this.isAmendment || this._status !== ProcedureStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.invalidStatusTransition,
            });
        }

        this._status = ProcedureStatus.Completed;
        this._finishedAt = input.finishedAt;
        // A procedure completing after a resumed suspension leaves the register
        // a live resumption date it would still answer period searches with, so
        // the ending clears it the same way it clears a suspension.
        this._resumptionAt = null;

        return success({
            domainEvents: [
                ProcedureCompletedEvent.create({ procedureId: this._id }),
            ],
        });
    }

    // Until an open migrated procedure has its basic data enriched, nothing but
    // that enrichment may change it.
    public ensureNotAwaitingEnrichment(): Result {
        if (this.isAwaitingEnrichment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.migratedRecord.errors.awaitingEnrichment,
            });
        }

        return success();
    }

    public ensureInDraftStatus(): Result {
        if (this._status !== ProcedureStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.notInDraftStatus,
            });
        }

        return success();
    }

    // While a procedure can be amended, its published documents change only
    // through a published corrigendum, so the original accepts new documents
    // alone. A migrated procedure awaiting enrichment keeps its existing
    // documents frozen too, until the enrichment completes its record.
    public ensureExistingDocumentsEditable(): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this.isAmendableStatus) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .procedureDocumentsChangeRequiresAmendment,
            });
        }

        return success();
    }

    public updateDraftBasicData(
        input: ProcedureUpdateDraftBasicDataInput,
        options: ProcedureUpdateDraftBasicDataOptions = {},
    ): Result {
        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        const issues = [
            ...(options.isSubjectLocked === true
                ? this.lockedSubjectIssues(input)
                : []),
            ...this.innerValidate(false, input),
        ];
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this.applyBasicData(input);

        return success();
    }

    // Above the European threshold the subject decides the form the opening
    // notice is minted on, and that key is fixed when the notice draft is
    // created, so from then on the three fields that route it may be restated
    // but not changed. Each changed field is refused against its own path, so
    // the form names the control rather than the save
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    private lockedSubjectIssues(
        input: ProcedureUpdateDraftBasicDataInput,
    ): ValidationIssue[] {
        const issues: ValidationIssue[] = [];
        const messageKeyword =
            keywords.procedures.errors.subjectLockedByOpeningNotice;

        if (
            input.concessionSubjectType !== undefined &&
            input.concessionSubjectType !== this._concessionSubjectType
        ) {
            issues.push({ path: ["concessionSubjectType"], messageKeyword });
        }

        if (
            input.constructionSubTypes !== undefined &&
            !isSameSet(input.constructionSubTypes, this._constructionSubTypes)
        ) {
            issues.push({ path: ["constructionSubTypes"], messageKeyword });
        }

        if (
            input.servicesSubTypes !== undefined &&
            !isSameSet(input.servicesSubTypes, this._servicesSubTypes)
        ) {
            issues.push({ path: ["servicesSubTypes"], messageKeyword });
        }

        return issues;
    }

    public enrichMigratedBasicData(
        input: ProcedureEnrichBasicDataInput,
        enrichedAt: Date,
    ): Result {
        if (!this.isAwaitingEnrichment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.migratedRecord.errors.notAwaitingEnrichment,
            });
        }

        const issues = this.innerValidate(true, input, { isEnrichment: true });
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this.applyBasicData(input);
        this._basicDataEnrichedAt = enrichedAt;

        return success();
    }

    private applyBasicData(input: ProcedureUpdateDraftBasicDataInput): void {
        this._concessionName = input.concessionName.trim();
        this._concedentName =
            input.concedentName?.trim() ?? this._concedentName;
        this._jointConcedents = renameJointConcedents(
            this._jointConcedents,
            input.jointConcedentNames ?? this._jointConcedents,
        );
        this._concessionSubjectType = applyDefined(
            this._concessionSubjectType,
            input.concessionSubjectType,
        );
        this._constructionSubTypes = applyDefined(
            this._constructionSubTypes,
            input.constructionSubTypes,
        ) as ConstructionSubType[];
        this._servicesSubTypes = applyDefined(
            this._servicesSubTypes,
            input.servicesSubTypes,
        ) as ServicesSubType[];
        this._isSectorActivity = applyDefined(
            this._isSectorActivity,
            input.isSectorActivity,
        );
        this._isReservedConcession = applyDefined(
            this._isReservedConcession,
            input.isReservedConcession,
        );
        this._subjectShortDescription = applyDefined(
            this._subjectShortDescription,
            input.subjectShortDescription,
        );
        this._cpvMain = applyDefined(this._cpvMain, input.cpvMain);
        this._cpvAdditional = applyDefined(
            this._cpvAdditional,
            input.cpvAdditional,
        );
        this._businessActivities = applyDefined(
            this._businessActivities,
            input.businessActivities,
        );
        this._objectSettlement = applyDefined(
            this._objectSettlement,
            input.objectSettlement,
        );
        this._objectMunicipality = applyDefined(
            this._objectMunicipality,
            input.objectMunicipality,
        );
        this._objectNutsCode = applyDefined(
            this._objectNutsCode,
            input.objectNutsCode,
        );
        this._objectShortDescription = applyDefined(
            this._objectShortDescription,
            input.objectShortDescription,
        );
        this._concessionTerritory = applyDefined(
            this._concessionTerritory,
            input.concessionTerritory,
        );
        this._hasAccessories = applyDefined(
            this._hasAccessories,
            input.hasAccessories,
        );
        this._accessoriesDescription = applyDefined(
            this._accessoriesDescription,
            input.accessoriesDescription,
        );
        this._geoLat = applyDefined(this._geoLat, input.geoLat);
        this._geoLng = applyDefined(this._geoLng, input.geoLng);
        this._estimatedValueEur = applyDefined(
            this._estimatedValueEur,
            input.estimatedValueEur,
        );
        this._maxDurationMonths = applyDefined(
            this._maxDurationMonths,
            input.maxDurationMonths,
        );
        this._durationCanChangeByOffer = applyDefined(
            this._durationCanChangeByOffer,
            input.durationCanChangeByOffer,
        );
        this._procedureType = applyDefined(
            this._procedureType,
            input.procedureType,
        );
        this._submissionDeadline = applyDefined(
            this._submissionDeadline,
            input.submissionDeadline,
        );
        this._awardCriteria = applyDefined(
            this._awardCriteria,
            input.awardCriteria,
        );
        this._euFunded = applyDefined(this._euFunded, input.euFunded);
        this._euProjectInfo = applyDefined(
            this._euProjectInfo,
            input.euProjectInfo,
        );
    }

    public beginPublication(): Result {
        const validationResult = this.validateForPublication();
        if (!validationResult.isSuccess) {
            return validationResult;
        }

        this._status = ProcedureStatus.PendingPublication;

        return success();
    }

    // A publication attempt that terminally failed sends the procedure back to
    // Draft so the author can fix the data and publish again. A procedure that
    // never left Draft is already where this transition would land it, so it is
    // an idempotent no-op rather than an error.
    public returnToDraft(): Result {
        if (this._status === ProcedureStatus.Draft) {
            return success();
        }

        if (this._status !== ProcedureStatus.PendingPublication) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.invalidStatusTransition,
            });
        }

        this._status = ProcedureStatus.Draft;

        return success();
    }

    // Whether opening this procedure has to open a new registry
    // file ("партида") and mint its official Lot ID. A repeat procedure is
    // created already inside the file of the procedure it repeats, so it
    // continues that file instead of consuming a sequence value for one of its
    // own.
    public get requiresBatch(): boolean {
        return this._batchId === null;
    }

    // The procedure opens once its concession notice is published; only a
    // procedure awaiting that publication can open. An
    // original is entered in the registry file opened for it at that moment; a
    // repeat already belongs to the file it continues and must not be handed
    // another one.
    public open(input: OpenProcedureInput): Result {
        if (this.isAmendment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentCannotGoLive,
            });
        }

        if (this._status !== ProcedureStatus.PendingPublication) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.invalidStatusTransition,
            });
        }

        if (this.requiresBatch) {
            if (input.batchId === null) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.procedures.errors
                            .publicationNumberSequenceMissing,
                });
            }

            this._batchId = input.batchId;
        } else if (input.batchId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.invalidStatusTransition,
            });
        }

        this._status = ProcedureStatus.Open;

        return success();
    }

    // An open procedure stops while a complaint against it is reviewed.
    //
    // An amendment is refused outright rather than left to the status check: it
    // is only ever a draft copy, so the appeal is against the original and it is
    // the original that must stop. Suspending the copy would strand it outside
    // the DRAFT status the whole amendment pipeline assumes.
    public suspend(input: { readonly suspendedAt: Date }): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this.isAmendment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.amendmentCannotBeSuspended,
            });
        }

        if (this._status !== ProcedureStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .procedureSuspensionRequiresOpenStatus,
            });
        }

        this._status = ProcedureStatus.Suspended;
        this._suspendedAt = input.suspendedAt;
        this._resumptionAt = null;

        return success();
    }

    public resumeFromSuspension(input: {
        readonly resumptionAt: Date;
    }): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this._status !== ProcedureStatus.Suspended) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors
                        .procedureResumeRequiresSuspension,
            });
        }

        this._status = ProcedureStatus.Open;
        this._resumptionAt = input.resumptionAt;
        this._suspendedAt = null;

        return success();
    }

    // The basic-data slice an amendment and a repeat both start from. Every
    // collection is copied into an independent array so edits on the clone
    // never reach back into the procedure it was branched off of.
    private copyBasicData(): ProcedureBasicDataProps {
        return {
            concessionName: this._concessionName,
            concedentName: this._concedentName,
            isAboveEuropeanThreshold: this._isAboveEuropeanThreshold,
            concessionSubjectType: this._concessionSubjectType,
            constructionSubTypes: [...this._constructionSubTypes],
            servicesSubTypes: [...this._servicesSubTypes],
            isSectorActivity: this._isSectorActivity,
            isReservedConcession: this._isReservedConcession,
            subjectShortDescription: this._subjectShortDescription,
            cpvMain: this._cpvMain,
            cpvAdditional: [...this._cpvAdditional],
            businessActivities: this._businessActivities.map((activity) => ({
                ...activity,
            })),
            objectSettlement: this._objectSettlement,
            objectMunicipality: this._objectMunicipality,
            objectNutsCode: this._objectNutsCode,
            objectShortDescription: this._objectShortDescription,
            concessionTerritory: this._concessionTerritory,
            hasAccessories: this._hasAccessories,
            accessoriesDescription: this._accessoriesDescription,
            geoLat: this._geoLat,
            geoLng: this._geoLng,
            estimatedValueEur: this._estimatedValueEur,
            maxDurationMonths: this._maxDurationMonths,
            durationCanChangeByOffer: this._durationCanChangeByOffer,
            procedureType: this._procedureType,
            submissionDeadline: this._submissionDeadline,
            awardCriteria: this._awardCriteria
                ? this._awardCriteria.map((criterion) => ({ ...criterion }))
                : null,
            euFunded: this._euFunded,
            euProjectInfo: this._euProjectInfo,
        };
    }

    private get isAmendableStatus(): boolean {
        return isAmendableProcedureStatus(this._status);
    }

    // The deadline the published procedure runs to: the original's for an
    // amendment, whatever the amendment has saved since; the procedure's own
    // once it is published; none for a draft that never was.
    private get publishedSubmissionDeadline(): Date | null {
        if (this.isAmendment) {
            return this._originalSubmissionDeadline;
        }

        return this._status === ProcedureStatus.Draft
            ? null
            : this._submissionDeadline;
    }

    // The publish precondition on the procedure itself: it must still be a
    // draft and have every field a concession notice requires.
    public validateForPublication(): Result {
        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        const issues = this.innerValidate(true, {
            concessionName: this._concessionName,
            concedentName: this._concedentName,
            jointConcedentNames: this._jointConcedents,
            concessionSubjectType: this._concessionSubjectType,
            constructionSubTypes: this._constructionSubTypes,
            servicesSubTypes: this._servicesSubTypes,
            isSectorActivity: this._isSectorActivity,
            isReservedConcession: this._isReservedConcession,
            subjectShortDescription: this._subjectShortDescription,
            cpvMain: this._cpvMain,
            cpvAdditional: this._cpvAdditional,
            businessActivities: this._businessActivities,
            objectSettlement: this._objectSettlement,
            objectMunicipality: this._objectMunicipality,
            objectNutsCode: this._objectNutsCode,
            objectShortDescription: this._objectShortDescription,
            concessionTerritory: this._concessionTerritory,
            hasAccessories: this._hasAccessories,
            accessoriesDescription: this._accessoriesDescription,
            geoLat: this._geoLat,
            geoLng: this._geoLng,
            estimatedValueEur: this._estimatedValueEur,
            maxDurationMonths: this._maxDurationMonths,
            durationCanChangeByOffer: this._durationCanChangeByOffer,
            procedureType: this._procedureType,
            submissionDeadline: this._submissionDeadline,
            awardCriteria: this._awardCriteria,
            euFunded: this._euFunded,
            euProjectInfo: this._euProjectInfo,
        });
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        return success();
    }

    private innerValidate(
        validateRequired: boolean,
        fields: ProcedureUpdateDraftBasicDataInput,
        options?: { readonly isEnrichment: boolean },
    ): readonly ValidationIssue[] {
        const issues: ValidationIssue[] = [];

        issues.push(
            ...validateConcessionName(
                fields.concessionName.trim(),
                this._isAboveEuropeanThreshold,
            ),
            ...validateConcedentName(
                fields.concedentName ?? this._concedentName,
                {
                    isRequired: validateRequired,
                },
            ),
            ...validateJointConcedentNames(
                this._jointConcedents,
                fields.jointConcedentNames ?? this._jointConcedents,
                { isRequired: validateRequired },
            ),
        );

        if (validateRequired && fields.concessionSubjectType == null) {
            issues.push({
                path: ["concessionSubjectType"],
                messageKeyword: validation.keywords.required,
            });
        } else if (
            fields.concessionSubjectType != null &&
            // A legacy subject records what was decided under a repealed law,
            // which no procedure may choose
            // (docs/adr/migration/migration-0002-legacy-data-migration.md).
            (!isValidConcessionSubjectType(fields.concessionSubjectType) ||
                isLegacyConcessionSubjectType(fields.concessionSubjectType))
        ) {
            issues.push({
                path: ["concessionSubjectType"],
                messageKeyword: validation.keywords.invalid,
            });
        }

        if (fields.constructionSubTypes != null) {
            for (const subType of fields.constructionSubTypes) {
                if (!isValidConstructionSubType(subType)) {
                    issues.push({
                        path: ["constructionSubTypes"],
                        messageKeyword: validation.keywords.invalid,
                    });
                    break;
                }
            }
        }
        if (
            validateRequired &&
            fields.concessionSubjectType ===
                ConcessionSubjectType.Construction &&
            !fields.constructionSubTypes?.length
        ) {
            issues.push({
                path: ["constructionSubTypes"],
                messageKeyword: validation.keywords.required,
            });
        }

        if (fields.servicesSubTypes != null) {
            for (const subType of fields.servicesSubTypes) {
                if (!isValidServicesSubType(subType)) {
                    issues.push({
                        path: ["servicesSubTypes"],
                        messageKeyword: validation.keywords.invalid,
                    });
                    break;
                }
            }
        }
        if (
            validateRequired &&
            fields.concessionSubjectType === ConcessionSubjectType.Services &&
            !fields.servicesSubTypes?.length
        ) {
            issues.push({
                path: ["servicesSubTypes"],
                messageKeyword: validation.keywords.required,
            });
        }

        if (validateRequired) {
            issues.push(
                ...validation.validatePresence({
                    path: ["isSectorActivity"],
                    value: fields.isSectorActivity,
                }),
            );
            issues.push(
                ...validation.validatePresence({
                    path: ["isReservedConcession"],
                    value: fields.isReservedConcession,
                }),
            );
        }

        issues.push(
            ...validateSubjectShortDescription(fields.subjectShortDescription, {
                isRequired: validateRequired,
            }),
        );

        issues.push(
            ...validateNomenclatureId(fields.cpvMain, {
                isRequired: validateRequired,
                path: ["cpvMain"],
                has: (id) => cpvCodes.has(id),
            }),
        );

        issues.push(
            ...validateCpvAdditional(fields.cpvAdditional, fields.cpvMain),
        );

        issues.push(...validateBusinessActivities(fields.businessActivities));

        issues.push(
            ...validateNomenclatureId(fields.objectSettlement, {
                isRequired: validateRequired,
                path: ["objectSettlement"],
                has: (id) => settlements.has(id),
            }),
        );
        issues.push(
            ...validateNomenclatureId(fields.objectMunicipality, {
                isRequired: validateRequired,
                path: ["objectMunicipality"],
                has: (id) => municipalities.has(id),
            }),
        );
        issues.push(
            ...validateNomenclatureId(fields.objectNutsCode, {
                isRequired: validateRequired,
                path: ["objectNutsCode"],
                has: (id) => nutsCodes.has(id),
            }),
        );

        if (
            (fields.objectSettlement != null &&
                fields.objectMunicipality == null) ||
            (fields.objectSettlement != null &&
                fields.objectMunicipality != null &&
                !settlements.isInMunicipality(
                    fields.objectSettlement,
                    fields.objectMunicipality,
                ))
        ) {
            issues.push({
                path: ["objectSettlement"],
                messageKeyword:
                    keywords.procedures.errors.settlementNotInMunicipality,
            });
        }

        issues.push(
            ...validateObjectShortDescription(fields.objectShortDescription, {
                isRequired: validateRequired,
            }),
        );

        issues.push(
            ...validateConcessionTerritory(
                fields.concessionTerritory,
                fields.concessionSubjectType,
                {
                    isRequired: validateRequired,
                },
            ),
        );

        issues.push(
            ...validateAccessoriesDescription(
                fields.accessoriesDescription,
                fields.hasAccessories,
                {
                    isRequired: validateRequired,
                },
            ),
        );

        issues.push(
            ...validation.validateNumber({
                path: ["geoLat"],
                value: fields.geoLat,
                min: -90,
                max: 90,
                integer: false,
                isRequired: validateRequired,
            }),
        );
        issues.push(
            ...validation.validateNumber({
                path: ["geoLng"],
                value: fields.geoLng,
                min: -180,
                max: 180,
                integer: false,
                isRequired: validateRequired,
            }),
        );
        issues.push(
            ...validation.validateNumber({
                path: ["estimatedValueEur"],
                value: fields.estimatedValueEur,
                min: 0,
                max: MAX_ESTIMATED_VALUE_EUR,
                integer: false,
                maxDecimalPlaces: 2,
                isRequired: validateRequired,
            }),
        );
        issues.push(
            ...validation.validateNumber({
                path: ["maxDurationMonths"],
                value: fields.maxDurationMonths,
                min: 1,
                max: 420,
                integer: true,
                isRequired: validateRequired,
            }),
        );

        if (validateRequired) {
            issues.push(
                ...validation.validatePresence({
                    path: ["durationCanChangeByOffer"],
                    value: fields.durationCanChangeByOffer,
                }),
            );
        }

        if (validateRequired && fields.procedureType == null) {
            issues.push({
                path: ["procedureType"],
                messageKeyword: validation.keywords.required,
            });
        } else if (
            fields.procedureType != null &&
            !isValidProcedureType(fields.procedureType)
        ) {
            issues.push({
                path: ["procedureType"],
                messageKeyword: validation.keywords.invalid,
            });
        }

        if (validateRequired && !fields.submissionDeadline) {
            issues.push({
                path: ["submissionDeadline"],
                messageKeyword: validation.keywords.required,
            });
        } else if (
            fields.submissionDeadline != null &&
            fields.submissionDeadline <= new Date() &&
            // An enrichment records the deadline the previous registry should
            // have held, which has usually passed, and the deadline no longer
            // derives the status. An amendment after the deadline restates the
            // one the published procedure ran to without having to postpone
            // it; any other deadline, a draft's included, must lie in the future.
            !options?.isEnrichment &&
            !isSameInstant(
                fields.submissionDeadline,
                this.publishedSubmissionDeadline,
            )
        ) {
            issues.push({
                path: ["submissionDeadline"],
                messageKeyword:
                    keywords.procedures.errors.submissionDeadlineMustBeFuture,
            });
        }

        issues.push(
            ...validateAwardCriteria(fields.awardCriteria, {
                isRequired: validateRequired,
            }),
        );

        if (validateRequired) {
            issues.push(
                ...validation.validatePresence({
                    path: ["euFunded"],
                    value: fields.euFunded,
                }),
            );
        }

        issues.push(
            ...validateEuProjectInfo(fields.euProjectInfo, {
                isRequired: validateRequired && fields.euFunded === true,
            }),
        );

        // Cross-field: SOCIAL_SPECIFIC requires social_annex3
        const shouldCheckSocialAnnex3 =
            fields.procedureType === ProcedureType.SocialSpecific &&
            (validateRequired ||
                fields.constructionSubTypes != null ||
                fields.servicesSubTypes != null);
        if (shouldCheckSocialAnnex3) {
            const constructionSubTypes =
                fields.constructionSubTypes ?? this._constructionSubTypes;
            const servicesSubTypes =
                fields.servicesSubTypes ?? this._servicesSubTypes;
            const hasSocialAnnex3 =
                constructionSubTypes.includes(
                    ConstructionSubType.SocialAnnex3,
                ) || servicesSubTypes.includes(ServicesSubType.SocialAnnex3);
            if (!hasSocialAnnex3) {
                issues.push({
                    path: ["procedureType"],
                    messageKeyword:
                        keywords.procedures.errors
                            .socialSpecificRequiresSocialAnnex3,
                });
            }
        }

        return issues;
    }
}

function validateConcessionName(
    value: string,
    isAboveEuropeanThreshold: boolean,
): readonly ValidationIssue[] {
    return [
        ...validation.validateRequiredText({
            path: ["concessionName"],
            value,
            maxLength: concessionNameMaxLength(isAboveEuropeanThreshold),
        }),
        ...validation.validateMinLength({
            path: ["concessionName"],
            value,
            minLength: 10,
        }),
    ];
}

function validateJointConcedentOrganizationIds(
    jointConcedentOrganizationIds: readonly string[],
    concedentOrganizationId: string,
): readonly ValidationIssue[] {
    const isEachNamedOnce =
        new Set(jointConcedentOrganizationIds).size ===
        jointConcedentOrganizationIds.length;
    if (
        isEachNamedOnce &&
        !jointConcedentOrganizationIds.includes(concedentOrganizationId)
    ) {
        return [];
    }

    return [
        {
            path: ["jointConcedentOrganizationIds"],
            messageKeyword: validation.keywords.duplicate,
        },
    ];
}

function validateSubjectShortDescription(
    value: string | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (!isRequired && value == null) return [];
    const required = validation.validateRequiredText({
        path: ["subjectShortDescription"],
        value,
        maxLength: StringType.Text8000,
    });
    if (required.length > 0) return required;
    return validation.validateMinLength({
        path: ["subjectShortDescription"],
        value: value as string,
        minLength: 50,
    });
}

function validateObjectShortDescription(
    value: string | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (!isRequired && value == null) return [];
    const required = validation.validateRequiredText({
        path: ["objectShortDescription"],
        value,
        maxLength: StringType.Text8000,
    });
    if (required.length > 0) return required;
    return validation.validateMinLength({
        path: ["objectShortDescription"],
        value: value as string,
        minLength: 30,
    });
}

function validateConcessionTerritory(
    value: string | null | undefined,
    concessionSubjectType: ConcessionSubjectType | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (!isRequired && value == null) return [];
    if (concessionSubjectType === ConcessionSubjectType.Construction) {
        const required = validation.validateRequiredText({
            path: ["concessionTerritory"],
            value,
            maxLength: StringType.Text8000,
        });
        if (required.length > 0) return required;
    }

    if (value != null) {
        return validation.validateMinLength({
            path: ["concessionTerritory"],
            value: value as string,
            minLength: 20,
        });
    }

    return [];
}

function validateAccessoriesDescription(
    value: string | null | undefined,
    hasAccessories: boolean | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (!isRequired && value == null) return [];
    if (hasAccessories === true) {
        const required = validation.validateRequiredText({
            path: ["accessoriesDescription"],
            value,
            maxLength: StringType.Text20000,
        });
        if (required.length > 0) return required;
    }

    if (value != null) {
        return validation.validateMinLength({
            path: ["accessoriesDescription"],
            value: value as string,
            minLength: 20,
        });
    }

    return [];
}

function validateEuProjectInfo(
    value: string | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (!isRequired && value == null) return [];
    return validation.validateRequiredText({
        path: ["euProjectInfo"],
        value,
        maxLength: StringType.Text500,
    });
}

function validateNomenclatureId(
    value: string | null | undefined,
    options: {
        isRequired: boolean;
        path: string[];
        has: (id: string) => boolean;
    },
): readonly ValidationIssue[] {
    if (!options.isRequired && value == null) return [];
    if (!value?.trim()) {
        return [
            {
                path: options.path,
                messageKeyword: validation.keywords.required,
            },
        ];
    }
    if (!options.has(value)) {
        return [
            { path: options.path, messageKeyword: validation.keywords.invalid },
        ];
    }
    return [];
}

const MAX_CPV_ADDITIONAL = 10;
const MAX_BUSINESS_ACTIVITIES = 100;

function validateCpvAdditional(
    values: string[] | null | undefined,
    cpvMain: string | null | undefined,
): readonly ValidationIssue[] {
    if (values == null) return [];

    if (values.length > MAX_CPV_ADDITIONAL) {
        return [
            {
                path: ["cpvAdditional"],
                messageKeyword: validation.keywords.maxCount,
            },
        ];
    }

    const seen = new Set<string>();
    for (const value of values) {
        if (!cpvCodes.has(value)) {
            return [
                {
                    path: ["cpvAdditional"],
                    messageKeyword: validation.keywords.invalid,
                },
            ];
        }
        if (value === cpvMain || seen.has(value)) {
            return [
                {
                    path: ["cpvAdditional"],
                    messageKeyword: validation.keywords.duplicate,
                },
            ];
        }
        seen.add(value);
    }

    return [];
}

function validateBusinessActivities(
    activities: ProcedureBusinessActivity[] | null | undefined,
): readonly ValidationIssue[] {
    if (activities == null) return [];

    if (activities.length > MAX_BUSINESS_ACTIVITIES) {
        return [
            {
                path: ["businessActivities"],
                messageKeyword: validation.keywords.maxCount,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    const seenKeys = new Set<string>();

    activities.forEach((activity, index) => {
        if (seenKeys.has(activity.key)) {
            issues.push({
                path: ["businessActivities", String(index), "key"],
                messageKeyword: validation.keywords.duplicate,
            });
        }
        seenKeys.add(activity.key);

        issues.push(
            ...validation.validateRequiredText({
                path: ["businessActivities", String(index), "description"],
                value: activity.description,
                maxLength: StringType.Text1000,
            }),
        );
    });

    return issues;
}

function validationFailure(issues: readonly ValidationIssue[]): FailureResult {
    return failure({
        kind: failureKind.validation,
        messageKeyword:
            issues[0]?.messageKeyword ?? validation.keywords.invalid,
        issues,
    });
}

function isSameSet(left: readonly string[], right: readonly string[]): boolean {
    const rightSet = new Set(right);

    return (
        new Set(left).size === rightSet.size &&
        left.every((value) => rightSet.has(value))
    );
}

function isSameInstant(left: Date | null, right: Date | null): boolean {
    return left?.getTime() === right?.getTime();
}

function applyDefined<T>(current: T, incoming: T | undefined): T {
    return incoming !== undefined ? incoming : current;
}

function validateAwardCriteria(
    criteria: AwardCriterion[] | null | undefined,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (criteria == null) {
        if (!isRequired) return [];
        return [
            {
                path: ["awardCriteria"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }
    if (isRequired && criteria.length === 0) {
        return [
            {
                path: ["awardCriteria"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    for (const criterion of criteria) {
        if (!criterion.criterionName?.trim()) {
            issues.push({
                path: ["awardCriteria"],
                messageKeyword: validation.keywords.required,
            });
            break;
        }
    }
    if (issues.length > 0) {
        return issues;
    }
    const weightSum = criteria.reduce((acc, c) => acc + c.relativeWeight, 0);
    if (Math.abs(weightSum - 100) > 0.001) {
        return [
            {
                path: ["awardCriteria"],
                messageKeyword:
                    keywords.procedures.errors.awardCriteriaWeightsMustSum100,
            },
        ];
    }
    return [];
}
