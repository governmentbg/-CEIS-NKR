import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { ConcessionSubjectType } from "./concession-subject-type";
import { ProcedureBatchStatus } from "./procedure-batch-status";
import {
    isEndedProcedureStatus,
    type ProcedureStatus,
} from "./procedure-status";

// Official Lot ID digit mapping (ДТС §9.2.2.4). The full identifier is
// `1[G][S][P]-[sequence]/DD.MM.YYYY`, e.g. "1127-371/11.07.2025": "1" marks a
// procedure lot, G the grantor (concedent) type, S the concession subject, P
// the below/above EU threshold. Grantor keys are concedent-type enum values,
// plus the joint key a joint concession uses instead of either.
const procedureLotTypeDigit = "1";

// A joint concession (чл. 17, ал. 6 ЗК) is conducted by several concedents, so its
// grantor is the agreement rather than either party's own type.
const jointGrantorTypeKey = "joint";

const grantorTypeDigits: Record<string, string> = {
    state: "1",
    municipal: "2",
    [jointGrantorTypeKey]: "3",
};

const subjectTypeDigits: Partial<Record<ConcessionSubjectType, string>> = {
    [ConcessionSubjectType.Construction]: "1",
    [ConcessionSubjectType.Services]: "2",
};

const millisecondsPerDay = 24 * 60 * 60 * 1000;

// Four weeks keep a weekly sweep on the same weekday. The day of slack lets a
// tick that fires slightly earlier than the one four weeks before still count
// as due, instead of slipping the reminder by a whole week.
const closingReminderIntervalDays = 28;
const closingReminderSlackDays = 1;

export interface ProcedureBatchProps extends IAuditedEntity {
    readonly id: string;
    readonly publicationNumber: string;
    readonly concedentOrganizationId: string;
    readonly status: ProcedureBatchStatus;
    readonly closingDocumentId: string | null;
    readonly closedOn: Date | null;
    readonly closingReminderSentAt: Date | null;
}

// What the registry file number is built from when the first procedure of the
// file publishes: the concedent (or the joint agreement) that conducts it, the
// concession subject, the threshold, the allocated registry-wide sequence value
// and the actual publication date.
export interface OpenProcedureBatchInput {
    readonly concedentOrganizationId: string;
    readonly concedentType: string;
    readonly isJointProcedure: boolean;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly isAboveEuropeanThreshold: boolean;
    readonly sequence: number;
    readonly publishedAt: Date;
}

export interface CloseProcedureBatchInput {
    readonly closedOn: Date;
    readonly procedureStatuses: readonly ProcedureStatus[];
}

interface RecordProcedureBatchClosingReminderInput {
    readonly sentAt: Date;
    readonly procedureStatuses: readonly ProcedureStatus[];
}

export function getClosingReminderDueCutoff(now: Date): Date {
    return new Date(
        now.getTime() -
            (closingReminderIntervalDays - closingReminderSlackDays) *
                millisecondsPerDay,
    );
}

