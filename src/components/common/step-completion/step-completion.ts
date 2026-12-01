import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";

export type StepCompletion = "inProgress" | "complete" | "locked";

export const stepCompletionKeywords: Readonly<Record<StepCompletion, Keyword>> =
    {
        inProgress: str.stepCompletion.inProgress,
        complete: str.stepCompletion.complete,
        locked: str.stepCompletion.locked,
    };
