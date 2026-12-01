import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { ConcedentType } from "@/building-blocks/domain/concedent-type";
import {
    ConcessionLaw,
    isLotFormConcessionLaw,
    isSpecialConcessionLaw,
    isSpecialConcessionLawAvailableToConcedent,
    type SpecialConcessionLaw,
} from "@/building-blocks/domain/concession-law";
import { concessionNameMaxLength } from "@/building-blocks/domain/concession-name-max-length";
import { ConcessionOrigin } from "@/building-blocks/domain/concession-origin";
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
    countries,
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
    AwardedParticipantRank,
    isValidAwardedParticipantRank,
} from "./awarded-participant-rank";
import { calculateContractEndsOn } from "./concession-contract-term";
import { ConcessionStatus } from "./concession-status";
import {
    ConcessionConstructionSubType,
    ConcessionServicesSubType,
} from "./concession-subject-sub-type";
import {
    ConcessionSubjectType,
    getSpecialLawSubjectType,
    isLegacyConcessionSubjectType,
    type ProcedureConcessionSubjectType,
} from "./concession-subject-type";

// Matches the `contractValueEur Decimal(15, 2)` column: 13 integer digits plus
// 2 fractional. Values beyond this would be silently rounded or rejected on write.
const MAX_CONTRACT_VALUE_EUR = 9_999_999_999_999.99;

const MAX_CONTRACT_DURATION_MONTHS = 420;

// The `contractDurationMonths Int` column's own ceiling, for the migrated terms
// the 420 months do not bound.
const MAX_CONTRACT_DURATION_COLUMN_VALUE = 2_147_483_647;

// The same 13-plus-2 ceiling the contract value carries, for the four amount
// columns the amendment notice reports: they are all Decimal(15, 2).
const MAX_AMOUNT_EUR = MAX_CONTRACT_VALUE_EUR;

const MAX_CPV_ADDITIONAL = 10;
const MAX_PLACES_OF_PERFORMANCE = 50;
const MAX_SERVICES = 100;
const MAX_ECONOMIC_ACTIVITIES = 100;

// Official Lot ID digit mapping (ДТС §9.2.2.4). The full identifier is
// `2[G][S][P]-[sequence]/DD.MM.YYYY`: "2" marks a concession lot ("1" a
// procedure lot), G the grantor (concedent) type, S the concession subject, P
// the below/above EU threshold.
const concessionLotTypeDigit = "2";

// A joint concession (чл. 17, ал. 6 ЗК) is held by several concedents, so its
// grantor is the agreement rather than either party's own type.
const jointGrantorTypeKey = "joint";

const grantorTypeDigits: Record<string, string> = {
    state: "1",
    municipal: "2",
    [jointGrantorTypeKey]: "3",
};

// The legacy subjects have no digit of their own: a migrated concession
// arrives with the Lot ID the previous registry gave it, and minting one for a
// subject the specification does not number fails loudly instead of guessing.
const subjectTypeDigits: Readonly<
    Partial<Record<ConcessionSubjectType, string>>
> = {
    [ConcessionSubjectType.Construction]: "1",
    [ConcessionSubjectType.Services]: "2",
    [ConcessionSubjectType.Use]: "3",
    [ConcessionSubjectType.MineralWater]: "4",
    [ConcessionSubjectType.SeaBeach]: "5",
    [ConcessionSubjectType.UndergroundResources]: "6",
    [ConcessionSubjectType.NaturalResources]: "7",
};

export interface ConcessionaireGroupMember {
    readonly name: string;
    readonly registrationData: string;
}

// One site the concession is performed at, replacing the three object-location
// columns: a concession may be performed in several settlements, and the first
// row is the primary site — what the public map pins and what a notice prints
// where it asks for one place. All three parts are nomenclature ids and all
// three are stated, because a notice binds them as index-aligned columns and a
// blank one would shift the rows under it.
export interface ConcessionPlaceOfPerformance {
    readonly settlement: string;
    readonly municipality: string;
    readonly nutsCode: string;
}

// A service included in the concession's subject. The key is the row's identity
// across the amendment copy: createAmendment carries it over, so the amendment
// notice pairs a changed row with the row it changed rather than pairing by
// position, where one insertion would misreport every row after it
// (docs/adr/0013-concession-amendment-publication-forms.md).
export interface ConcessionService {
    readonly key: string;
    readonly name: string;
    readonly cpvCode: string;
    readonly priceEur: number;
    readonly priceBgn?: number;
}

// A service row as it arrives from the author, where the price may still be
// blank. It is required, and the entity says so — a stored row's price is
// non-null because the notice binds it as an index-aligned column, so defaulting
// a blank to zero would publish a price nobody stated.
export interface ConcessionServiceInput {
    readonly key: string;
    readonly name: string;
    readonly cpvCode: string;
    readonly priceEur: number | null;
}

// An economic activity the concessionaire may carry out with the object of the
// concession. Keyed for the same reason a service is.
export interface ConcessionEconomicActivity {
    readonly key: string;
    readonly description: string;
}

export interface ConcessionProps extends IAuditedEntity {
    readonly id: string;
    readonly concedentOrganizationId: string;
    readonly law: ConcessionLaw;
    readonly origin: ConcessionOrigin;
    readonly status: ConcessionStatus;
    // Soft-delete marker, set only alongside a `Deleted` status. A background
    // job hard-deletes the row once this is old enough (see `ensureDeletable`).
    readonly deletedAt: Date | null;
    readonly procedureId: string | null;
    readonly procedurePublicationNumber: string | null;
    readonly publicationNumber: string | null;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isAboveEuropeanThreshold: boolean | null;
    readonly isMigrated: boolean;
    readonly basicDataEnrichedAt: Date | null;
    readonly legacyOjsNumber: string | null;
    readonly hasLegacyProcedureSubject: boolean;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly constructionSubTypes: string[];
    readonly servicesSubTypes: string[];
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: ConcessionPlaceOfPerformance[];
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly awardDecisionNumber: string | null;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: AwardedParticipantRank | null;
    readonly awardedParticipantRankOtherExplanation: string | null;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: string[];
    readonly estimatedValueEur: number | null;
    readonly estimatedValueBgn: number | null;
    readonly worksVolume: string | null;
    readonly services: ConcessionService[];
    readonly economicActivities: ConcessionEconomicActivity[];
    readonly investmentProgramAmountEur: number | null;
    readonly investmentProgramAmountBgn: number | null;
    readonly minimumConcessionRemunerationEur: number | null;
    readonly minimumConcessionRemunerationBgn: number | null;
    readonly concessionPaymentsEur: number | null;
    readonly concessionPaymentsBgn: number | null;
    readonly euFundedProject: boolean | null;
    readonly euProjectInformation: string | null;
    readonly concessionaireName: string | null;
    readonly concessionaireRegistrationData: string | null;
    readonly concessionaireNationality: string | null;
    readonly concessionaireIsGroup: boolean | null;
    readonly concessionaireGroupMembers: ConcessionaireGroupMember[] | null;
    readonly concessionaireGroupRepresentative: string | null;
    readonly contractValueEur: number | null;
    readonly contractValueBgn: number | null;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly contractDurationMonths: number | null;
    readonly initialContractDurationMonths: number | null;
    readonly terminatedOn: Date | null;
    readonly jointConcedents: readonly JointConcedent[];
    readonly amendmentOfConcessionId: string | null;
}

// Everything a completed procedure hands over. Copied once at creation: the
// concession never joins back to the procedure to display its own basic data.
export interface CreateConcessionFromProcedureInput {
    readonly concedentOrganizationId: string;
    readonly procedureId: string;
    readonly procedurePublicationNumber: string | null;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isAboveEuropeanThreshold: boolean;
    readonly concessionSubjectType: ProcedureConcessionSubjectType;
    readonly constructionSubTypes: string[];
    readonly servicesSubTypes: string[];
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: ConcessionPlaceOfPerformance[];
    readonly businessActivities: readonly string[];
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly awardDecisionNumber: string | null;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: AwardedParticipantRank | null;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: string[];
    readonly estimatedValueEur: number | null;
    readonly services: readonly Omit<ConcessionService, "key" | "priceBgn">[];
    readonly euFundedProject: boolean | null;
    readonly euProjectInformation: string | null;
    readonly concessionaireName: string;
    readonly concessionaireRegistrationData: string;
    readonly concessionaireNationality: string;
    readonly concessionaireIsGroup: boolean;
    readonly concessionaireGroupMembers: ConcessionaireGroupMember[];
    readonly concessionaireGroupRepresentative: string | null;
    readonly contractValueEur: number | null;
    readonly contractDurationMonths: number | null;
    readonly jointConcedents: readonly JointConcedent[];
}

export interface CreateConcessionInput {
    readonly concedentOrganizationId: string;
    readonly law: SpecialConcessionLaw;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly concedentType: ConcedentType;
}

export interface CreateAnnex4ExceptionConcessionInput {
    readonly concedentOrganizationId: string;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly isAboveEuropeanThreshold: boolean;
}

// The subject of a concession that chooses it in its basic data — one under
// Приложение № 4, or a procedure-born draft migrated without its legacy
// subject. Each sub-type list is kept only under its own subject.
export interface ConcessionSubjectInput {
    readonly concessionSubjectType: ProcedureConcessionSubjectType | null;
    readonly constructionSubTypes: string[];
    readonly servicesSubTypes: string[];
}

// The contract term and value. Split out from the input below only so the two
// validators can be handed exactly the fields they check — the input is one and
// so is the method that takes it.
interface ConcessionContractFields {
    readonly contractValueEur: number | null;
    readonly contractSignedOn: Date | null;
    readonly contractStartsOn: Date | null;
    readonly contractDurationMonths: number | null;
}

// What the register records about the concession itself, beside its name.
interface ConcessionDataFields {
    readonly subjectShortDescription: string | null;
    readonly objectShortDescription: string | null;
    readonly concessionTerritory: string | null;
    readonly placesOfPerformance: ConcessionPlaceOfPerformance[];
    readonly geoLat: number | null;
    readonly geoLng: number | null;
    readonly awardDecisionNumber: string | null;
    readonly awardDecisionDate: Date | null;
    readonly awardedParticipantRank: AwardedParticipantRank | null;
    readonly awardedParticipantRankOtherExplanation: string | null;
    readonly mainCpvCode: string | null;
    readonly additionalCpvCodes: string[];
    readonly estimatedValueEur: number | null;
    readonly worksVolume: string | null;
    readonly services: ConcessionServiceInput[];
    readonly economicActivities: ConcessionEconomicActivity[];
    readonly investmentProgramAmountEur: number | null;
    readonly minimumConcessionRemunerationEur: number | null;
    readonly concessionPaymentsEur: number | null;
    readonly euFundedProject: boolean | null;
    readonly euProjectInformation: string | null;
    readonly concessionaireName: string | null;
    readonly concessionaireRegistrationData: string | null;
    readonly concessionaireNationality: string | null;
    readonly concessionaireIsGroup: boolean | null;
    readonly concessionaireGroupMembers: ConcessionaireGroupMember[] | null;
    readonly concessionaireGroupRepresentative: string | null;
}

