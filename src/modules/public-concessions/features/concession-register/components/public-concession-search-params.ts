import { formatIsoCalendarDate } from "@/building-blocks/domain/calendar-date";

import type { SortDirection } from "@/building-blocks/domain/pagination";
import {
    publicConcessionFilterParam,
    publicConcessionMinSearchLength,
} from "./public-concession-register-filters";

/**
 * A search as a form holds it while the user edits: every value is a string (or
 * a Date from a picker) because it is written straight into the URL on submit,
 * and parsing it back into domain values is the server's job.
 */
export type PublicConcessionSearchDraft = {
    readonly publicationNumber: string;
    readonly concessionName: string;
    readonly concedentName: string;
    readonly concessionaireName: string;
    readonly concessionKinds: readonly string[];
    readonly subjectTypes: readonly string[];
    readonly statuses: readonly string[];
    readonly districtIds: readonly string[];
    readonly municipalityIds: readonly string[];
    readonly settlementIds: readonly string[];
    readonly threshold: string;
    readonly relatedProcedure: string;
    readonly openedFrom: Date | null;
    readonly openedTo: Date | null;
    readonly contractSignedFrom: Date | null;
    readonly contractSignedTo: Date | null;
    readonly contractStartsFrom: Date | null;
    readonly contractStartsTo: Date | null;
    readonly terminatedFrom: Date | null;
    readonly terminatedTo: Date | null;
    readonly sortBy: string;
    readonly sortDirection: SortDirection;
};

export const emptyPublicConcessionSearchDraft: PublicConcessionSearchDraft = {
    publicationNumber: "",
    concessionName: "",
    concedentName: "",
    concessionaireName: "",
    concessionKinds: [],
    subjectTypes: [],
    statuses: [],
    districtIds: [],
    municipalityIds: [],
    settlementIds: [],
    threshold: "",
    relatedProcedure: "",
    openedFrom: null,
    openedTo: null,
    contractSignedFrom: null,
    contractSignedTo: null,
    contractStartsFrom: null,
    contractStartsTo: null,
    terminatedFrom: null,
    terminatedTo: null,
    sortBy: "",
    sortDirection: "asc",
};

/** The draft fields carrying a free-text criterion, which has a minimum length. */
const textCriterionFields = [
    "publicationNumber",
    "concessionName",
    "concedentName",
    "concessionaireName",
] as const satisfies readonly (keyof PublicConcessionSearchDraft)[];

export type PublicConcessionTextCriterion =
    (typeof textCriterionFields)[number];

/**
 * The text criteria that are present but below the minimum length. The server
 * drops such a term at parse time, so submitting one would silently search
 * without it; the surfaces block the submit on this instead.
 */
export function findShortTextCriteria(
    draft: PublicConcessionSearchDraft,
): readonly PublicConcessionTextCriterion[] {
    return textCriterionFields.filter((field) => {
        const length = draft[field].trim().length;

        return length > 0 && length < publicConcessionMinSearchLength;
    });
}

/**
 * Turns a draft into the register's query string. Shared by every surface that
 * submits a search — the register's own dialog and the landing page — so a
 * criterion always travels under the same parameter name. `page` is deliberately
 * never carried over: a new search invalidates the current offset.
 */
export function toPublicConcessionSearchQuery(
    draft: PublicConcessionSearchDraft,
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
        publicConcessionFilterParam.publicationNumber,
        draft.publicationNumber.trim(),
    );
    setParam(
        publicConcessionFilterParam.concessionName,
        draft.concessionName.trim(),
    );
    setParam(
        publicConcessionFilterParam.concedentName,
        draft.concedentName.trim(),
    );
    setParam(
        publicConcessionFilterParam.concessionaireName,
        draft.concessionaireName.trim(),
    );
    setParam(
        publicConcessionFilterParam.concessionKinds,
        draft.concessionKinds.join(","),
    );
    setParam(
        publicConcessionFilterParam.subjectTypes,
        draft.subjectTypes.join(","),
    );
    setParam(publicConcessionFilterParam.statuses, draft.statuses.join(","));
    setParam(
        publicConcessionFilterParam.districtIds,
        draft.districtIds.join(","),
    );
    setParam(
        publicConcessionFilterParam.municipalityIds,
        draft.municipalityIds.join(","),
    );
    setParam(
        publicConcessionFilterParam.settlementIds,
        draft.settlementIds.join(","),
    );
    setParam(publicConcessionFilterParam.threshold, draft.threshold);
    setParam(
        publicConcessionFilterParam.relatedProcedure,
        draft.relatedProcedure,
    );
    setDateParam(publicConcessionFilterParam.openedFrom, draft.openedFrom);
    setDateParam(publicConcessionFilterParam.openedTo, draft.openedTo);
    setDateParam(
        publicConcessionFilterParam.contractSignedFrom,
        draft.contractSignedFrom,
    );
    setDateParam(
        publicConcessionFilterParam.contractSignedTo,
        draft.contractSignedTo,
    );
    setDateParam(
        publicConcessionFilterParam.contractStartsFrom,
        draft.contractStartsFrom,
    );
    setDateParam(
        publicConcessionFilterParam.contractStartsTo,
        draft.contractStartsTo,
    );
    setDateParam(
        publicConcessionFilterParam.terminatedFrom,
        draft.terminatedFrom,
    );
    setDateParam(publicConcessionFilterParam.terminatedTo, draft.terminatedTo);

    if (draft.sortBy) {
        params.set("sort", draft.sortBy);
        params.set("dir", draft.sortDirection);
    }

    return params.toString();
}
