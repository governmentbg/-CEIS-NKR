"use client";

import {
    str,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import { Badge } from "@/components/ui/badge";

export function ConcessionDocumentPrivateBadge() {
    const t = useTranslator();

    return (
        <Badge variant="secondary">
            {t(str.concessions.documents.visibility.private)}
        </Badge>
    );
}