// The registry file ("партида") a procedure is entered in. It is opened when
// the first procedure's notice publishes, continued by a terminate-and-repeat
// decision, and closed by hand once every procedure in it has ended and a
// closing document is attached. A closed file is never reopened.
export class ProcedureBatch extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _publicationNumber: string;
    private readonly _concedentOrganizationId: string;
    private _status: ProcedureBatchStatus;
    private _closingDocumentId: string | null;
    private _closedOn: Date | null;
    private _closingReminderSentAt: Date | null;

    public constructor(props: ProcedureBatchProps) {
        super(props);
        this._id = props.id;
        this._publicationNumber = props.publicationNumber;
        this._concedentOrganizationId = props.concedentOrganizationId;
        this._status = props.status;
        this._closingDocumentId = props.closingDocumentId;
        this._closedOn = props.closedOn ? new Date(props.closedOn) : null;
        this._closingReminderSentAt = props.closingReminderSentAt
            ? new Date(props.closingReminderSentAt)
            : null;
    }

    public get id(): string {
        return this._id;
    }

    public get publicationNumber(): string {
        return this._publicationNumber;
    }

    public get concedentOrganizationId(): string {
        return this._concedentOrganizationId;
    }

    public get status(): ProcedureBatchStatus {
        return this._status;
    }

    public get closingDocumentId(): string | null {
        return this._closingDocumentId;
    }

    public get closedOn(): Date | null {
        return this._closedOn ? new Date(this._closedOn) : null;
    }

    public get closingReminderSentAt(): Date | null {
        return this._closingReminderSentAt
            ? new Date(this._closingReminderSentAt)
            : null;
    }

    public get isOpen(): boolean {
        return this._status === ProcedureBatchStatus.Open;
    }

    private isClosingReminderDue(now: Date): boolean {
        return (
            this._closingReminderSentAt === null ||
            this._closingReminderSentAt <= getClosingReminderDueCutoff(now)
        );
    }

    // Opens a new registry file and mints its official Lot ID. Fails loudly
    // rather than emit a wrong digit when the grantor type or the concession
    // subject is missing or outside the mapped set.
    public static open(
        input: OpenProcedureBatchInput,
    ): Result<{ procedureBatch: ProcedureBatch }> {
        const prefixResult = buildPublicationNumberPrefix(input);
        if (!prefixResult.isSuccess) {
            return prefixResult;
        }

        const procedureBatch = new ProcedureBatch({
            id: createUuid(),
            publicationNumber: `${prefixResult.value}-${input.sequence}/${formatPublicationDate(
                input.publishedAt,
            )}`,
            concedentOrganizationId: input.concedentOrganizationId,
            status: ProcedureBatchStatus.Open,
            closingDocumentId: null,
            closedOn: null,
            closingReminderSentAt: null,
        });

        return success({ procedureBatch });
    }

    // Attaching replaces: the file has exactly one closing document, replaceable
    // only while the file is still open.
    public attachClosingDocument(documentId: string): Result {
        const openResult = this.ensureOpen();
        if (!openResult.isSuccess) {
            return openResult;
        }

        this._closingDocumentId = documentId;

        return success();
    }

    // Closing is the officer's act, gated on every procedure of the file having
    // ended — a draft or pending repeat counts as not ended — and on the closing
    // document being attached. The statuses are passed in so the rule stays
    // pure; the use case reads them under the batch row lock.
    public close(input: CloseProcedureBatchInput): Result {
        const openResult = this.ensureOpen();
        if (!openResult.isSuccess) {
            return openResult;
        }

        if (!input.procedureStatuses.every(isEndedProcedureStatus)) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.batchNotClosable,
            });
        }

        if (this._closingDocumentId === null) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.batchClosingDocumentRequired,
            });
        }

        this._status = ProcedureBatchStatus.Closed;
        this._closedOn = new Date(input.closedOn);

        return success();
    }

    public recordClosingReminderSent(
        input: RecordProcedureBatchClosingReminderInput,
    ): Result {
        const openResult = this.ensureOpen();
        if (!openResult.isSuccess) {
            return openResult;
        }

        if (!input.procedureStatuses.every(isEndedProcedureStatus)) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.batchNotClosable,
            });
        }

        if (!this.isClosingReminderDue(input.sentAt)) {
            return failure({
                kind: failureKind.state,
                messageKeyword:
                    keywords.procedures.errors.batchClosingReminderNotDue,
            });
        }

        this._closingReminderSentAt = new Date(input.sentAt);

        return success();
    }

    private ensureOpen(): Result {
        if (!this.isOpen) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.procedures.errors.batchNotOpen,
            });
        }

        return success();
    }
}

// The `1[G][S][P]` classifier prefix of the official Lot ID. The sequence
// itself is allocated globally, independent of this prefix. A joint concession
// is classified by the agreement rather than by the conducting concedent, so
// the joint key wins over the incoming type.
function buildPublicationNumberPrefix(input: {
    readonly concedentType: string;
    readonly isJointProcedure: boolean;
    readonly concessionSubjectType: ConcessionSubjectType | null;
    readonly isAboveEuropeanThreshold: boolean;
}): Result<string> {
    const grantorKey = input.isJointProcedure
        ? jointGrantorTypeKey
        : input.concedentType;
    const grantorDigit = grantorTypeDigits[grantorKey];

    if (!grantorDigit) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors
                    .publicationNumberGrantorTypeUnsupported,
        });
    }

    const subjectDigit = input.concessionSubjectType
        ? subjectTypeDigits[input.concessionSubjectType]
        : undefined;

    if (!subjectDigit) {
        return failure({
            kind: failureKind.state,
            messageKeyword:
                keywords.procedures.errors
                    .publicationNumberSubjectTypeUnsupported,
        });
    }

    const thresholdDigit = input.isAboveEuropeanThreshold ? "8" : "7";

    return success(
        `${procedureLotTypeDigit}${grantorDigit}${subjectDigit}${thresholdDigit}`,
    );
}

function formatPublicationDate(date: Date): string {
    return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Sofia",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    })
        .format(date)
        .replaceAll("/", ".");
}
