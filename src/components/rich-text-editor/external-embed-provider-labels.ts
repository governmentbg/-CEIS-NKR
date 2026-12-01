import {
    type Keyword,
    str,
} from "@/building-blocks/application/localization-keywords";
import type { ExternalEmbedProviderKey } from "@/building-blocks/domain/external-embed";

// Kept alongside the provider registry key so adding a provider in
// external-embed.ts without a matching entry here fails the build.
export const externalEmbedProviderLabelKeywords: Record<
    ExternalEmbedProviderKey,
    Keyword
> = {
    youtube: str.richTextEditor.externalEmbed.providers.youtube,
    nkrSpravki: str.richTextEditor.externalEmbed.providers.nkrSpravki,
    nkrMetabase: str.richTextEditor.externalEmbed.providers.nkrSpravki,
};
