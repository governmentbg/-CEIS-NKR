"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";

export function ProcedureDocumentPrivateBadge() {
    const t = useTranslator();

    return (
        <Badge variant="secondary">
            {t(str.procedures.documents.visibility.private)}
        </Badge>
    );
}
