"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { NkrMessage } from "@/components/common/nkr-message";

// States, in prose, that the concession is conducted jointly with other
// concedents under a joint concession agreement (чл. 17, ал. 6 ЗК) and names them.
// Sits above the page's introduction because it is a fact about what the author
// is filling in, not one of the fields being filled in.
export function JointConcessionNotice({
    jointConcedentNames,
}: {
    readonly jointConcedentNames: readonly string[];
}) {
    const t = useTranslator();

    return (
        <NkrMessage title={str.procedures.basicData.jointConcession.title}>
            {t(str.procedures.basicData.jointConcession.description, {
                names: jointConcedentNames.join(", "),
            })}
        </NkrMessage>
    );
}