// Everything a concession's author owns while it is a draft, under every law.
// A ЗК concession is created from its procedure and its signed decision, so it
// starts out holding what the procedure said — but from then on the register's
// entry is the register's own record, and correcting it is what an amendment is
// for. `applyAmendment` merges back exactly this set, so a field can only ever
// come back through the door it went out of.
export interface ConcessionUpdateBasicDataInput
    extends ConcessionContractFields,
        ConcessionDataFields {
    readonly concessionName: string;
    readonly concedentName: string;
    readonly jointConcedentNames: readonly JointConcedent[];
    // Only a concession that chooses its subject may state it; every other one
    // derives its subject and is refused one.
    readonly subject?: ConcessionSubjectInput;
}

export interface ConcessionUpdateSpecialLawBasicDataInput {
    readonly concessionName: string;
    readonly concedentName: string;
    readonly geoLat: number | null;
    readonly geoLng: number | null;
}

// The original's current term, read by the caller because an amendment cannot
// see its original. An amendment may keep a term the original already holds
// above the extension limit, but never raise it
// (docs/adr/0040-concession-term-extension-limit.md).
export interface ConcessionAmendmentTermContext {
    readonly originalContractDurationMonths?: number | null;
}

export interface ConcessionUpdateBasicDataOptions
    extends ConcessionAmendmentTermContext {
    // Whether the chosen subject and its sub-types are read-only because an
    // award notice exists above the European threshold. Computed by the caller:
    // the concession cannot see its publications
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    readonly isSubjectLocked?: boolean;
}

interface ConcessionPublishedSubject {
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly constructionSubTypes: readonly string[];
    readonly servicesSubTypes: readonly string[];
}

export interface ConcessionContractTermLimit {
    readonly initialMonths: number;
    readonly maxMonths: number;
}

interface ConcessionValidationRules {
    readonly isRequired: boolean;
    readonly isMigrated: boolean;
    readonly isAwardedParticipantRankRequired: boolean;
    readonly isContractTermBounded: boolean;
    readonly contractTermLimit: ConcessionContractTermLimit | null;
}

export interface OpenConcessionInput {
    readonly concedentType: string;
    // The allocated sequence the Lot ID is minted from, allocated inside the
    // publish transaction so a rollback leaves no gap.
    readonly sequence: number | null;
    readonly publishedAt: Date;
}

export interface TerminateConcessionInput {
    // Taken as input rather than read off a clock, as the publication date is,
    // so the caller decides the day the register records.
    readonly terminatedOn: Date;
}

export interface DeleteConcessionInput {
    readonly deletedAt: Date;
}

