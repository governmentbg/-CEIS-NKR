"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

export function ConcessionJointConcessionNotice({
    jointConcedentNames,
}: {
    readonly jointConcedentNames: readonly string[];
}) {
    const t = useTranslator();

    return (
        <NkrMessage title={str.concessions.basicData.jointConcession.title}>
            {t(str.concessions.basicData.jointConcession.description, {
                names: jointConcedentNames.join(", "),
            })}
        </NkrMessage>
    );
}
