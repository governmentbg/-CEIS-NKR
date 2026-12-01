import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import { keywords } from "@/building-blocks/domain/domain-keywords";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    type OrganizationStatus,
    organizationStatus,
} from "@/building-blocks/domain/organization-status";
import { OrganizationType } from "@/building-blocks/domain/organization-type";
import type { Result } from "@/building-blocks/domain/result";
import { failure, failureKind, success } from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";

export const OrganizationNameMaxLength = StringType.Text100;

export type OrganizationMetadata = Record<string, unknown> | null;

export interface NameHistoryEntry {
    readonly oldName: string;
    readonly fromDate: Date;
    readonly toDate: Date;
}

export interface OrganizationProps extends IAuditedEntity {
    readonly id: string;
    readonly name: string;
    readonly slug: string;
    readonly metadata: OrganizationMetadata;
    readonly contactPersonEmail: string;
    readonly organizationType: OrganizationType;
    readonly status: OrganizationStatus;
    readonly nameHistory: readonly NameHistoryEntry[];
}

export interface CreateOrganizationInput {
    readonly name: string;
    readonly contactPersonEmail: string;
    readonly organizationType: OrganizationType;
}

export class Organization extends AuditedEntityBase {
    private readonly _id: string;
    private _name: string;
    private readonly _slug: string;
    private readonly _metadata: OrganizationMetadata;
    private readonly _contactPersonEmail: string;
    private readonly _organizationType: OrganizationType;
    private _status: OrganizationStatus;
    private readonly _nameHistory: NameHistoryEntry[];

    public constructor(props: OrganizationProps) {
        super(props);
        this._id = props.id;
        this._name = props.name;
        this._slug = props.slug;
        this._metadata = props.metadata;
        this._contactPersonEmail = props.contactPersonEmail;
        this._organizationType = props.organizationType;
        this._status = props.status;
        this._nameHistory = [...props.nameHistory];
    }

    public get id(): string {
        return this._id;
    }

    public get name(): string {
        return this._name;
    }

    public get slug(): string {
        return this._slug;
    }

    public get metadata(): OrganizationMetadata {
        return this._metadata;
    }

    public get contactPersonEmail(): string {
        return this._contactPersonEmail;
    }

    public get organizationType(): OrganizationType {
        return this._organizationType;
    }

    public get status(): OrganizationStatus {
        return this._status;
    }

    public get nameHistory(): readonly NameHistoryEntry[] {
        return [...this._nameHistory].reverse();
    }

    private static validateName(name: string): Result<string> {
        const normalizedName = name.trim();
        const issues = validation.validateRequiredText({
            path: ["name"],
            value: normalizedName,
            maxLength: OrganizationNameMaxLength,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        return success(normalizedName);
    }

    public static create(input: CreateOrganizationInput): Result<Organization> {
        const nameResult = Organization.validateName(input.name);

        if (!nameResult.isSuccess) {
            return nameResult;
        }

        const id = createUuid();

        return success(
            new Organization({
                id,
                name: nameResult.value,
                slug: id,
                metadata: null,
                contactPersonEmail: input.contactPersonEmail,
                organizationType: input.organizationType,
                status: organizationStatus.active,
                nameHistory: [],
            }),
        );
    }

    public updateName(name: string): Result {
        const nameResult = Organization.validateName(name);

        if (!nameResult.isSuccess) {
            return nameResult;
        }

        if (nameResult.value !== this._name) {
            this.recordNameChange(this._name);
        }

        this._name = nameResult.value;

        return success();
    }

    private recordNameChange(oldName: string): void {
        const toDate = new Date();
        const fromDate =
            this._nameHistory.at(-1)?.toDate ?? this.createdAt ?? toDate;

        this._nameHistory.push({ oldName, fromDate, toDate });
    }

    public updateStatus(status: OrganizationStatus): Result {
        if (this._organizationType !== OrganizationType.Concedent) {
            return failure({
                kind: failureKind.state,
                messageKeyword: keywords.organization.notConcedent,
            });
        }

        this._status = status;

        return success();
    }
}
