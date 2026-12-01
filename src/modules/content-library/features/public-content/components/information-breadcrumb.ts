import { str } from "@/building-blocks/application/localization";
import type { NkrBreadcrumbItem } from "@/components/page/nkr-breadcrumb";

export const informationBreadcrumbs: NkrBreadcrumbItem[] = [
    { href: "/", label: str.core.start },
    {
        href: "/information",
        label: str.core.nav.information,
    },
];
