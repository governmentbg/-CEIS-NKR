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
    type ValidationIssue,
} from "@/building-blocks/domain/result";
import { StringType } from "@/building-blocks/domain/string-type";
import { validation } from "@/building-blocks/domain/validation";
import {
    ConcessionSubcontractingActivity,
    type ConcessionSubcontractingActivityProps,
} from "./concession-subcontracting-activity";

export const ConcessionSubcontractingConditionsMaxLength = StringType.Text4000;
export const ConcessionSubcontractingSharePercentageMax = 100;

export interface ConcessionSubcontractingProps extends IAuditedEntity {
    readonly id: string;
    readonly concessionId: string;
    readonly conditionsOnSubcontracting: string | null;
    readonly participantDeclaredSubcontractorsInApplication: boolean | null;
    readonly applicationSpecifiesNamedSubcontractors: boolean | null;
    readonly subcontractedSharePercentage: number | null;
    readonly activities: ConcessionSubcontractingActivityProps[];
}

export interface ConcessionSubcontractingListEntryInput {
    readonly id: string | null;
    readonly value: string;
}

export interface UpdateConcessionSubcontractingInfoInput {
    readonly conditionsOnSubcontracting: string | null;
    readonly participantDeclaredSubcontractorsInApplication: boolean | null;
    readonly applicationSpecifiesNamedSubcontractors: boolean | null;
    readonly subcontractedSharePercentage: number | null;
    readonly activities: readonly ConcessionSubcontractingListEntryInput[];
}

export class ConcessionSubcontracting extends AuditedEntityBase {
    private readonly _id: string;
    private readonly _concessionId: string;
    private _conditionsOnSubcontracting: string | null;
    private _participantDeclaredSubcontractorsInApplication: boolean | null;
    private _applicationSpecifiesNamedSubcontractors: boolean | null;
    private _subcontractedSharePercentage: number | null;
    private readonly _activities: ConcessionSubcontractingActivity[];

    private _isPersisted: boolean;
    private _hasPendingRootChanges: boolean;
    private readonly _addedActivityIds: Set<string>;
    private readonly _updatedActivityIds: Set<string>;
    private readonly _removedActivityIds: Set<string>;

    public constructor(props: ConcessionSubcontractingProps) {
        super(props);
        this._id = props.id;
        this._concessionId = props.concessionId;
        this._conditionsOnSubcontracting = props.conditionsOnSubcontracting;
        this._participantDeclaredSubcontractorsInApplication =
            props.participantDeclaredSubcontractorsInApplication;
        this._applicationSpecifiesNamedSubcontractors =
            props.applicationSpecifiesNamedSubcontractors;
        this._subcontractedSharePercentage = props.subcontractedSharePercentage;
        this._activities = props.activities.map(
            (activity) => new ConcessionSubcontractingActivity(activity),
        );

        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedActivityIds = new Set();
        this._updatedActivityIds = new Set();
        this._removedActivityIds = new Set();
    }

    public get id(): string {
        return this._id;
    }

    public get concessionId(): string {
        return this._concessionId;
    }

    public get conditionsOnSubcontracting(): string | null {
        return this._conditionsOnSubcontracting;
    }

    public get participantDeclaredSubcontractorsInApplication():
        | boolean
        | null {
        return this._participantDeclaredSubcontractorsInApplication;
    }

    public get applicationSpecifiesNamedSubcontractors(): boolean | null {
        return this._applicationSpecifiesNamedSubcontractors;
    }

    public get subcontractedSharePercentage(): number | null {
        return this._subcontractedSharePercentage;
    }

    public get activities(): readonly ConcessionSubcontractingActivity[] {
        return [...this._activities];
    }

    public get isPersisted(): boolean {
        return this._isPersisted;
    }

    public get hasPendingRootChanges(): boolean {
        return this._hasPendingRootChanges;
    }

    public get addedActivities(): readonly ConcessionSubcontractingActivity[] {
        return this._activities.filter((activity) =>
            this._addedActivityIds.has(activity.id),
        );
    }

    public get updatedActivities(): readonly ConcessionSubcontractingActivity[] {
        return this._activities.filter((activity) =>
            this._updatedActivityIds.has(activity.id),
        );
    }

    public get removedActivityIds(): readonly string[] {
        return [...this._removedActivityIds];
    }

    public static create(input: {
        readonly concessionId: string;
    }): Result<ConcessionSubcontracting> {
        const issues = validation.validateUuId({
            path: ["concessionId"],
            value: input.concessionId,
            isRequired: true,
        });

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        const concessionSubcontracting = new ConcessionSubcontracting({
            id: createUuid(),
            concessionId: input.concessionId,
            conditionsOnSubcontracting: null,
            participantDeclaredSubcontractorsInApplication: null,
            applicationSpecifiesNamedSubcontractors: null,
            subcontractedSharePercentage: null,
            activities: [],
        });
        concessionSubcontracting._isPersisted = false;

        return success(concessionSubcontracting);
    }

