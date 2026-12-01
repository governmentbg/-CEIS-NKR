import { formatIsoCalendarDate } from "@/building-blocks/domain/calendar-date";

import type { SortDirection } from "@/building-blocks/domain/pagination";

import {
    publicProcedureFilterParam,
    publicProcedureMinSearchLength,
} from "./public-procedure-register-filters";

/**
 * A search as a form holds it while the user edits: every value is a string (or
 * a Date from a picker) because it is written straight into the URL on submit,
 * and parsing it back into domain values is the server's job.
 */
export type PublicProcedureSearchDraft = {
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly concessionKinds: readonly string[];
    readonly procedureTypes: readonly string[];
    readonly subjectTypes: readonly string[];
    readonly statuses: readonly string[];
    readonly threshold: string;
    readonly batchStatus: string;
    readonly openedFrom: Date | null;
    readonly openedTo: Date | null;
    readonly terminatedFrom: Date | null;
    readonly terminatedTo: Date | null;
    readonly finishedFrom: Date | null;
    readonly finishedTo: Date | null;
    readonly suspendedFrom: Date | null;
    readonly suspendedTo: Date | null;
    readonly resumedFrom: Date | null;
    readonly resumedTo: Date | null;
    readonly relatedConcession: string;
    readonly sortBy: string;
    readonly sortDirection: SortDirection;
};

export const emptyPublicProcedureSearchDraft: PublicProcedureSearchDraft = {
    publicationNumber: "",
    concessionName: "",
    concedentName: "",
    concessionKinds: [],
    procedureTypes: [],
    subjectTypes: [],
    statuses: [],
    threshold: "",
    batchStatus: "",
    openedFrom: null,
    openedTo: null,
    terminatedFrom: null,
    terminatedTo: null,
    finishedFrom: null,
    finishedTo: null,
    suspendedFrom: null,
    suspendedTo: null,
    resumedFrom: null,
    resumedTo: null,
    relatedConcession: "",
    sortBy: "",
    sortDirection: "asc",
};

/** The draft fields carrying a free-text criterion, which has a minimum length. */
const textCriterionFields = [
    "publicationNumber",
    "concessionName",
    "concedentName",
] as const satisfies readonly (keyof PublicProcedureSearchDraft)[];

export type PublicProcedureTextCriterion = (typeof textCriterionFields)[number];

/**
 * The text criteria that are present but below the minimum length. The server
 * drops such a term at parse time, so submitting one would silently search
 * without it; the surfaces block the submit on this instead.
 */
export function findShortTextCriteria(
    draft: PublicProcedureSearchDraft,
): readonly PublicProcedureTextCriterion[] {
    return textCriterionFields.filter((field) => {
        const length = draft[field].trim().length;

        return length > 0 && length < publicProcedureMinSearchLength;
    });
}

/**
 * Turns a draft into the register's query string. Shared by every surface that
 * submits a search — the register's own dialog and the landing page — so a
 * criterion always travels under the same parameter name. `page` is deliberately
 * never carried over: a new search invalidates the current offset.
 */
export function toPublicProcedureSearchQuery(
    draft: PublicProcedureSearchDraft,
): string {
    const params = new URLSearchParams();

    const setParam = (param: string, value: string | undefined) => {
        if (value) {
            params.set(param, value);
        }
    };
    const setDateParam = (param: string, value: Date | null) => {
        if (value) {
            params.set(param, formatIsoCalendarDate(value));
        }
    };

    setParam(
        publicProcedureFilterParam.publicationNumber,
        draft.publicationNumber.trim(),
    );
    setParam(
        publicProcedureFilterParam.concessionName,
        draft.concessionName.trim(),
    );
    setParam(
        publicProcedureFilterParam.concedentName,
        draft.concedentName.trim(),
    );
    setParam(
        publicProcedureFilterParam.concessionKinds,
        draft.concessionKinds.join(","),
    );
    setParam(
        publicProcedureFilterParam.procedureTypes,
        draft.procedureTypes.join(","),
    );
    setParam(
        publicProcedureFilterParam.subjectTypes,
        draft.subjectTypes.join(","),
    );
    setParam(publicProcedureFilterParam.statuses, draft.statuses.join(","));
    setParam(publicProcedureFilterParam.threshold, draft.threshold);
    setParam(publicProcedureFilterParam.batchStatus, draft.batchStatus);
    setDateParam(publicProcedureFilterParam.openedFrom, draft.openedFrom);
    setDateParam(publicProcedureFilterParam.openedTo, draft.openedTo);
    setDateParam(
        publicProcedureFilterParam.terminatedFrom,
        draft.terminatedFrom,
    );
    setDateParam(publicProcedureFilterParam.terminatedTo, draft.terminatedTo);
    setDateParam(publicProcedureFilterParam.finishedFrom, draft.finishedFrom);
    setDateParam(publicProcedureFilterParam.finishedTo, draft.finishedTo);
    setDateParam(publicProcedureFilterParam.suspendedFrom, draft.suspendedFrom);
    setDateParam(publicProcedureFilterParam.suspendedTo, draft.suspendedTo);
    setDateParam(publicProcedureFilterParam.resumedFrom, draft.resumedFrom);
    setDateParam(publicProcedureFilterParam.resumedTo, draft.resumedTo);
    setParam(
        publicProcedureFilterParam.relatedConcession,
        draft.relatedConcession,
    );

    if (draft.sortBy) {
        params.set("sort", draft.sortBy);
        params.set("dir", draft.sortDirection);
    }

    return params.toString();
}
