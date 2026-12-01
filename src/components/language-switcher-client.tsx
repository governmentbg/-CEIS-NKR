"use client";

import { IconChevronDown } from "@tabler/icons-react";
import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { formValidationService } from "@/building-blocks/application/forms";
import {
    type Keyword,
    str,
    useLocale,
    useTranslator,
} from "@/building-blocks/application/localization-client";
import {
    type CultureType,
    cultureTypes,
    isCultureType,
} from "@/building-blocks/domain/culture-type";
import type { Result } from "@/building-blocks/domain/result";
import {
    NkrDropdownMenu,
    NkrDropdownMenuRadioGroup,
    NkrDropdownMenuRadioItem,
} from "./common/nkr-dropdown-menu";
import { tw } from "./lib/utils";

const languageKeywords: Record<
    CultureType,
    { readonly name: Keyword; readonly shortName: Keyword }
> = {
    bg: { name: str.core.languages.bg, shortName: str.core.languages.bgShort },
    en: { name: str.core.languages.en, shortName: str.core.languages.enShort },
};

export function LanguageSwitcherClient({
    changeLanguageAction,
}: {
    readonly changeLanguageAction: (culture: CultureType) => Promise<Result>;
}) {
    const router = useRouter();
    const t = useTranslator();
    const [selectedLanguage, setSelectedLanguage] = useOptimistic(useLocale());
    const [isPending, startTransition] = useTransition();

    function switchLanguage(language: unknown) {
        if (!isCultureType(language) || language === selectedLanguage) {
            return;
        }

        startTransition(async () => {
            setSelectedLanguage(language);

            const result = await changeLanguageAction(language);

            if (!result.isSuccess) {
                formValidationService.showToastError(result.error, t);
                return;
            }

            router.refresh();
        });
    }

    return (
        <NkrDropdownMenu
            align="end"
            contentClassName={tw`w-auto min-w-36`}
            triggerClassName={tw`size-auto h-9 gap-1 border-transparent bg-transparent px-2 text-base font-bold text-slate-900 hover:bg-slate-50 active:bg-slate-100 lg:h-11`}
            trigger={
                <>
                    <span className="sr-only">
                        {t(str.core.languageSwitcher.label)}
                    </span>{" "}
                    {t(languageKeywords[selectedLanguage].shortName)}
                    <IconChevronDown />
                </>
            }
        >
            <NkrDropdownMenuRadioGroup
                onValueChange={switchLanguage}
                value={selectedLanguage}
            >
                {cultureTypes.map((language) => (
                    <NkrDropdownMenuRadioItem
                        closeOnClick
                        disabled={isPending}
                        key={language}
                        value={language}
                    >
                        {t(languageKeywords[language].name)}
                    </NkrDropdownMenuRadioItem>
                ))}
            </NkrDropdownMenuRadioGroup>
        </NkrDropdownMenu>
    );
}