export class Concession extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concedentOrganizationId: string;
    private readonly _law: ConcessionLaw;
    private readonly _origin: ConcessionOrigin;
    private _status: ConcessionStatus;
    private _deletedAt: Date | null;
    private readonly _procedureId: string | null;
    private readonly _procedurePublicationNumber: string | null;
    private _publicationNumber: string | null;
    private _concessionName: string;
    private _concedentName: string;
    private readonly _isAboveEuropeanThreshold: boolean | null;
    private readonly _isMigrated: boolean;
    private _basicDataEnrichedAt: Date | null;
    private readonly _legacyOjsNumber: string | null;
    private readonly _hasLegacyProcedureSubject: boolean;
    private _concessionSubjectType: ConcessionSubjectType | null;
    private _constructionSubTypes: string[];
    private _servicesSubTypes: string[];
    private _subjectShortDescription: string | null;
    private _objectShortDescription: string | null;
    private _concessionTerritory: string | null;
    private _placesOfPerformance: ConcessionPlaceOfPerformance[];
    private _geoLat: number | null;
    private _geoLng: number | null;
    private _awardDecisionNumber: string | null;
    private _awardDecisionDate: Date | null;
    private _awardedParticipantRank: AwardedParticipantRank | null;
    private _awardedParticipantRankOtherExplanation: string | null;
    private _mainCpvCode: string | null;
    private _additionalCpvCodes: string[];
    private _estimatedValueEur: number | null;
    private readonly _estimatedValueBgn: number | null;
    private _worksVolume: string | null;
    private _services: ConcessionService[];
    private _economicActivities: ConcessionEconomicActivity[];
    private _investmentProgramAmountEur: number | null;
    private _minimumConcessionRemunerationEur: number | null;
    private _concessionPaymentsEur: number | null;
    private readonly _investmentProgramAmountBgn: number | null;
    private readonly _minimumConcessionRemunerationBgn: number | null;
    private readonly _concessionPaymentsBgn: number | null;
    private _euFundedProject: boolean | null;
    private _euProjectInformation: string | null;
    private _concessionaireName: string | null;
    private _concessionaireRegistrationData: string | null;
    private _concessionaireNationality: string | null;
    private _concessionaireIsGroup: boolean | null;
    private _concessionaireGroupMembers: ConcessionaireGroupMember[] | null;
    private _concessionaireGroupRepresentative: string | null;
    private _contractValueEur: number | null;
    private readonly _contractValueBgn: number | null;
    private _contractSignedOn: Date | null;
    private _contractStartsOn: Date | null;
    private _contractDurationMonths: number | null;
    private _initialContractDurationMonths: number | null;
    private _terminatedOn: Date | null;
    private _jointConcedents: readonly JointConcedent[];
    private readonly _amendmentOfConcessionId: string | null;

    public constructor(props: ConcessionProps) {
        super(props);
        this._id = props.id;
        this._concedentOrganizationId = props.concedentOrganizationId;
        this._law = props.law;
        this._origin = props.origin;
        this._status = props.status;
        this._deletedAt = props.deletedAt ? new Date(props.deletedAt) : null;
        this._procedureId = props.procedureId;
        this._procedurePublicationNumber = props.procedurePublicationNumber;
        this._publicationNumber = props.publicationNumber;
        this._concessionName = props.concessionName;
        this._concedentName = props.concedentName;
        this._isAboveEuropeanThreshold = props.isAboveEuropeanThreshold;
        this._isMigrated = props.isMigrated;
        this._basicDataEnrichedAt = props.basicDataEnrichedAt;
        this._legacyOjsNumber = props.legacyOjsNumber;
        this._hasLegacyProcedureSubject = props.hasLegacyProcedureSubject;
        this._concessionSubjectType = props.concessionSubjectType;
        this._constructionSubTypes = [...props.constructionSubTypes];
        this._servicesSubTypes = [...props.servicesSubTypes];
        this._subjectShortDescription = props.subjectShortDescription;
        this._objectShortDescription = props.objectShortDescription;
        this._concessionTerritory = props.concessionTerritory;
        this._placesOfPerformance = props.placesOfPerformance.map((place) => ({
            ...place,
        }));
        this._geoLat = props.geoLat;
        this._geoLng = props.geoLng;
        this._awardDecisionNumber = props.awardDecisionNumber;
        this._awardDecisionDate = props.awardDecisionDate
            ? new Date(props.awardDecisionDate)
            : null;
        this._awardedParticipantRank = props.awardedParticipantRank;
        this._awardedParticipantRankOtherExplanation =
            props.awardedParticipantRankOtherExplanation;
        this._mainCpvCode = props.mainCpvCode;
        this._additionalCpvCodes = [...props.additionalCpvCodes];
        this._estimatedValueEur = props.estimatedValueEur;
        this._estimatedValueBgn = props.estimatedValueBgn;
        this._worksVolume = props.worksVolume;
        this._services = props.services.map((service) => ({ ...service }));
        this._economicActivities = props.economicActivities.map((activity) => ({
            ...activity,
        }));
        this._investmentProgramAmountEur = props.investmentProgramAmountEur;
        this._minimumConcessionRemunerationEur =
            props.minimumConcessionRemunerationEur;
        this._concessionPaymentsEur = props.concessionPaymentsEur;
        this._investmentProgramAmountBgn = props.investmentProgramAmountBgn;
        this._minimumConcessionRemunerationBgn =
            props.minimumConcessionRemunerationBgn;
        this._concessionPaymentsBgn = props.concessionPaymentsBgn;
        this._euFundedProject = props.euFundedProject;
        this._euProjectInformation = props.euProjectInformation;
        this._concessionaireName = props.concessionaireName;
        this._concessionaireRegistrationData =
            props.concessionaireRegistrationData;
        this._concessionaireNationality = props.concessionaireNationality;
        this._concessionaireIsGroup = props.concessionaireIsGroup;
        this._concessionaireGroupMembers = props.concessionaireGroupMembers
            ? props.concessionaireGroupMembers.map((member) => ({ ...member }))
            : null;
        this._concessionaireGroupRepresentative =
            props.concessionaireGroupRepresentative;
        this._contractValueEur = props.contractValueEur;
        this._contractValueBgn = props.contractValueBgn;
        this._contractSignedOn = props.contractSignedOn
            ? new Date(props.contractSignedOn)
            : null;
        this._contractStartsOn = props.contractStartsOn
            ? new Date(props.contractStartsOn)
            : null;
        this._contractDurationMonths = props.contractDurationMonths;
        this._initialContractDurationMonths =
            props.initialContractDurationMonths;
        this._terminatedOn = props.terminatedOn
            ? new Date(props.terminatedOn)
            : null;
        this._jointConcedents = copyJointConcedents(props.jointConcedents);
        this._amendmentOfConcessionId = props.amendmentOfConcessionId;
    }

    public get id(): string {
        return this._id;
    }

    public get concedentOrganizationId(): string {
        return this._concedentOrganizationId;
    }

    public get law(): ConcessionLaw {
        return this._law;
    }

    public get origin(): ConcessionOrigin {
        return this._origin;
    }

    public get status(): ConcessionStatus {
        return this._status;
    }

    public get deletedAt(): Date | null {
        return this._deletedAt ? new Date(this._deletedAt) : null;
    }

    public get procedureId(): string | null {
        return this._procedureId;
    }

    public get procedurePublicationNumber(): string | null {
        return this._procedurePublicationNumber;
    }

    public get publicationNumber(): string | null {
        return this._publicationNumber;
    }

    public get concessionName(): string {
        return this._concessionName;
    }

    public get concedentName(): string {
        return this._concedentName;
    }

    public get isAboveEuropeanThreshold(): boolean | null {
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
        return (
            this._isMigrated &&
            this._basicDataEnrichedAt === null &&
            this._status === ConcessionStatus.Open
        );
    }

    public get hasLegacyProcedureSubject(): boolean {
        return this._hasLegacyProcedureSubject;
    }

    public get isSubjectChosen(): boolean {
        return this.isAnnex4Exception || this._hasLegacyProcedureSubject;
    }

    // «За концесионер е определен» is required to publish for a procedure-born
    // ЗК concession, whose procedure always decided it; a migrated concession
    // awarded after a procedure the previous registry does not hold is held
    // to the same rule. Under Приложение № 4 it stays optional, and under ЗВ
    // and ЗУЧК the award form asks it itself
    // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
    public get isAwardedParticipantRankRequired(): boolean {
        return (
            this._origin === ConcessionOrigin.Procedure ||
            this._origin === ConcessionOrigin.LegacyProcedure
        );
    }

    public get concessionSubjectType(): ConcessionSubjectType | null {
        return this._concessionSubjectType;
    }

    public get constructionSubTypes(): string[] {
        return [...this._constructionSubTypes];
    }

    public get servicesSubTypes(): string[] {
        return [...this._servicesSubTypes];
    }

    public get subjectShortDescription(): string | null {
        return this._subjectShortDescription;
    }

    public get placesOfPerformance(): readonly ConcessionPlaceOfPerformance[] {
        return this._placesOfPerformance;
    }

    public get awardDecisionNumber(): string | null {
        return this._awardDecisionNumber;
    }

    public get awardDecisionDate(): Date | null {
        return this._awardDecisionDate;
    }

    public get awardedParticipantRank(): AwardedParticipantRank | null {
        return this._awardedParticipantRank;
    }

    public get awardedParticipantRankOtherExplanation(): string | null {
        return this._awardedParticipantRankOtherExplanation;
    }

    public get mainCpvCode(): string | null {
        return this._mainCpvCode;
    }

    public get additionalCpvCodes(): readonly string[] {
        return this._additionalCpvCodes;
    }

    public get estimatedValueEur(): number | null {
        return this._estimatedValueEur;
    }

    public get estimatedValueBgn(): number | null {
        return this._estimatedValueBgn;
    }

    public get worksVolume(): string | null {
        return this._worksVolume;
    }

    public get services(): readonly ConcessionService[] {
        return this._services;
    }

    public get economicActivities(): readonly ConcessionEconomicActivity[] {
        return this._economicActivities;
    }

    public get investmentProgramAmountEur(): number | null {
        return this._investmentProgramAmountEur;
    }

    public get investmentProgramAmountBgn(): number | null {
        return this._investmentProgramAmountBgn;
    }

    public get minimumConcessionRemunerationEur(): number | null {
        return this._minimumConcessionRemunerationEur;
    }

    public get minimumConcessionRemunerationBgn(): number | null {
        return this._minimumConcessionRemunerationBgn;
    }

    public get concessionPaymentsEur(): number | null {
        return this._concessionPaymentsEur;
    }

    public get concessionPaymentsBgn(): number | null {
        return this._concessionPaymentsBgn;
    }

    public get euFundedProject(): boolean | null {
        return this._euFundedProject;
    }

    public get euProjectInformation(): string | null {
        return this._euProjectInformation;
    }

    public get objectShortDescription(): string | null {
        return this._objectShortDescription;
    }

    public get concessionTerritory(): string | null {
        return this._concessionTerritory;
    }

    public get geoLat(): number | null {
        return this._geoLat;
    }

    public get geoLng(): number | null {
        return this._geoLng;
    }

    public get concessionaireName(): string | null {
        return this._concessionaireName;
    }

    public get concessionaireRegistrationData(): string | null {
        return this._concessionaireRegistrationData;
    }

    public get concessionaireNationality(): string | null {
        return this._concessionaireNationality;
    }

    public get concessionaireIsGroup(): boolean | null {
        return this._concessionaireIsGroup;
    }

    public get concessionaireGroupMembers():
        | ConcessionaireGroupMember[]
        | null {
        return this._concessionaireGroupMembers
            ? this._concessionaireGroupMembers.map((member) => ({ ...member }))
            : null;
    }

    public get concessionaireGroupRepresentative(): string | null {
        return this._concessionaireGroupRepresentative;
    }

    public get contractValueEur(): number | null {
        return this._contractValueEur;
    }

    public get contractValueBgn(): number | null {
        return this._contractValueBgn;
    }

    public get contractSignedOn(): Date | null {
        return this._contractSignedOn ? new Date(this._contractSignedOn) : null;
    }

    public get contractStartsOn(): Date | null {
        return this._contractStartsOn ? new Date(this._contractStartsOn) : null;
    }

    public get contractDurationMonths(): number | null {
        return this._contractDurationMonths;
    }

    public get initialContractDurationMonths(): number | null {
        return this._initialContractDurationMonths;
    }

    public get terminatedOn(): Date | null {
        return this._terminatedOn ? new Date(this._terminatedOn) : null;
    }

    public get jointConcedents(): readonly JointConcedent[] {
        return this._jointConcedents;
    }

    public get jointConcedentOrganizationIds(): readonly string[] {
        return this._jointConcedents.map((row) => row.organizationId);
    }

    public get amendmentOfConcessionId(): string | null {
        return this._amendmentOfConcessionId;
    }

    public get isAmendment(): boolean {
        return this._amendmentOfConcessionId !== null;
    }

    // The law, not the origin: a ЗК concession may be procedure-born or created
    // under Приложение № 4, and both answer true here.
    public get isZkConcession(): boolean {
        return this._law === ConcessionLaw.Zk;
    }

    // Under ЗУЧК, ЗПБ and ЗВ the publication form of the law is the record, so
    // the register keeps only the name and the point on the map
    // (docs/adr/0037-special-law-concession-basic-data-reduction.md).
    public get isSpecialLawConcession(): boolean {
        return isSpecialConcessionLaw(this._law);
    }

    // Read off the persisted origin rather than off the procedure reference,
    // which an amendment never carries
    // (docs/adr/0023-zk-annex4-exception-concessions.md).
    public get isAnnex4Exception(): boolean {
        return this._origin === ConcessionOrigin.Annex4Exception;
    }

    public get isJointConcession(): boolean {
        return this._jointConcedents.length > 0;
    }

    public get contractEndsOn(): Date | null {
        return calculateContractEndsOn(
            this._contractStartsOn,
            this._contractDurationMonths,
        );
    }

    // The concession a completed procedure produces. Law is ЗК by construction
    // and the threshold comes from the procedure, so the `ЗК ⟺ born from a
    // procedure` invariant holds without a conditional. The joint pairing is
    // copied too: the inherited grantor digit and the award notice's other
    // authorities all depend on it.
    public static createFromProcedure(
        input: CreateConcessionFromProcedureInput,
    ): Result<{ concession: Concession }> {
        const concessionName = input.concessionName.trim();
        const issues = validateConcessionName(
            concessionName,
            input.isAboveEuropeanThreshold,
        );

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success({
            concession: new Concession({
                id: createUuid(),
                concedentOrganizationId: input.concedentOrganizationId,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Procedure,
                status: ConcessionStatus.Draft,
                deletedAt: null,
                procedureId: input.procedureId,
                procedurePublicationNumber: input.procedurePublicationNumber,
                publicationNumber: null,
                concessionName,
                concedentName: input.concedentName.trim(),
                isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
                // New data even when the procedure was migrated: the concession
                // is created in this registry, after go-live. Only a procedure
                // migrated as closed holds a legacy subject, and its completion
                // never creates a concession, so the subject is copied as is.
                isMigrated: false,
                basicDataEnrichedAt: null,
                legacyOjsNumber: null,
                hasLegacyProcedureSubject: false,
                concessionSubjectType: input.concessionSubjectType,
                constructionSubTypes: [...input.constructionSubTypes],
                servicesSubTypes: [...input.servicesSubTypes],
                subjectShortDescription: input.subjectShortDescription,
                objectShortDescription: input.objectShortDescription,
                concessionTerritory: input.concessionTerritory,
                placesOfPerformance: input.placesOfPerformance.map((place) => ({
                    ...place,
                })),
                geoLat: input.geoLat,
                geoLng: input.geoLng,
                awardDecisionNumber: input.awardDecisionNumber,
                awardDecisionDate: input.awardDecisionDate,
                awardedParticipantRank: input.awardedParticipantRank,
                awardedParticipantRankOtherExplanation: null,
                mainCpvCode: input.mainCpvCode,
                additionalCpvCodes: [...input.additionalCpvCodes],
                estimatedValueEur: input.estimatedValueEur,
                estimatedValueBgn: null,
                worksVolume: null,
                services: toServicesFromProcedure(input.services),
                economicActivities: toEconomicActivitiesFromProcedure(
                    input.businessActivities,
                ),
                investmentProgramAmountEur: null,
                minimumConcessionRemunerationEur: null,
                concessionPaymentsEur: null,
                investmentProgramAmountBgn: null,
                minimumConcessionRemunerationBgn: null,
                concessionPaymentsBgn: null,
                euFundedProject: input.euFundedProject,
                euProjectInformation:
                    input.euFundedProject === true
                        ? input.euProjectInformation
                        : null,
                concessionaireName: input.concessionaireName,
                concessionaireRegistrationData:
                    input.concessionaireRegistrationData,
                concessionaireNationality: input.concessionaireNationality,
                concessionaireIsGroup: input.concessionaireIsGroup,
                concessionaireGroupMembers:
                    input.concessionaireGroupMembers.map((member) => ({
                        ...member,
                    })),
                concessionaireGroupRepresentative:
                    input.concessionaireGroupRepresentative,
                contractValueEur: input.contractValueEur,
                contractValueBgn: null,
                contractSignedOn: null,
                contractStartsOn: null,
                contractDurationMonths: input.contractDurationMonths,
                initialContractDurationMonths: null,
                terminatedOn: null,
                jointConcedents: copyJointConcedents(input.jointConcedents),
                amendmentOfConcessionId: null,
            }),
        });
    }

    // The concession an author records directly under a special law. ЗК is
    // refused here: a ЗК concession is either born from a completed procedure
    // or created through `createAnnex4Exception`. The subject follows from the
    // law, and a special-law concession is never above the European threshold
    // and never joint.
    public static create(
        input: CreateConcessionInput,
    ): Result<{ concession: Concession }> {
        if (!isSpecialConcessionLaw(input.law)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.manualCreationLawUnsupported,
            });
        }

        if (
            !isSpecialConcessionLawAvailableToConcedent(
                input.law,
                input.concedentType,
            )
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .manualCreationLawUnavailableForMunicipalConcedent,
            });
        }

        const concessionName = input.concessionName.trim();
        const issues = validateConcessionName(concessionName, null);

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success({
            concession: new Concession({
                id: createUuid(),
                concedentOrganizationId: input.concedentOrganizationId,
                law: input.law,
                origin: ConcessionOrigin.SpecialLaw,
                status: ConcessionStatus.Draft,
                deletedAt: null,
                procedureId: null,
                procedurePublicationNumber: null,
                publicationNumber: null,
                concessionName,
                concedentName: input.concedentName.trim(),
                isAboveEuropeanThreshold: null,
                isMigrated: false,
                basicDataEnrichedAt: null,
                legacyOjsNumber: null,
                hasLegacyProcedureSubject: false,
                concessionSubjectType: getSpecialLawSubjectType(input.law),
                constructionSubTypes: [],
                servicesSubTypes: [],
                subjectShortDescription: null,
                objectShortDescription: null,
                concessionTerritory: null,
                placesOfPerformance: [],
                geoLat: null,
                geoLng: null,
                awardDecisionNumber: null,
                awardDecisionDate: null,
                awardedParticipantRank: null,
                awardedParticipantRankOtherExplanation: null,
                mainCpvCode: null,
                additionalCpvCodes: [],
                estimatedValueEur: null,
                estimatedValueBgn: null,
                worksVolume: null,
                services: [],
                economicActivities: [],
                investmentProgramAmountEur: null,
                minimumConcessionRemunerationEur: null,
                concessionPaymentsEur: null,
                investmentProgramAmountBgn: null,
                minimumConcessionRemunerationBgn: null,
                concessionPaymentsBgn: null,
                euFundedProject: null,
                euProjectInformation: null,
                concessionaireName: null,
                concessionaireRegistrationData: null,
                concessionaireNationality: null,
                concessionaireIsGroup: null,
                concessionaireGroupMembers: null,
                concessionaireGroupRepresentative: null,
                contractValueEur: null,
                contractValueBgn: null,
                contractSignedOn: null,
                contractStartsOn: null,
                contractDurationMonths: null,
                initialContractDurationMonths: null,
                terminatedOn: null,
                jointConcedents: [],
                amendmentOfConcessionId: null,
            }),
        });
    }

    // A ЗК concession awarded by contract without a procedure, under Приложение
    // № 4 към чл. 26 ЗК. The threshold is the only fact fixed here and it never
    // moves: it routes the publication forms. The subject has no source yet and
    // is chosen in the basic data, so it starts out null; the publish gate
    // requires it (docs/adr/0023-zk-annex4-exception-concessions.md).
    public static createAnnex4Exception(
        input: CreateAnnex4ExceptionConcessionInput,
    ): Result<{ concession: Concession }> {
        const concessionName = input.concessionName.trim();
        const issues = validateConcessionName(
            concessionName,
            input.isAboveEuropeanThreshold,
        );

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success({
            concession: new Concession({
                id: createUuid(),
                concedentOrganizationId: input.concedentOrganizationId,
                law: ConcessionLaw.Zk,
                origin: ConcessionOrigin.Annex4Exception,
                status: ConcessionStatus.Draft,
                deletedAt: null,
                procedureId: null,
                procedurePublicationNumber: null,
                publicationNumber: null,
                concessionName,
                concedentName: input.concedentName.trim(),
                isAboveEuropeanThreshold: input.isAboveEuropeanThreshold,
                isMigrated: false,
                basicDataEnrichedAt: null,
                legacyOjsNumber: null,
                hasLegacyProcedureSubject: false,
                concessionSubjectType: null,
                constructionSubTypes: [],
                servicesSubTypes: [],
                subjectShortDescription: null,
                objectShortDescription: null,
                concessionTerritory: null,
                placesOfPerformance: [],
                geoLat: null,
                geoLng: null,
                awardDecisionNumber: null,
                awardDecisionDate: null,
                awardedParticipantRank: null,
                awardedParticipantRankOtherExplanation: null,
                mainCpvCode: null,
                additionalCpvCodes: [],
                estimatedValueEur: null,
                estimatedValueBgn: null,
                worksVolume: null,
                services: [],
                economicActivities: [],
                investmentProgramAmountEur: null,
                minimumConcessionRemunerationEur: null,
                concessionPaymentsEur: null,
                investmentProgramAmountBgn: null,
                minimumConcessionRemunerationBgn: null,
                concessionPaymentsBgn: null,
                euFundedProject: null,
                euProjectInformation: null,
                concessionaireName: null,
                concessionaireRegistrationData: null,
                concessionaireNationality: null,
                concessionaireIsGroup: null,
                concessionaireGroupMembers: null,
                concessionaireGroupRepresentative: null,
                contractValueEur: null,
                contractValueBgn: null,
                contractSignedOn: null,
                contractStartsOn: null,
                contractDurationMonths: null,
                initialContractDurationMonths: null,
                terminatedOn: null,
                jointConcedents: [],
                amendmentOfConcessionId: null,
            }),
        });
    }

    // An amendment is an isolated, editable copy of this concession, used to
    // record a допълнително споразумение and announce it on its own notice. Only
    // a concession in force can be amended; the copy holds DRAFT status so the
    // whole existing draft-edit pipeline makes it editable in isolation, and
    // points back at this original via amendmentOfConcessionId.
    //
    // Every business field is copied verbatim, publicationNumber included: the
    // amendment is not a new register entry but the same concession being
    // edited, and under apply-back the original keeps its own number, so the copy
    // is never the source of one. procedureId is the single exception and stays
    // null — see `isZkConcession` and the CHECK the migration recreates.
    //
    // Audit fields are stamped by the infrastructure layer, so the amendment
    // records whoever created it. An amendment of an amendment is refused
    // outright: the chain back to the register entry must stay one link long,
    // because apply-back merges a copy onto its original and nothing further.
    public ensureAmendable(): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        if (this._status !== ConcessionStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.amendmentRequiresOpenStatus,
            });
        }

        if (this._amendmentOfConcessionId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.concessionAlreadyAmendment,
            });
        }

        return success();
    }

    public createAmendment(): Result<{ amendment: Concession }> {
        const amendableResult = this.ensureAmendable();
        if (!amendableResult.isSuccess) {
            return amendableResult;
        }

        return success({ amendment: this.copyAsAmendment() });
    }

    // A migrated ЗПБ or ЗВ concession is enriched through an amendment working
    // copy, so that its Формуляр is corrected with the basic data
    // (docs/adr/migration/migration-0005-migrated-records-basic-data-enrichment.md).
    // The copy is created while the original is still blocked, which is the one
    // state an ordinary amendment is refused in.
    public createEnrichmentWorkingCopy(): Result<{ amendment: Concession }> {
        if (!this.isEnrichedThroughWorkingCopy) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.migratedRecord.errors.workingCopyNotAvailable,
            });
        }

        return success({ amendment: this.copyAsAmendment() });
    }

    // Under ЗПБ and ЗВ the Формуляр is the basic data (ADR 0037), so a migrated
    // record awaiting enrichment is enriched through a working copy instead of
    // the reduced save. While it is, the working copy cannot be discarded and
    // needs no document.
    public get isEnrichedThroughWorkingCopy(): boolean {
        return this.isAwaitingEnrichment && isLotFormConcessionLaw(this._law);
    }

    public ensureAmendmentDiscardable(): Result {
        if (this.isEnrichedThroughWorkingCopy) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.migratedRecord.errors.workingCopyNotDiscardable,
            });
        }

        return success();
    }

    private copyAsAmendment(): Concession {
        return new Concession({
            id: createUuid(),
            concedentOrganizationId: this._concedentOrganizationId,
            law: this._law,
            origin: this._origin,
            status: ConcessionStatus.Draft,
            deletedAt: null,
            procedureId: null,
            procedurePublicationNumber: this._procedurePublicationNumber,
            publicationNumber: this._publicationNumber,
            concessionName: this._concessionName,
            concedentName: this._concedentName,
            isAboveEuropeanThreshold: this._isAboveEuropeanThreshold,
            // The working copy of a migrated concession is that same record
            // being changed, so it is held to the same rules.
            isMigrated: this._isMigrated,
            basicDataEnrichedAt: null,
            legacyOjsNumber: this._legacyOjsNumber,
            hasLegacyProcedureSubject: this._hasLegacyProcedureSubject,
            concessionSubjectType: this._concessionSubjectType,
            constructionSubTypes: [...this._constructionSubTypes],
            servicesSubTypes: [...this._servicesSubTypes],
            subjectShortDescription: this._subjectShortDescription,
            objectShortDescription: this._objectShortDescription,
            concessionTerritory: this._concessionTerritory,
            placesOfPerformance: this._placesOfPerformance.map((place) => ({
                ...place,
            })),
            geoLat: this._geoLat,
            geoLng: this._geoLng,
            awardDecisionNumber: this._awardDecisionNumber,
            awardDecisionDate: this._awardDecisionDate,
            awardedParticipantRank: this._awardedParticipantRank,
            awardedParticipantRankOtherExplanation:
                this._awardedParticipantRankOtherExplanation,
            mainCpvCode: this._mainCpvCode,
            additionalCpvCodes: [...this._additionalCpvCodes],
            estimatedValueEur: this._estimatedValueEur,
            estimatedValueBgn: null,
            worksVolume: this._worksVolume,
            services: this._services.map(toEuroOnlyService),
            economicActivities: this._economicActivities.map((activity) => ({
                ...activity,
            })),
            investmentProgramAmountEur: this._investmentProgramAmountEur,
            investmentProgramAmountBgn: null,
            minimumConcessionRemunerationEur:
                this._minimumConcessionRemunerationEur,
            minimumConcessionRemunerationBgn: null,
            concessionPaymentsEur: this._concessionPaymentsEur,
            concessionPaymentsBgn: null,
            euFundedProject: this._euFundedProject,
            euProjectInformation: this._euProjectInformation,
            concessionaireName: this._concessionaireName,
            concessionaireRegistrationData:
                this._concessionaireRegistrationData,
            concessionaireNationality: this._concessionaireNationality,
            concessionaireIsGroup: this._concessionaireIsGroup,
            concessionaireGroupMembers: this._concessionaireGroupMembers
                ? this._concessionaireGroupMembers.map((member) => ({
                      ...member,
                  }))
                : null,
            concessionaireGroupRepresentative:
                this._concessionaireGroupRepresentative,
            contractValueEur: this._contractValueEur,
            contractValueBgn: null,
            contractSignedOn: this._contractSignedOn,
            contractStartsOn: this._contractStartsOn,
            contractDurationMonths: this._contractDurationMonths,
            initialContractDurationMonths: this._initialContractDurationMonths,
            terminatedOn: null,
            jointConcedents: copyJointConcedents(this._jointConcedents),
            amendmentOfConcessionId: this._id,
        });
    }

    // Discarding is deliberately narrow: only an amendment may ever be
    // discarded — an original is a published register entry and must survive any
    // discard — and only while the amendment is still a draft, because leaving
    // DRAFT means its notice is already in the publication pipeline. Yields the
    // original the discard frees up to be amended again.
    public ensureDiscardableAmendment(): Result<{
        originalConcessionId: string;
    }> {
        if (this._amendmentOfConcessionId === null) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.notAnAmendment,
            });
        }

        if (this._status !== ConcessionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.amendmentDiscardRequiresDraft,
            });
        }

        return success({
            originalConcessionId: this._amendmentOfConcessionId,
        });
    }

    // Merges a published amendment's edits back onto this original, in place.
    // Exactly the fields the amendment could edit are merged: every field
    // `updateConcessionBasicData` writes, or under a special law only the name
    // and the point on the map `updateSpecialLawBasicData` writes, since there
    // the rest changes in the notice itself. An amendment that announced a
    // change in a published notice must not have it dropped here.
    // Status, publicationNumber and publishedAt are untouched — the original
    // stays in force and keeps its Lot ID. Under Приложение № 4 the sub-types
    // are basic data and come back too; the subject never does, because the Lot
    // ID encodes it.
    //
    // Merging the enrichment working copy is what enriches the original, so it
    // stays blocked until the merge has really happened.
    public applyAmendment(amendment: Concession, appliedAt: Date): Result {
        if (amendment.amendmentOfConcessionId !== this._id) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.notAnAmendment,
            });
        }

        if (this.isEnrichedThroughWorkingCopy) {
            this._basicDataEnrichedAt = appliedAt;
        }

        this._concessionName = amendment.concessionName;
        this._concedentName = amendment.concedentName;
        this._jointConcedents = renameJointConcedents(
            this._jointConcedents,
            amendment.jointConcedents,
        );
        this._geoLat = amendment.geoLat;
        this._geoLng = amendment.geoLng;

        if (this.isSpecialLawConcession) {
            return success();
        }

        this._contractValueEur = amendment.contractValueEur;
        this._contractSignedOn = amendment.contractSignedOn;
        this._contractStartsOn = amendment.contractStartsOn;
        this._contractDurationMonths = amendment.contractDurationMonths;
        this._subjectShortDescription = amendment.subjectShortDescription;
        this._objectShortDescription = amendment.objectShortDescription;
        this._concessionTerritory = amendment.concessionTerritory;
        this._placesOfPerformance = amendment.placesOfPerformance.map(
            (place) => ({ ...place }),
        );
        this._awardDecisionNumber = amendment.awardDecisionNumber;
        this._awardDecisionDate = amendment.awardDecisionDate;
        this._awardedParticipantRank = amendment.awardedParticipantRank;
        this._awardedParticipantRankOtherExplanation =
            amendment.awardedParticipantRankOtherExplanation;
        this._mainCpvCode = amendment.mainCpvCode;
        this._additionalCpvCodes = [...amendment.additionalCpvCodes];
        this._estimatedValueEur = amendment.estimatedValueEur;
        this._worksVolume = amendment.worksVolume;
        this._services = amendment.services.map((service) => ({ ...service }));
        this._economicActivities = amendment.economicActivities.map(
            (activity) => ({ ...activity }),
        );
        this._investmentProgramAmountEur = amendment.investmentProgramAmountEur;
        this._minimumConcessionRemunerationEur =
            amendment.minimumConcessionRemunerationEur;
        this._concessionPaymentsEur = amendment.concessionPaymentsEur;
        this._euFundedProject = amendment.euFundedProject;
        this._euProjectInformation = amendment.euProjectInformation;
        this._concessionaireName = amendment.concessionaireName;
        this._concessionaireRegistrationData =
            amendment.concessionaireRegistrationData;
        this._concessionaireNationality = amendment.concessionaireNationality;
        this._concessionaireIsGroup = amendment.concessionaireIsGroup;
        this._concessionaireGroupMembers = amendment.concessionaireGroupMembers;
        this._concessionaireGroupRepresentative =
            amendment.concessionaireGroupRepresentative;

        if (this.isSubjectChosen) {
            this._constructionSubTypes = amendment.constructionSubTypes;
            this._servicesSubTypes = amendment.servicesSubTypes;
        }

        return success();
    }

    // Until an open migrated concession has its basic data enriched, nothing
    // but that enrichment may change it.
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
        if (this._status !== ConcessionStatus.Draft) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.notInDraftStatus,
            });
        }

        return success();
    }

    public ensureInOpenStatus(): Result {
        if (this._status !== ConcessionStatus.Open) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.concessions.errors.notInOpenStatus,
            });
        }

        return success();
    }

    public updateConcessionBasicData(
        input: ConcessionUpdateBasicDataInput,
        options: ConcessionUpdateBasicDataOptions = {},
    ): Result {
        if (this.isSpecialLawConcession) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
            });
        }

        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        if (input.subject !== undefined) {
            const subjectEditableResult = this.ensureSubjectEditable(
                input.subject,
                options.isSubjectLocked === true,
            );
            if (!subjectEditableResult.isSuccess) {
                return subjectEditableResult;
            }
        }

        const concessionName = input.concessionName.trim();
        const issues = [
            ...validateConcessionName(
                concessionName,
                this._isAboveEuropeanThreshold,
            ),
            ...validateConcedentName(input.concedentName, {
                isRequired: false,
            }),
            ...validateJointConcedentNames(
                this._jointConcedents,
                input.jointConcedentNames,
                { isRequired: false },
            ),
            ...validateConcessionDetails(
                input,
                this.validationRules({ isRequired: false }),
            ),
            ...validateContractData(
                input,
                this.validationRules({
                    isRequired: false,
                    contractTermLimit: this.contractTermLimit(
                        options.originalContractDurationMonths ?? null,
                    ),
                }),
            ),
            ...(input.subject !== undefined
                ? validateSubject(input.subject, {
                      allowsLegacySubject:
                          this._isMigrated && this._publicationNumber !== null,
                  })
                : []),
        ];

        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this.applyBasicData(input);

        return success();
    }

    public updateSpecialLawBasicData(
        input: ConcessionUpdateSpecialLawBasicDataInput,
    ): Result {
        if (!this.isSpecialLawConcession) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
            });
        }

        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        const concessionName = input.concessionName.trim();
        const issues = [
            ...validateConcessionName(
                concessionName,
                this._isAboveEuropeanThreshold,
            ),
            ...validateConcedentName(input.concedentName, {
                isRequired: false,
            }),
            ...validateCoordinates(input, { isRequired: false }),
        ];
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this._concessionName = concessionName;
        this._concedentName = input.concedentName.trim();
        this._geoLat = input.geoLat;
        this._geoLng = input.geoLng;

        return success();
    }

    // Every field of an open migrated ЗК concession is enriched once, including
    // its subject whatever its origin, with every current and legacy value, so
    // a wrongly migrated subject can be corrected.
    public enrichMigratedBasicData(
        input: ConcessionUpdateBasicDataInput,
        enrichedAt: Date,
    ): Result {
        const enrichableResult = this.ensureAwaitingEnrichment();
        if (!enrichableResult.isSuccess) {
            return enrichableResult;
        }

        if (this.isSpecialLawConcession) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
            });
        }

        const issues = [
            ...(input.subject !== undefined
                ? validateSubject(input.subject, { allowsLegacySubject: true })
                : []),
            ...this.publicationIssues(null, {
                ...input,
                subject: input.subject ?? this.currentSubject(),
            }),
        ];
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this.applyBasicData(input);
        if (this._initialContractDurationMonths === null) {
            this._initialContractDurationMonths = this._contractDurationMonths;
        }
        this._basicDataEnrichedAt = enrichedAt;

        return success();
    }

    // A migrated ЗУЧК concession is enriched once with the reduced basic data
    // its law keeps; its publication forms hold the rest
    // (docs/adr/0037-special-law-concession-basic-data-reduction.md). ЗПБ and
    // ЗВ go through the enrichment working copy instead.
    public enrichMigratedSpecialLawBasicData(
        input: ConcessionUpdateSpecialLawBasicDataInput,
        enrichedAt: Date,
    ): Result {
        const enrichableResult = this.ensureAwaitingEnrichment();
        if (!enrichableResult.isSuccess) {
            return enrichableResult;
        }

        if (this.isEnrichedThroughWorkingCopy) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.migratedRecord.errors
                        .enrichmentRequiresWorkingCopy,
            });
        }

        if (!this.isSpecialLawConcession) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .specialLawConcessionRequiresDedicatedUpdate,
            });
        }

        const concessionName = input.concessionName.trim();
        const issues = [
            ...validateConcessionName(
                concessionName,
                this._isAboveEuropeanThreshold,
            ),
            ...validateConcedentName(input.concedentName, { isRequired: true }),
            ...validateCoordinates(input, { isRequired: true }),
        ];
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        this._concessionName = concessionName;
        this._concedentName = input.concedentName.trim();
        this._geoLat = input.geoLat;
        this._geoLng = input.geoLng;
        this._basicDataEnrichedAt = enrichedAt;

        return success();
    }

    private ensureAwaitingEnrichment(): Result {
        return this.isAwaitingEnrichment
            ? success()
            : failure({
                  kind: failureKind.state,
                  messageKeyword:
                      keywords.migratedRecord.errors.notAwaitingEnrichment,
              });
    }

    private applyBasicData(input: ConcessionUpdateBasicDataInput): void {
        this._contractValueEur = input.contractValueEur;
        this._contractSignedOn = input.contractSignedOn
            ? new Date(input.contractSignedOn)
            : null;
        this._contractStartsOn = input.contractStartsOn
            ? new Date(input.contractStartsOn)
            : null;
        this._contractDurationMonths = input.contractDurationMonths;
        this._concessionName = input.concessionName.trim();
        this._concedentName = input.concedentName.trim();
        this._jointConcedents = renameJointConcedents(
            this._jointConcedents,
            input.jointConcedentNames,
        );
        this._subjectShortDescription = input.subjectShortDescription;
        this._objectShortDescription = input.objectShortDescription;
        this._concessionTerritory = input.concessionTerritory;
        this._placesOfPerformance = input.placesOfPerformance.map((place) => ({
            ...place,
        }));
        this._geoLat = input.geoLat;
        this._geoLng = input.geoLng;
        this._awardDecisionNumber = input.awardDecisionNumber;
        this._awardDecisionDate = input.awardDecisionDate
            ? new Date(input.awardDecisionDate)
            : null;
        this._awardedParticipantRank = input.awardedParticipantRank;
        this._awardedParticipantRankOtherExplanation =
            input.awardedParticipantRank === AwardedParticipantRank.Other
                ? (input.awardedParticipantRankOtherExplanation?.trim() ?? null)
                : null;
        this._mainCpvCode = input.mainCpvCode;
        this._additionalCpvCodes = [...input.additionalCpvCodes];
        this._estimatedValueEur = input.estimatedValueEur;
        this._worksVolume = input.worksVolume;
        // The price is non-null from here on: validateServices above rejected
        // every row that left it blank.
        this._services = input.services.map((service) =>
            toEuroOnlyService({
                ...service,
                priceEur: service.priceEur as number,
            }),
        );
        this._economicActivities = input.economicActivities.map((activity) => ({
            ...activity,
        }));
        this._investmentProgramAmountEur = input.investmentProgramAmountEur;
        this._minimumConcessionRemunerationEur =
            input.minimumConcessionRemunerationEur;
        this._concessionPaymentsEur = input.concessionPaymentsEur;
        this._euFundedProject = input.euFundedProject;
        this._euProjectInformation = input.euProjectInformation;
        this._concessionaireName = input.concessionaireName;
        this._concessionaireRegistrationData =
            input.concessionaireRegistrationData;
        this._concessionaireNationality = input.concessionaireNationality;
        this._concessionaireIsGroup = input.concessionaireIsGroup;
        this._concessionaireGroupMembers = input.concessionaireGroupMembers
            ? input.concessionaireGroupMembers.map((member) => ({ ...member }))
            : null;
        this._concessionaireGroupRepresentative =
            input.concessionaireGroupRepresentative;

        if (input.subject !== undefined) {
            const subjectType = input.subject.concessionSubjectType;
            this._concessionSubjectType = subjectType;
            this._constructionSubTypes =
                subjectType === ConcessionSubjectType.Construction
                    ? [...input.subject.constructionSubTypes]
                    : [];
            this._servicesSubTypes =
                subjectType === ConcessionSubjectType.Services
                    ? [...input.subject.servicesSubTypes]
                    : [];
        }
    }

    // Only a concession that chooses its subject may change it, and an
    // amendment of one may change the sub-types but not the subject: the Lot ID
    // already minted encodes it. While an award notice exists above the
    // European threshold the sub-types are frozen too, because they decide the
    // regime the notice was minted under
    // (docs/adr/0032-zk-light-regime-social-services-notices.md).
    private ensureSubjectEditable(
        subject: ConcessionSubjectInput,
        isSubjectLocked: boolean,
    ): Result {
        if (
            !this.isSubjectChosen ||
            (this.isAmendment &&
                subject.concessionSubjectType !== this._concessionSubjectType)
        ) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.subjectTypeNotEditable,
            });
        }

        if (isSubjectLocked && this.isSubjectChanged(subject)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.subjectLockedByAwardNotice,
            });
        }

        return success();
    }

    private isSubjectChanged(subject: ConcessionSubjectInput): boolean {
        return (
            subject.concessionSubjectType !== this._concessionSubjectType ||
            !isSameSet(
                subject.constructionSubTypes,
                this._constructionSubTypes,
            ) ||
            !isSameSet(subject.servicesSubTypes, this._servicesSubTypes)
        );
    }

    // The publish precondition on the concession itself: it must still be a
    // draft and carry every field its award notice requires. The document gate
    // is the caller's, and both must pass.
    public validateForPublication(
        context: ConcessionAmendmentTermContext = {},
    ): Result {
        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        const issues = this.publicationIssues(
            this.contractTermLimit(
                context.originalContractDurationMonths ?? null,
            ),
            {
                concessionName: this._concessionName,
                concedentName: this._concedentName,
                jointConcedentNames: this._jointConcedents,
                subject: this.currentSubject(),
                contractValueEur: this._contractValueEur,
                contractSignedOn: this._contractSignedOn,
                contractStartsOn: this._contractStartsOn,
                contractDurationMonths: this._contractDurationMonths,
                subjectShortDescription: this._subjectShortDescription,
                objectShortDescription: this._objectShortDescription,
                concessionTerritory: this._concessionTerritory,
                placesOfPerformance: this._placesOfPerformance,
                geoLat: this._geoLat,
                geoLng: this._geoLng,
                awardDecisionNumber: this._awardDecisionNumber,
                awardDecisionDate: this._awardDecisionDate,
                awardedParticipantRank: this._awardedParticipantRank,
                awardedParticipantRankOtherExplanation:
                    this._awardedParticipantRankOtherExplanation,
                mainCpvCode: this._mainCpvCode,
                additionalCpvCodes: this._additionalCpvCodes,
                estimatedValueEur: this._estimatedValueEur,
                worksVolume: this._worksVolume,
                services: this._services,
                economicActivities: this._economicActivities,
                investmentProgramAmountEur: this._investmentProgramAmountEur,
                minimumConcessionRemunerationEur:
                    this._minimumConcessionRemunerationEur,
                concessionPaymentsEur: this._concessionPaymentsEur,
                euFundedProject: this._euFundedProject,
                euProjectInformation: this._euProjectInformation,
                concessionaireName: this._concessionaireName,
                concessionaireRegistrationData:
                    this._concessionaireRegistrationData,
                concessionaireNationality: this._concessionaireNationality,
                concessionaireIsGroup: this._concessionaireIsGroup,
                concessionaireGroupMembers: this._concessionaireGroupMembers,
                concessionaireGroupRepresentative:
                    this._concessionaireGroupRepresentative,
            },
        );
        if (issues.length > 0) {
            return validationFailure(issues);
        }

        return success();
    }

    // Every rule the concession must pass to be published, checked against the
    // given basic data rather than the stored one, so an enrichment is judged
    // before it is applied.
    private publicationIssues(
        contractTermLimit: ConcessionContractTermLimit | null,
        input: Omit<ConcessionUpdateBasicDataInput, "subject"> & {
            readonly subject: ConcessionPublishedSubject;
        },
    ): readonly ValidationIssue[] {
        const nameIssues = [
            ...validateConcessionName(
                input.concessionName.trim(),
                this._isAboveEuropeanThreshold,
            ),
            ...validateConcedentName(input.concedentName, { isRequired: true }),
            ...validateJointConcedentNames(
                this._jointConcedents,
                input.jointConcedentNames,
                { isRequired: true },
            ),
        ];

        if (this.isSpecialLawConcession) {
            return [
                ...nameIssues,
                ...validation.validatePresence({
                    path: ["concessionSubjectType"],
                    value: input.subject.concessionSubjectType,
                }),
                ...validateCoordinates(input, { isRequired: true }),
            ];
        }

        const rules = this.validationRules({
            isRequired: true,
            contractTermLimit,
        });

        return [
            ...nameIssues,
            ...validateConcessionDetails(input, rules),
            ...validateContractData(input, rules),
            ...validation.validatePresence({
                path: ["concessionSubjectType"],
                value: input.subject.concessionSubjectType,
            }),
            ...validateSubjectSubTypes(input.subject),
            ...this.validateMainCpvCode(input.mainCpvCode),
        ];
    }

    private currentSubject(): ConcessionPublishedSubject {
        return {
            concessionSubjectType: this._concessionSubjectType,
            constructionSubTypes: this._constructionSubTypes,
            servicesSubTypes: this._servicesSubTypes,
        };
    }

    public beginPublication(
        context: ConcessionAmendmentTermContext = {},
    ): Result {
        const validationResult = this.validateForPublication(context);
        if (!validationResult.isSuccess) {
            return validationResult;
        }

        this._status = ConcessionStatus.PendingPublication;

        return success();
    }

    // A publication attempt that terminally failed sends the concession back to
    // Draft so the author can fix the data and publish again. A concession that
    // never left Draft is already where this transition would land it, so it is
    // an idempotent no-op rather than an error.
    public returnToDraft(): Result {
        if (this._status === ConcessionStatus.Draft) {
            return success();
        }

        if (this._status !== ConcessionStatus.PendingPublication) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.invalidStatusTransition,
            });
        }

        this._status = ConcessionStatus.Draft;

        return success();
    }

    // The concession comes into force once its award notice is published; only a
    // concession awaiting that publication can open. Opening stamps the official
    // Lot ID (ДТС §9.2.2.4) from the grantor type, the subject, the threshold,
    // the allocated sequence and the actual publication date. The number is
    // minted once and immutable afterwards.
    public open(input: OpenConcessionInput): Result {
        if (this.isAmendment) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.amendmentCannotGoLive,
            });
        }

        if (this._status !== ConcessionStatus.PendingPublication) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.invalidStatusTransition,
            });
        }

        if (this._publicationNumber === null) {
            if (input.sequence === null) {
                return failure({
                    kind: failureKind.state,
                    messageKeyword:
                        keywords.concessions.errors
                            .publicationNumberSequenceMissing,
                });
            }

            const prefixResult = Concession.buildPublicationNumberPrefix({
                concedentType: input.concedentType,
                isJointConcession: this.isJointConcession,
                concessionSubjectType: this._concessionSubjectType,
                isAboveEuropeanThreshold: this._isAboveEuropeanThreshold,
            });

            if (!prefixResult.isSuccess) {
                return prefixResult;
            }

            this._publicationNumber = `${prefixResult.value}-${input.sequence}/${Concession.formatPublicationDate(
                input.publishedAt,
            )}`;
        }

        if (
            this.isZkConcession &&
            this._initialContractDurationMonths === null
        ) {
            this._initialContractDurationMonths = this._contractDurationMonths;
        }

        this._status = ConcessionStatus.Open;

        return success();
    }

    // The end of the concession contract, on any ground: early termination for
    // breach, by agreement, by law, or the term simply running out. Only a
    // concession in force can end, so a second call on an already-terminated one
    // fails rather than quietly succeeding — the caller's row lock is what makes
    // a double-click safe.
    public terminate(input: TerminateConcessionInput): Result {
        const enrichedResult = this.ensureNotAwaitingEnrichment();
        if (!enrichedResult.isSuccess) {
            return enrichedResult;
        }

        const openStatusResult = this.ensureInOpenStatus();
        if (!openStatusResult.isSuccess) {
            return openStatusResult;
        }

        this._status = ConcessionStatus.Terminated;
        this._terminatedOn = new Date(input.terminatedOn);

        return success();
    }

    // The precondition for the soft-delete UI action and for anything else that
    // needs to know a concession is a removable draft: still a draft, never an
    // amendment copy (an amendment is discarded instead, immediately, through
    // its own dedicated flow), and never one a completed procedure produced —
    // that origin must survive no matter what status it is later found in. A
    // manually created ЗК concession carries no procedureId and is deletable
    // like any other draft.
    public ensureDeletable(): Result {
        const draftStatusResult = this.ensureInDraftStatus();
        if (!draftStatusResult.isSuccess) {
            return draftStatusResult;
        }

        if (this._amendmentOfConcessionId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors.amendmentCannotBeDeleted,
            });
        }

        if (this._procedureId !== null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .procedureConcessionCannotBeDeleted,
            });
        }

        return success();
    }

    // Soft delete: the draft leaves every listing and can no longer be edited or
    // published, exactly like every other terminal status. Nothing is removed —
    // a background job hard-deletes it once `deletedAt` is old enough.
    public delete(input: DeleteConcessionInput): Result {
        const deletableResult = this.ensureDeletable();
        if (!deletableResult.isSuccess) {
            return deletableResult;
        }

        this._status = ConcessionStatus.Deleted;
        this._deletedAt = new Date(input.deletedAt);

        return success();
    }

    // The `2[G][S][P]` classifier prefix of the official Lot ID. Fails loudly
    // rather than emit a wrong digit when the grantor type is missing or outside
    // the mapped set. The sequence itself is allocated globally, independent of
    // this prefix.
    //
    // A joint concession is classified by the agreement rather than by the
    // holding concedent, so the joint key wins over the incoming type. A
    // special-law concession is never above the threshold, so its null maps to
    // the below-threshold digit.
    private static buildPublicationNumberPrefix(input: {
        readonly concedentType: string;
        readonly isJointConcession: boolean;
        readonly concessionSubjectType: ConcessionSubjectType | null;
        readonly isAboveEuropeanThreshold: boolean | null;
    }): Result<string> {
        const grantorKey = input.isJointConcession
            ? jointGrantorTypeKey
            : input.concedentType;
        const grantorDigit = grantorTypeDigits[grantorKey];

        if (!grantorDigit) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .publicationNumberGrantorTypeUnsupported,
            });
        }

        const subjectDigit =
            input.concessionSubjectType !== null
                ? subjectTypeDigits[input.concessionSubjectType]
                : undefined;

        if (!subjectDigit) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.concessions.errors
                        .publicationNumberSubjectTypeUnsupported,
            });
        }

        const thresholdDigit = input.isAboveEuropeanThreshold ? "8" : "7";

        return success(
            `${concessionLotTypeDigit}${grantorDigit}${subjectDigit}${thresholdDigit}`,
        );
    }

    private static formatPublicationDate(date: Date): string {
        return new Intl.DateTimeFormat("en-GB", {
            timeZone: "Europe/Sofia",
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
        })
            .format(date)
            .replaceAll("/", ".");
    }

    // Reached for a ЗК concession only. The TED award notice and the
    // Приложение № 4 Формуляр bind the main CPV code into a required field and
    // lock it, so a concession without one would hold a form it could never
    // finalize. A procedure-born concession copies the code from its procedure
    // but may still clear it here; a migrated one may never have had it.
    private validateMainCpvCode(
        mainCpvCode: string | null,
    ): readonly ValidationIssue[] {
        return this._isMigrated
            ? []
            : validation.validatePresence({
                  path: ["mainCpvCode"],
                  value: mainCpvCode,
              });
    }

    // The longest term an amendment of a ЗК concession may state: the initial
    // term plus a third of it, rounded down, or the original's current term
    // when that is already longer. Null where no extension limit applies — an
    // original, a special-law concession, or an amendment of a ЗК concession
    // that has no recorded initial term
    // (docs/adr/0040-concession-term-extension-limit.md).
    public contractTermLimit(
        originalContractDurationMonths: number | null,
    ): ConcessionContractTermLimit | null {
        const initialMonths = this._initialContractDurationMonths;
        if (!this.isAmendment || initialMonths === null) {
            return null;
        }

        return {
            initialMonths,
            maxMonths: Math.max(
                initialMonths + Math.floor(initialMonths / 3),
                originalContractDurationMonths ?? 0,
            ),
        };
    }

    private validationRules(input: {
        readonly isRequired: boolean;
        readonly contractTermLimit?: ConcessionContractTermLimit | null;
    }): ConcessionValidationRules {
        return {
            isRequired: input.isRequired,
            isMigrated: this._isMigrated,
            isAwardedParticipantRankRequired:
                input.isRequired && this.isAwardedParticipantRankRequired,
            // A migrated record states the term the previous registry held,
            // which may already pass 420 months, so only its amendments are
            // bounded (docs/adr/0040-concession-term-extension-limit.md).
            isContractTermBounded: !this._isMigrated || this.isAmendment,
            contractTermLimit: input.contractTermLimit ?? null,
        };
    }
}

