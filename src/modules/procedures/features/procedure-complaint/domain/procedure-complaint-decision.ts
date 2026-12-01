import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";
import type { ComplaintReviewBody } from "./complaint-review-body";
import type { ProcedureComplaintDecisionType } from "./procedure-complaint-decision-type";

export interface ProcedureComplaintDecisionProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureComplaintId: string;
    readonly type: ProcedureComplaintDecisionType;
    readonly reviewBody: ComplaintReviewBody;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
    readonly documentId: string;
}

export interface CreateProcedureComplaintDecisionInput {
    readonly procedureComplaintId: string;
    readonly type: ProcedureComplaintDecisionType;
    readonly reviewBody: ComplaintReviewBody;
    readonly decisionNumber: string;
    readonly decisionDate: Date;
    readonly documentId: string;
}

// A reviewing body's act on a complaint — a decision or a ruling — frozen once
// saved. Field validation happens on the complaint, which owns the collection
// and knows every document already attached to it.
export class ProcedureComplaintDecision extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureComplaintId: string;
    private readonly _type: ProcedureComplaintDecisionType;
    private readonly _reviewBody: ComplaintReviewBody;
    private readonly _decisionNumber: string;
    private readonly _decisionDate: Date;
    private readonly _documentId: string;

    public constructor(props: ProcedureComplaintDecisionProps) {
        super(props);
        this._id = props.id;
        this._procedureComplaintId = props.procedureComplaintId;
        this._type = props.type;
        this._reviewBody = props.reviewBody;
        this._decisionNumber = props.decisionNumber;
        this._decisionDate = new Date(props.decisionDate);
        this._documentId = props.documentId;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureComplaintId(): string {
        return this._procedureComplaintId;
    }

    public get type(): ProcedureComplaintDecisionType {
        return this._type;
    }

    public get reviewBody(): ComplaintReviewBody {
        return this._reviewBody;
    }

    public get decisionNumber(): string {
        return this._decisionNumber;
    }

    public get decisionDate(): Date {
        return new Date(this._decisionDate);
    }

    public get documentId(): string {
        return this._documentId;
    }

    public static create(
        input: CreateProcedureComplaintDecisionInput,
    ): ProcedureComplaintDecision {
        return new ProcedureComplaintDecision({
            id: createUuid(),
            procedureComplaintId: input.procedureComplaintId,
            type: input.type,
            reviewBody: input.reviewBody,
            decisionNumber: input.decisionNumber,
            decisionDate: input.decisionDate,
            documentId: input.documentId,
        });
    }
}
