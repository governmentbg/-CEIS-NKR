import { redirect } from "next/navigation";

import {
    preliminaryControlAuthorizationService,
    preliminaryControlPath,
} from "@/modules/preliminary-control";

export default async function AdminPreliminaryControlPage({
    params,
}: Readonly<{
    params: Promise<{ controlId: string }>;
}>) {
    await preliminaryControlAuthorizationService.requirePreliminaryControlManageAll();

    const { controlId } = await params;

    redirect(`${preliminaryControlPath(controlId)}/opinion`);
}
