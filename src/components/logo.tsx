import Image from "next/image";
import Link from "next/link";

import { getTranslator, str } from "@/building-blocks/application/localization";

async function Logo() {
    const t = await getTranslator();

    return (
        // The image is decorative, so the link carries the name: without it the
        // only home link on every page announces as an unnamed link.
        <Link
            aria-label={t(str.core.start)}
            href="/"
            className="flex items-center gap-3 shrink-0"
        >
            <Image
                src="/logo.svg"
                alt=""
                width={51}
                height={64}
                priority
                className="lg:h-16 h-9 w-auto shrink-0"
            />
        </Link>
    );
}

export default Logo;
