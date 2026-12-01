import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { createUuid } from "@/building-blocks/domain/ids";

export const complaintAdditionalDocumentsMaxCount = 20;

export interface ComplaintAdditionalDocumentProps extends IAuditedEntity {
    readonly id: string;
    readonly procedureComplaintId: string;
    readonly documentId: string;
}

// One accompanying PDF of a complaint. A row holds nothing but the file: the
// uploaded document's name is its label, so the class carries no title of its
// own. Validation of the document id happens on the complaint, which owns the
// collection and reconciles it inside fill().
export class ComplaintAdditionalDocument extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _procedureComplaintId: string;
    private readonly _documentId: string;

    public constructor(props: ComplaintAdditionalDocumentProps) {
        super(props);
        this._id = props.id;
        this._procedureComplaintId = props.procedureComplaintId;
        this._documentId = props.documentId;
    }

    public get id(): string {
        return this._id;
    }

    public get procedureComplaintId(): string {
        return this._procedureComplaintId;
    }

    public get documentId(): string {
        return this._documentId;
    }

    public static create(input: {
        readonly procedureComplaintId: string;
        readonly documentId: string;
    }): ComplaintAdditionalDocument {
        return new ComplaintAdditionalDocument({
            id: createUuid(),
            procedureComplaintId: input.procedureComplaintId,
            documentId: input.documentId,
        });
    }
}
