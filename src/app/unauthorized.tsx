import { IconDownload } from "@tabler/icons-react";
import Link from "next/link";
import { getTranslator, str } from "@/building-blocks/application/localization";
import { Button } from "@/components/ui/button";

export default async function UnauthorizedPage() {
    const t = await getTranslator();

    return (
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
            <h1 className="text-2xl font-bold">
                {t(str.core.unauthorized.title)}
            </h1>
            <p className="text-muted-foreground">
                {t(str.core.unauthorized.description)}
            </p>
            <Button
                className="h-9 lg:h-11"
                render={<Link href="/login" />}
                nativeButton={false}
                color="blue"
                emphasis="tertiary"
            >
                <IconDownload data-icon="inline-start" className="-rotate-90" />
                {t(str.core.login)}
            </Button>
        </main>
    );
}