// A BGN original is loaded only by the migration onto a closed record, so a row
// the author enters or an amendment copies never carries one.
function toEuroOnlyService(service: ConcessionService): ConcessionService {
    return {
        key: service.key,
        name: service.name,
        cpvCode: service.cpvCode,
        priceEur: service.priceEur,
    };
}

function isSameSet(left: readonly string[], right: readonly string[]): boolean {
    const rightSet = new Set(right);

    return (
        new Set(left).size === rightSet.size &&
        left.every((value) => rightSet.has(value))
    );
}

// The sub-classification a ЗК subject requires. Under the special laws both
// arrays stay empty and are never asked for, and a missing subject is
// reported by the caller instead.
function validateSubjectSubTypes(
    subject: ConcessionPublishedSubject,
): readonly ValidationIssue[] {
    if (
        subject.concessionSubjectType === ConcessionSubjectType.Construction &&
        subject.constructionSubTypes.length === 0
    ) {
        return [
            {
                path: ["constructionSubTypes"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    if (
        subject.concessionSubjectType === ConcessionSubjectType.Services &&
        subject.servicesSubTypes.length === 0
    ) {
        return [
            {
                path: ["servicesSubTypes"],
                messageKeyword: validation.keywords.required,
            },
        ];
    }

    return [];
}

function validationFailure(issues: readonly ValidationIssue[]): FailureResult {
    return failure({
        kind: failureKind.validation,
        messageKeyword:
            issues[0]?.messageKeyword ?? validation.keywords.invalid,
        issues,
    });
}

// Copied as stated, even where the opening notice is looser than the
// concession (a price with more than two decimals): the first basic-data save
// then reports the row for the author to correct, rather than the row being
// silently changed or lost.
function toServicesFromProcedure(
    services: CreateConcessionFromProcedureInput["services"],
): ConcessionService[] {
    return services.map((service) => ({
        key: createUuid(),
        name: service.name,
        cpvCode: service.cpvCode,
        priceEur: service.priceEur,
    }));
}

// The procedure's own business activities, copied over as the concession's
// starting economic activities. Each row gets a freshly minted key rather than
// carrying over any identity from the procedure: a key only ever pairs an
// amended row with the row it changed within one entity's own lineage, and the
// procedure and the concession it produces are two different entities.
function toEconomicActivitiesFromProcedure(
    businessActivities: readonly string[],
): ConcessionEconomicActivity[] {
    return businessActivities.map((description) => ({
        key: createUuid(),
        description,
    }));
}

function validateConcessionName(
    value: string,
    isAboveEuropeanThreshold: boolean | null,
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

function validateSubject(
    subject: ConcessionSubjectInput,
    { allowsLegacySubject }: { readonly allowsLegacySubject: boolean },
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [];
    const subjectType = subject.concessionSubjectType;

    if (
        subjectType !== null &&
        subjectType !== ConcessionSubjectType.Construction &&
        subjectType !== ConcessionSubjectType.Services &&
        !(allowsLegacySubject && isLegacyConcessionSubjectType(subjectType))
    ) {
        issues.push({
            path: ["concessionSubjectType"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    if (
        subjectType === ConcessionSubjectType.Construction &&
        !hasOnlyDistinct(
            subject.constructionSubTypes,
            Object.values(ConcessionConstructionSubType),
        )
    ) {
        issues.push({
            path: ["constructionSubTypes"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    if (
        subjectType === ConcessionSubjectType.Services &&
        !hasOnlyDistinct(
            subject.servicesSubTypes,
            Object.values(ConcessionServicesSubType),
        )
    ) {
        issues.push({
            path: ["servicesSubTypes"],
            messageKeyword: validation.keywords.invalid,
        });
    }

    return issues;
}

function hasOnlyDistinct(
    values: readonly string[],
    allowed: readonly string[],
): boolean {
    return (
        new Set(values).size === values.length &&
        values.every((value) => allowed.includes(value))
    );
}

function validateContractData(
    fields: ConcessionContractFields,
    {
        isRequired,
        isMigrated,
        isContractTermBounded,
        contractTermLimit,
    }: ConcessionValidationRules,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [
        ...validation.validateNumber({
            path: ["contractValueEur"],
            value: fields.contractValueEur,
            min: 0,
            max: MAX_CONTRACT_VALUE_EUR,
            integer: false,
            maxDecimalPlaces: 2,
            isRequired,
        }),
        ...validateContractDuration(fields.contractDurationMonths, {
            isRequired: isRequired && !isMigrated,
            isBounded: isContractTermBounded,
            contractTermLimit,
        }),
    ];

    if (isRequired) {
        issues.push(
            ...validation.validatePresence({
                path: ["contractSignedOn"],
                value: fields.contractSignedOn,
            }),
        );
    }

    return issues;
}

// The actual term of the signed contract, not the procedure's announced
// ceiling — an offer is permitted to undercut that maximum. The 420 months bound
// the initial term only; an extended term is bounded by the extension limit
// alone, so it may pass them.
function validateContractDuration(
    value: number | null,
    {
        isRequired,
        isBounded,
        contractTermLimit,
    }: {
        readonly isRequired: boolean;
        readonly isBounded: boolean;
        readonly contractTermLimit: ConcessionContractTermLimit | null;
    },
): readonly ValidationIssue[] {
    const issues = validation.validateNumber({
        path: ["contractDurationMonths"],
        value,
        min: 1,
        max:
            contractTermLimit?.maxMonths ??
            (isBounded
                ? MAX_CONTRACT_DURATION_MONTHS
                : MAX_CONTRACT_DURATION_COLUMN_VALUE),
        integer: true,
        isRequired,
    });

    if (
        contractTermLimit === null ||
        issues[0]?.messageKeyword !== validation.keywords.maxNumber
    ) {
        return issues;
    }

    return [
        {
            path: ["contractDurationMonths"],
            messageKeyword: `${keywords.concessions.errors.contractTermExtensionExceeded}|initial:${contractTermLimit.initialMonths}|max:${contractTermLimit.maxMonths}`,
        },
    ];
}

function validateConcessionDetails(
    fields: ConcessionDataFields,
    rules: ConcessionValidationRules,
): readonly ValidationIssue[] {
    const { isRequired } = rules;
    const issues: ValidationIssue[] = [
        ...validateBoundedText(
            ["subjectShortDescription"],
            fields.subjectShortDescription,
            { isRequired, maxLength: StringType.Text8000, minLength: 50 },
        ),
        ...validatePlacesOfPerformance(fields.placesOfPerformance, {
            isRequired,
        }),
    ];

    issues.push(
        ...validateBoundedText(
            ["objectShortDescription"],
            fields.objectShortDescription,
            { isRequired, maxLength: StringType.Text8000, minLength: 30 },
        ),
        // Required under every law, unlike the procedure's, where only a works
        // concession has to state it: the object of a beach, mineral water or
        // mining concession is a defined territory.
        ...validateBoundedText(
            ["concessionTerritory"],
            fields.concessionTerritory,
            { isRequired, maxLength: StringType.Text8000, minLength: 20 },
        ),
        ...validateCoordinates(fields, { isRequired }),
        ...validateConcessionSubjectClassification(fields),
        ...validateConcessionAmounts(fields, { isRequired }),
        ...validateServices(fields.services),
        ...validateEconomicActivities(fields.economicActivities, {
            isRequired,
        }),
        ...validateEuFunding(fields, {
            isRequired: isRequired && !rules.isMigrated,
        }),
        ...validateAwardDecision(fields, { isRequired }),
        ...validateAwardedParticipantRank(fields, rules),
        ...validateConcessionaire(fields, { isRequired }),
    );

    return issues;
}

function validateCoordinates(
    fields: Pick<ConcessionDataFields, "geoLat" | "geoLng">,
    { isRequired }: { readonly isRequired: boolean },
): readonly ValidationIssue[] {
    return [
        ...validation.validateNumber({
            path: ["geoLat"],
            value: fields.geoLat,
            min: -90,
            max: 90,
            integer: false,
            isRequired,
        }),
        ...validation.validateNumber({
            path: ["geoLng"],
            value: fields.geoLng,
            min: -180,
            max: 180,
            integer: false,
            isRequired,
        }),
    ];
}

// At least one site is required wherever the old three location columns were,
// so the register keeps stating where a concession is performed; the rest is
// per-row and applies whether or not the whole set is required yet.
function validatePlacesOfPerformance(
    places: readonly ConcessionPlaceOfPerformance[],
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (places.length === 0) {
        return isRequired
            ? [
                  {
                      path: ["placesOfPerformance"],
                      messageKeyword: validation.keywords.required,
                  },
              ]
            : [];
    }

    if (places.length > MAX_PLACES_OF_PERFORMANCE) {
        return [
            {
                path: ["placesOfPerformance"],
                messageKeyword: validation.keywords.maxCount,
            },
        ];
    }

    const issues: ValidationIssue[] = [];

    places.forEach((place, index) => {
        issues.push(
            ...validateNomenclatureId(place.settlement, {
                isRequired: true,
                path: ["placesOfPerformance", String(index), "settlement"],
                has: (id) => settlements.has(id),
            }),
            ...validateNomenclatureId(place.municipality, {
                isRequired: true,
                path: ["placesOfPerformance", String(index), "municipality"],
                has: (id) => municipalities.has(id),
            }),
            ...validateNomenclatureId(place.nutsCode, {
                isRequired: true,
                path: ["placesOfPerformance", String(index), "nutsCode"],
                has: (id) => nutsCodes.has(id),
            }),
        );

        if (
            settlements.has(place.settlement) &&
            municipalities.has(place.municipality) &&
            !settlements.isInMunicipality(place.settlement, place.municipality)
        ) {
            issues.push({
                path: ["placesOfPerformance", String(index), "settlement"],
                messageKeyword:
                    keywords.concessions.errors.settlementNotInMunicipality,
            });
        }
    });

    return issues;
}

function validateConcessionSubjectClassification(
    fields: ConcessionDataFields,
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [
        ...validateNomenclatureId(fields.mainCpvCode, {
            isRequired: false,
            path: ["mainCpvCode"],
            has: (id) => cpvCodes.has(id),
        }),
        ...validateBoundedText(["worksVolume"], fields.worksVolume, {
            isRequired: false,
            maxLength: StringType.Text4000,
        }),
    ];

    if (fields.additionalCpvCodes.length > MAX_CPV_ADDITIONAL) {
        issues.push({
            path: ["additionalCpvCodes"],
            messageKeyword: validation.keywords.maxCount,
        });

        return issues;
    }

    const seen = new Set<string>();
    for (const code of fields.additionalCpvCodes) {
        if (!cpvCodes.has(code)) {
            issues.push({
                path: ["additionalCpvCodes"],
                messageKeyword: validation.keywords.invalid,
            });

            break;
        }

        if (code === fields.mainCpvCode || seen.has(code)) {
            issues.push({
                path: ["additionalCpvCodes"],
                messageKeyword: validation.keywords.duplicate,
            });

            break;
        }

        seen.add(code);
    }

    return issues;
}

// The four amounts the amendment notice reports, all Decimal(15, 2).
//
// Only прогнозна стойност is required to publish, and under every law: both
// award notices declare it mandatory and bind it, so a concession that has not
// stated it has a notice whose locked field cannot be answered. The other three
// stay optional because a concession may genuinely owe none of them — ЗК's
// §4.11.1 «дължимо концесионно възнаграждение» ships a «не» option, and storing
// a zero to satisfy a required column would conflate owing nothing with not
// having been told.
function validateConcessionAmounts(
    fields: ConcessionDataFields,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    return (
        [
            ["estimatedValueEur", fields.estimatedValueEur, isRequired],
            [
                "investmentProgramAmountEur",
                fields.investmentProgramAmountEur,
                false,
            ],
            [
                "minimumConcessionRemunerationEur",
                fields.minimumConcessionRemunerationEur,
                false,
            ],
            ["concessionPaymentsEur", fields.concessionPaymentsEur, false],
        ] as const
    ).flatMap(([path, value, isAmountRequired]) =>
        validation.validateNumber({
            path: [path],
            value,
            min: 0,
            max: MAX_AMOUNT_EUR,
            integer: false,
            maxDecimalPlaces: 2,
            isRequired: isAmountRequired,
        }),
    );
}

// Every column of a service row is stated, because the notice binds them as
// index-aligned columns; a blank one would shift every row after it.
function validateServices(
    services: readonly ConcessionServiceInput[],
): readonly ValidationIssue[] {
    if (services.length > MAX_SERVICES) {
        return [
            {
                path: ["services"],
                messageKeyword: validation.keywords.maxCount,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    const seenKeys = new Set<string>();

    services.forEach((service, index) => {
        if (seenKeys.has(service.key)) {
            issues.push({
                path: ["services", String(index), "key"],
                messageKeyword: validation.keywords.duplicate,
            });
        }
        seenKeys.add(service.key);

        issues.push(
            ...validation.validateRequiredText({
                path: ["services", String(index), "name"],
                value: service.name,
                maxLength: StringType.Text500,
            }),
            ...validateNomenclatureId(service.cpvCode, {
                isRequired: true,
                path: ["services", String(index), "cpvCode"],
                has: (id) => cpvCodes.has(id),
            }),
            ...validation.validateNumber({
                path: ["services", String(index), "priceEur"],
                value: service.priceEur,
                min: 0,
                max: MAX_AMOUNT_EUR,
                integer: false,
                maxDecimalPlaces: 2,
                isRequired: true,
            }),
        );
    });

    return issues;
}

// At least one activity is required to publish, under every law: the ЗК notice's
// §4.10 is mandatory and bound, and what the concessionaire may do with the object
// is a property of the concession rather than of the notice that prints it — the
// ЗУЧК notice simply has nowhere to print it.
function validateEconomicActivities(
    activities: readonly ConcessionEconomicActivity[],
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (activities.length === 0) {
        return isRequired
            ? [
                  {
                      path: ["economicActivities"],
                      messageKeyword: validation.keywords.required,
                  },
              ]
            : [];
    }

    if (activities.length > MAX_ECONOMIC_ACTIVITIES) {
        return [
            {
                path: ["economicActivities"],
                messageKeyword: validation.keywords.maxCount,
            },
        ];
    }

    const issues: ValidationIssue[] = [];
    const seenKeys = new Set<string>();

    activities.forEach((activity, index) => {
        if (seenKeys.has(activity.key)) {
            issues.push({
                path: ["economicActivities", String(index), "key"],
                messageKeyword: validation.keywords.duplicate,
            });
        }
        seenKeys.add(activity.key);

        issues.push(
            ...validation.validateRequiredText({
                path: ["economicActivities", String(index), "description"],
                value: activity.description,
                maxLength: StringType.Text1000,
            }),
        );
    });

    return issues;
}

// The project text belongs to the affirmative answer alone: describing an
// EU-funded project on a concession that states it has none would publish two
// contradictory answers to one question.
function validateEuFunding(
    fields: ConcessionDataFields,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    if (fields.euFundedProject !== true) {
        // Required under every law: the ЗК notice asks the question outright and
        // binds the answer, and «не» is an answer every concession can give — so
        // an unanswered one is a notice field locked blank rather than a
        // concession that has nothing to say.
        const issues =
            isRequired && fields.euFundedProject === null
                ? validation.validatePresence({
                      path: ["euFundedProject"],
                      value: fields.euFundedProject,
                  })
                : [];

        return fields.euProjectInformation != null
            ? [
                  ...issues,
                  {
                      path: ["euProjectInformation"],
                      messageKeyword:
                          keywords.concessions.errors
                              .euProjectInformationMustBeEmpty,
                  },
              ]
            : issues;
    }

    return validateBoundedText(
        ["euProjectInformation"],
        fields.euProjectInformation,
        { isRequired: true, maxLength: StringType.Text4000 },
    );
}

// The act that granted the concession, required to publish under every law: ЗУЧК
// binds both halves onto mandatory notice fields, the amendment notice binds them
// for ЗК as well, and no concession exists without an act granting it. The number
// and the date are one fact, so the date is checked here rather than left to the
// column's nullability.
function validateAwardDecision(
    fields: ConcessionDataFields,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    return [
        ...validateBoundedText(
            ["awardDecisionNumber"],
            fields.awardDecisionNumber,
            { isRequired, maxLength: StringType.Text100 },
        ),
        ...(isRequired
            ? validation.validatePresence({
                  path: ["awardDecisionDate"],
                  value: fields.awardDecisionDate,
              })
            : []),
    ];
}

function validateAwardedParticipantRank(
    fields: ConcessionDataFields,
    rules: ConcessionValidationRules,
): readonly ValidationIssue[] {
    const rank = fields.awardedParticipantRank;

    if (rank === null) {
        return rules.isAwardedParticipantRankRequired
            ? [
                  {
                      path: ["awardedParticipantRank"],
                      messageKeyword: validation.keywords.required,
                  },
              ]
            : [];
    }

    if (!isValidAwardedParticipantRank(rank)) {
        return [
            {
                path: ["awardedParticipantRank"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    if (rank !== AwardedParticipantRank.Other) {
        return [];
    }

    if (!rules.isMigrated) {
        return [
            {
                path: ["awardedParticipantRank"],
                messageKeyword: validation.keywords.invalid,
            },
        ];
    }

    return validation.validateRequiredText({
        path: ["awardedParticipantRankOtherExplanation"],
        value: fields.awardedParticipantRankOtherExplanation,
        maxLength: StringType.Text500,
    });
}

// Mirrors the awarded participant of the concessionaire-selection decision
// field-for-field, so a ЗК concession's copy is a straight assignment and the
// same rules apply on both sides.
function validateConcessionaire(
    fields: ConcessionDataFields,
    { isRequired }: { isRequired: boolean },
): readonly ValidationIssue[] {
    const issues: ValidationIssue[] = [
        ...validateBoundedText(
            ["concessionaireName"],
            fields.concessionaireName,
            { isRequired, maxLength: StringType.Text250 },
        ),
        ...validateBoundedText(
            ["concessionaireRegistrationData"],
            fields.concessionaireRegistrationData,
            { isRequired, maxLength: StringType.Text250 },
        ),
        ...validateNomenclatureId(fields.concessionaireNationality, {
            isRequired,
            path: ["concessionaireNationality"],
            has: (id) => countries.has(id),
        }),
    ];

    const groupMembers = fields.concessionaireGroupMembers ?? [];

    if (fields.concessionaireIsGroup !== true) {
        if (
            groupMembers.length > 0 ||
            fields.concessionaireGroupRepresentative != null
        ) {
            issues.push({
                path: ["concessionaireGroupMembers"],
                messageKeyword:
                    keywords.concessions.errors
                        .concessionaireGroupDataMustBeEmpty,
            });
        }

        return issues;
    }

    if (groupMembers.length === 0) {
        issues.push({
            path: ["concessionaireGroupMembers"],
            messageKeyword:
                keywords.concessions.errors.concessionaireGroupMembersRequired,
        });
    }

    groupMembers.forEach((member, index) => {
        issues.push(
            ...validation.validateRequiredText({
                path: ["concessionaireGroupMembers", index, "name"],
                value: member.name,
                maxLength: StringType.Text250,
            }),
            ...validation.validateRequiredText({
                path: ["concessionaireGroupMembers", index, "registrationData"],
                value: member.registrationData,
                maxLength: StringType.Text250,
            }),
        );
    });

    return issues;
}

function validateBoundedText(
    path: readonly string[],
    value: string | null | undefined,
    options: {
        readonly isRequired: boolean;
        readonly maxLength: StringType;
        readonly minLength?: number;
    },
): readonly ValidationIssue[] {
    if (!options.isRequired && value == null) {
        return [];
    }

    const required = validation.validateRequiredText({
        path: [...path],
        value,
        maxLength: options.maxLength,
    });
    if (required.length > 0) {
        return required;
    }

    if (options.minLength === undefined) {
        return [];
    }

    return validation.validateMinLength({
        path: [...path],
        value: value as string,
        minLength: options.minLength,
    });
}

function validateNomenclatureId(
    value: string | null | undefined,
    options: {
        readonly isRequired: boolean;
        readonly path: string[];
        readonly has: (id: string) => boolean;
    },
): readonly ValidationIssue[] {
    if (!options.isRequired && value == null) {
        return [];
    }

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
