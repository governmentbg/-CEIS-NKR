import {
    AuditedEntityBase,
    type IAuditedEntity,
} from "@/building-blocks/domain/audited-entity";
import type { CultureType } from "@/building-blocks/domain/culture-type";
import { createUuid } from "@/building-blocks/domain/ids";
import {
    failure,
    failureKind,
    type Result,
    success,
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import { emailRegex } from "@/building-blocks/domain/validation/regex";
import {
    SubscriptionFilter,
    type SubscriptionFilterProps,
} from "./subscription-filter";
import type { SubscriptionFilterType } from "./subscription-filter-type";

export const emailMaxLength = StringType.Text250;

export interface EmailSubscriptionProps extends IAuditedEntity {
    readonly id: string;
    readonly email: string;
    readonly locale: CultureType;
    readonly filters: SubscriptionFilterProps[];
}

export interface CreateEmailSubscriptionInput {
    readonly email: string;
    readonly locale: CultureType;
}

export interface AddFilterInput {
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export interface AddFilterResult {
    readonly wasAdded: boolean;
}

export interface UpdateFilterInput {
    readonly filterId: string;
    readonly type: SubscriptionFilterType;
    readonly filter: unknown;
    readonly canonicalFilterKey: string;
}

export interface UpdateFilterResult {
    readonly wasUpdated: boolean;
}

export class EmailSubscription extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _email: string;
    private _locale: CultureType;
    private readonly _filters: SubscriptionFilter[];

    private _isPersisted: boolean;
    private _hasPendingRootChanges: boolean;
    private readonly _addedFilterIds: Set<string>;
    private readonly _updatedFilterIds: Set<string>;
    private readonly _removedFilterIds: Set<string>;

    public constructor(props: EmailSubscriptionProps) {
        super(props);
        this._id = props.id;
        this._email = props.email;
        this._locale = props.locale;
        this._filters = props.filters.map(
            (filter) => new SubscriptionFilter(filter),
        );

        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedFilterIds = new Set();
        this._updatedFilterIds = new Set();
        this._removedFilterIds = new Set();
    }

    public get id(): string {
        return this._id;
    }

    public get email(): string {
        return this._email;
    }

    public get locale(): CultureType {
        return this._locale;
    }

    public get filters(): readonly SubscriptionFilter[] {
        return [...this._filters];
    }

    public get addedFilters(): readonly SubscriptionFilter[] {
        return this._filters.filter((filter) =>
            this._addedFilterIds.has(filter.id),
        );
    }

    public get updatedFilters(): readonly SubscriptionFilter[] {
        return this._filters.filter((filter) =>
            this._updatedFilterIds.has(filter.id),
        );
    }

    public get removedFilterIds(): readonly string[] {
        return [...this._removedFilterIds];
    }

    public get hasPendingRootChanges(): boolean {
        return this._hasPendingRootChanges;
    }

    public get isPersisted(): boolean {
        return this._isPersisted;
    }

    public static create(
        input: CreateEmailSubscriptionInput,
    ): Result<EmailSubscription> {
        const email = input.email.trim().toLowerCase();
        const issues: ValidationIssue[] = [
            ...validation.validateRegex({
                path: ["email"],
                value: email,
                regex: emailRegex,
                messageKeyword: validation.keywords.invalidEmail,
                isRequired: true,
            }),
            ...validation.validateMaxLength({
                path: ["email"],
                value: email,
                maxLength: emailMaxLength,
            }),
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const emailSubscription = new EmailSubscription({
            id: createUuid(),
            email,
            locale: input.locale,
            filters: [],
        });
        emailSubscription._isPersisted = false;

        return success(emailSubscription);
    }

    public updateLocale(locale: CultureType): void {
        this._locale = locale;
        this._hasPendingRootChanges = true;
    }

    public addFilter(input: AddFilterInput): Result<AddFilterResult> {
        const existing = this._filters.find(
            (filter) =>
                filter.type === input.type &&
                filter.canonicalFilterKey === input.canonicalFilterKey,
        );
        if (existing) {
            return success({ wasAdded: false });
        }

        const filterResult = SubscriptionFilter.create({
            emailSubscriptionId: this._id,
            type: input.type,
            filter: input.filter,
            canonicalFilterKey: input.canonicalFilterKey,
        });
        if (!filterResult.isSuccess) {
            return filterResult;
        }

        this._filters.push(filterResult.value);
        this._addedFilterIds.add(filterResult.value.id);
        return success({ wasAdded: true });
    }

    // wasUpdated is false, not a failure, when the edited criteria collide with
    // a different filter already on this subscription — the caller decides
    // whether that is worth telling the user about, same as addFilter.
    public updateFilter(input: UpdateFilterInput): Result<UpdateFilterResult> {
        const target = this._filters.find(
            (filter) =>
                filter.id === input.filterId && filter.type === input.type,
        );
        if (!target) {
            throw new Error(
                `Filter ${input.filterId} of type ${input.type} does not belong to email subscription ${this._id}`,
            );
        }

        const collidesWithAnotherFilter = this._filters.some(
            (filter) =>
                filter.id !== input.filterId &&
                filter.type === target.type &&
                filter.canonicalFilterKey === input.canonicalFilterKey,
        );
        if (collidesWithAnotherFilter) {
            return success({ wasUpdated: false });
        }

        const updateResult = target.update({
            filter: input.filter,
            canonicalFilterKey: input.canonicalFilterKey,
        });
        if (!updateResult.isSuccess) {
            return updateResult;
        }

        this._updatedFilterIds.add(target.id);
        return success({ wasUpdated: true });
    }

    public removeFilter(filterId: string): void {
        const index = this._filters.findIndex(
            (filter) => filter.id === filterId,
        );
        if (index === -1) {
            throw new Error(
                `Filter ${filterId} does not belong to email subscription ${this._id}`,
            );
        }

        this._filters.splice(index, 1);
        this._updatedFilterIds.delete(filterId);

        const wasNotYetPersisted = this._addedFilterIds.delete(filterId);
        if (!wasNotYetPersisted) {
            this._removedFilterIds.add(filterId);
        }
    }

    // Called by the repository once every write of this aggregate succeeded, so
    // a second save neither repeats an insert nor adds a filter that is already
    // persisted.
    public markPersisted(): void {
        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedFilterIds.clear();
        this._updatedFilterIds.clear();
        this._removedFilterIds.clear();
    }
}
