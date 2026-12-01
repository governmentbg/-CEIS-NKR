import { mergeAttributes, Node, type NodeViewProps } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import {
    buildExternalEmbedSrc,
    externalEmbedIframeAttributes,
    externalEmbedProviders,
    isExternalEmbedProviderKey,
} from "@/building-blocks/domain/external-embed";
import { IframeEmbedView } from "./iframe-embed-view";

export type ExternalEmbedAttributes = {
    readonly provider: string;
    readonly embedId: string;
};

declare module "@tiptap/core" {
    interface Commands<ReturnType> {
        externalEmbed: {
            insertExternalEmbed: (
                attributes: ExternalEmbedAttributes,
            ) => ReturnType;
        };
    }
}

export const ExternalEmbed = Node.create({
    name: "externalEmbed",
    group: "block",
    atom: true,
    selectable: true,

    addAttributes() {
        return {
            provider: {
                default: null,
                parseHTML: (element) =>
                    element.dataset.nkrEmbedProvider ?? null,
                renderHTML: (attributes) => ({
                    "data-nkr-embed-provider": attributes.provider,
                }),
            },
            embedId: {
                default: null,
                parseHTML: (element) => element.dataset.nkrEmbedId ?? null,
                renderHTML: (attributes) => ({
                    "data-nkr-embed-id": attributes.embedId,
                }),
            },
        };
    },

    parseHTML() {
        return [{ tag: "iframe[data-nkr-embed-provider][data-nkr-embed-id]" }];
    },

    renderHTML({ node, HTMLAttributes }) {
        const { provider, embedId } = node.attrs as ExternalEmbedAttributes;
        const config = isExternalEmbedProviderKey(provider)
            ? externalEmbedProviders[provider]
            : null;

        return [
            "iframe",
            mergeAttributes(HTMLAttributes, externalEmbedIframeAttributes, {
                width: config?.width ?? "",
                height: config?.height ?? "",
                allow: config?.allow ?? "",
                sandbox: config?.sandbox ?? "",
                title: config?.title ?? "",
                src: buildExternalEmbedSrc(provider, embedId) ?? "",
            }),
        ];
    },

    addNodeView() {
        return ReactNodeViewRenderer(ExternalEmbedView);
    },

    addCommands() {
        return {
            insertExternalEmbed:
                (attributes) =>
                ({ commands }) =>
                    commands.insertContent({
                        type: this.name,
                        attrs: attributes,
                    }),
        };
    },
});

function ExternalEmbedView({ node }: NodeViewProps) {
    const { provider, embedId } = node.attrs as ExternalEmbedAttributes;
    const config = isExternalEmbedProviderKey(provider)
        ? externalEmbedProviders[provider]
        : null;

    return (
        <IframeEmbedView
            allow={config?.allow}
            allowFullScreen
            className={
                config?.fillWidth
                    ? "w-full rounded-md border border-slate-200"
                    : "w-full max-w-xl rounded-md border border-slate-200"
            }
            sandbox={config?.sandbox}
            src={buildExternalEmbedSrc(provider, embedId) ?? ""}
            style={
                config
                    ? { aspectRatio: `${config.width} / ${config.height}` }
                    : undefined
            }
            title={config?.title}
        />
    );
}
