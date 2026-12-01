import { featureFlags } from "@/building-blocks/application/feature-flags";
import { changeLanguageAction } from "@/modules/core";
import { LanguageSwitcherClient } from "./language-switcher-client";

export function LanguageSwitcher() {
    if (!featureFlags.canChangeLanguage) {
        return null;
    }

    return (
        <LanguageSwitcherClient changeLanguageAction={changeLanguageAction} />
    );
}
