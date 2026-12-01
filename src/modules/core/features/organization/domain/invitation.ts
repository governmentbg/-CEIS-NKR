import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import { invitationStatus } from "@/building-blocks/domain/invitation-status";
import {
    failure,
    failureKind,
    type Result,
    success,
} from "@/building-blocks/domain/result";
import { InvitationCreatedEvent } from "./domain-events";

const invitationExpiresInMilliseconds = 14 * 24 * 60 * 60 * 1000;

export interface InvitationProps extends IAuditedEntity {
    readonly id: string;
    readonly email: string;
    readonly inviterId: string;
    readonly organizationId: string;
    readonly role: string | null;
    readonly status: string;
    readonly expiresAt: Date;
}

export interface CreateInvitationInput {
    readonly email: string;
    readonly inviterId: string;
    readonly organizationId: string;
    readonly role: string | null;
}

export interface CreateInvitationResult {
    readonly invitation: Invitation;
    readonly domainEvents: readonly InvitationCreatedEvent[];
}

export interface AcceptedInvitation {
    readonly role: string;
}

export class Invitation extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _email: string;
    private readonly _inviterId: string;
    private readonly _organizationId: string;
    private readonly _role: string | null;
    private _status: string;
    private readonly _expiresAt: Date;

    public constructor(props: InvitationProps) {
        super(props);
        this._id = props.id;
        this._email = props.email;
        this._inviterId = props.inviterId;
        this._organizationId = props.organizationId;
        this._role = props.role;
        this._status = props.status;
        this._expiresAt = new Date(props.expiresAt);
    }

    public get id(): string {
        return this._id;
    }

    public get email(): string {
        return this._email;
    }

    public get inviterId(): string {
        return this._inviterId;
    }

    public get organizationId(): string {
        return this._organizationId;
    }

    public get role(): string | null {
        return this._role;
    }

    public get status(): string {
        return this._status;
    }

    public get expiresAt(): Date {
        return new Date(this._expiresAt);
    }

    public static create(
        input: CreateInvitationInput,
    ): Result<CreateInvitationResult> {
        const invitation = new Invitation({
            id: createUuid(),
            email: input.email.toLowerCase(),
            inviterId: input.inviterId,
            organizationId: input.organizationId,
            role: input.role,
            status: invitationStatus.pending,
            expiresAt: new Date(Date.now() + invitationExpiresInMilliseconds),
        });

        return success({
            invitation,
            domainEvents: [
                InvitationCreatedEvent.create({
                    invitationId: invitation.id,
                }),
            ],
        });
    }

    public canBeAccepted(now: Date = new Date()): boolean {
        return (
            this._status === invitationStatus.pending && this._expiresAt >= now
        );
    }

    public accept(now: Date = new Date()): Result<AcceptedInvitation> {
        if (!this.canBeAccepted(now) || this._role === null) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.invitation.notAcceptable,
            });
        }

        this._status = invitationStatus.accepted;

        return success({ role: this._role });
    }

    public canBeCancelled(): boolean {
        return this._status === invitationStatus.pending;
    }

    public cancel(): Result {
        if (!this.canBeCancelled()) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.invitation.notCancellable,
            });
        }

        this._status = invitationStatus.canceled;

        return success();
    }
}
