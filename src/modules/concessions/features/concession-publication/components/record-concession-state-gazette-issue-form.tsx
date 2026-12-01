"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { useFormAction } from "@/building-blocks/application/forms";
import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrDatePicker } from "@/components/forms/nkr-date-picker";
import { NkrForm } from "@/components/forms/nkr-form";
import { NkrTextInput } from "@/components/forms/nkr-input";
import { Button } from "@/components/ui/button";
import { FieldSet } from "@/components/ui/field";
import { recordConcessionStateGazetteIssueAction } from "../application/record-concession-state-gazette-issue/record-concession-state-gazette-issue.action";
import { maxStateGazetteIssueNumberLength } from "../domain/concession-publication";

const stateGazette = str.concessions.publication.stateGazette;

export function RecordConcessionStateGazetteIssueForm({
    concessionPublicationId,
}: {
    readonly concessionPublicationId: string;
}) {
    const t = useTranslator();
    const router = useRouter();
    const [issueNumber, setIssueNumber] = useState("");
    const [issueDate, setIssueDate] = useState<Date | null>(null);

    const { isPending, error, formProps } = useFormAction({
        action: recordConcessionStateGazetteIssueAction,
        successMessage: stateGazette.recorded,
        onSuccessAction: () => router.refresh(),
        toInputAction: () => ({
            concessionPublicationId,
            stateGazetteIssueNumber: issueNumber,
            stateGazetteIssueDate: issueDate,
        }),
    });

    return (
        <NkrForm className="grid w-full gap-4" {...formProps}>
            <FieldSet className="gap-4" disabled={isPending}>
                <div className="grid gap-4 sm:grid-cols-2">
                    <NkrTextInput
                        autoComplete="off"
                        characterLimit={maxStateGazetteIssueNumberLength}
                        label={t(stateGazette.issueNumber)}
                        name="stateGazetteIssueNumber"
                        onChange={(event) => setIssueNumber(event.target.value)}
                        required
                        resultError={error}
                        showRequiredMark
                        value={issueNumber}
                    />
                    <NkrDatePicker
                        label={stateGazette.issueDate}
                        name="stateGazetteIssueDate"
                        onValueChange={(date) => setIssueDate(date ?? null)}
                        required
                        resultError={error}
                        showRequiredMark
                        value={issueDate}
                    />
                </div>
                <div className="flex">
                    <Button color="orange" type="submit">
                        {t(
                            isPending
                                ? stateGazette.recording
                                : stateGazette.record,
                        )}
                    </Button>
                </div>
            </FieldSet>
        </NkrForm>
    );
}