    public updateInfo(input: UpdateConcessionSubcontractingInfoInput): Result {
        const activitiesResult = syncListEntries({
            path: "activities",
            entries: input.activities,
            existingIds: this._activities.map((activity) => activity.id),
            add: (value) => this.addActivity(value),
            update: (id, value) => this.updateActivity(id, value),
            remove: (id) => this.removeActivity(id),
        });
        if (!activitiesResult.isSuccess) {
            return activitiesResult;
        }

        const issues = [
            ...validateOptionalText(
                ["conditionsOnSubcontracting"],
                input.conditionsOnSubcontracting,
                { maxLength: ConcessionSubcontractingConditionsMaxLength },
            ),
            ...validation.validateNumber({
                path: ["subcontractedSharePercentage"],
                value: input.subcontractedSharePercentage,
                min: 0,
                max: ConcessionSubcontractingSharePercentageMax,
                integer: false,
                maxDecimalPlaces: 2,
                isRequired: false,
            }),
            ...activitiesResult.value,
        ];

        const [firstIssue] = issues;
        if (firstIssue) {
            return failure({
                kind: failureKind.validation,
                messageKeyword: firstIssue.messageKeyword,
                issues,
            });
        }

        this._conditionsOnSubcontracting = input.conditionsOnSubcontracting;
        this._participantDeclaredSubcontractorsInApplication =
            input.participantDeclaredSubcontractorsInApplication;
        this._applicationSpecifiesNamedSubcontractors =
            input.applicationSpecifiesNamedSubcontractors;
        this._subcontractedSharePercentage = input.subcontractedSharePercentage;
        this._hasPendingRootChanges = true;
        return success();
    }

    public addActivity(value: string): Result {
        const result = ConcessionSubcontractingActivity.create({
            concessionSubcontractingId: this._id,
            value,
        });
        if (!result.isSuccess) {
            return result;
        }

        this._activities.push(result.value);
        this._addedActivityIds.add(result.value.id);
        return success();
    }

    public updateActivity(activityId: string, value: string): Result {
        const activity = this._activities.find(
            (candidate) => candidate.id === activityId,
        );
        if (!activity) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword:
                    keywords.concessions.errors.subcontractingActivityNotFound,
            });
        }

        const previousValue = activity.value;
        const result = activity.updateValue(value);
        if (!result.isSuccess) {
            return result;
        }

        if (
            activity.value !== previousValue &&
            !this._addedActivityIds.has(activity.id)
        ) {
            this._updatedActivityIds.add(activity.id);
        }
        return success();
    }

    public removeActivity(activityId: string): Result {
        const index = this._activities.findIndex(
            (candidate) => candidate.id === activityId,
        );
        if (index === -1) {
            return failure({
                kind: failureKind.notFound,
                messageKeyword:
                    keywords.concessions.errors.subcontractingActivityNotFound,
            });
        }

        this._activities.splice(index, 1);
        this._updatedActivityIds.delete(activityId);
        if (this._addedActivityIds.has(activityId)) {
            this._addedActivityIds.delete(activityId);
        } else {
            this._removedActivityIds.add(activityId);
        }
        return success();
    }

    // Called by the repository once every write of this aggregate succeeded, so
    // a second save neither repeats an insert nor updates/deletes a row that is
    // no longer pending.
    public markPersisted(): void {
        this._isPersisted = true;
        this._hasPendingRootChanges = false;
        this._addedActivityIds.clear();
        this._updatedActivityIds.clear();
        this._removedActivityIds.clear();
    }
}

// Entries missing from the submission are removed, entries with an id are
// updated and entries without one are added. Row issues are collected rather
// than returned on the first failure, so every invalid row shows its own error.
function syncListEntries(options: {
    readonly path: string;
    readonly entries: readonly ConcessionSubcontractingListEntryInput[];
    readonly existingIds: readonly string[];
    readonly add: (value: string) => Result;
    readonly update: (id: string, value: string) => Result;
    readonly remove: (id: string) => Result;
}): Result<readonly ValidationIssue[]> {
    const submittedIds = new Set(
        options.entries.flatMap((entry) => (entry.id ? [entry.id] : [])),
    );
    for (const id of options.existingIds) {
        if (!submittedIds.has(id)) {
            options.remove(id);
        }
    }

    const issues: ValidationIssue[] = [];
    for (const [index, entry] of options.entries.entries()) {
        const result = entry.id
            ? options.update(entry.id, entry.value)
            : options.add(entry.value);
        if (result.isSuccess) {
            continue;
        }
        if (result.error.kind !== failureKind.validation) {
            return result;
        }

        issues.push(
            ...(result.error.issues ?? []).map((issue) => ({
                ...issue,
                path: [options.path, index, ...issue.path],
            })),
        );
    }

    return success(issues);
}

function validateOptionalText(
    path: readonly string[],
    value: string | null,
    options: { readonly maxLength: StringType },
): readonly ValidationIssue[] {
    if (value === null) {
        return [];
    }

    return validation.validateRequiredText({
        path: [...path],
        value,
        maxLength: options.maxLength,
    });
}
