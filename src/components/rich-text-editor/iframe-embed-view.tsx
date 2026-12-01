import { NodeViewWrapper } from "@tiptap/react";
import type { CSSProperties } from "react";

// Shared NodeView shell for iframe-backed embed nodes (external-embed-extension
// here): each node resolves
// its own trusted `src` and display attributes, and only hands the result
// here to render.
export function IframeEmbedView({
    src,
    title,
    className,
    style,
    allow,
    allowFullScreen = false,
    // allow-same-origin is required alongside allow-scripts: without it the
    // framed document gets an opaque origin, which breaks the YouTube
    // player's own same-origin checks (renders black).
    sandbox = "allow-scripts allow-same-origin allow-popups allow-presentation",
}: {
    readonly src: string;
    readonly title?: string;
    readonly className: string;
    readonly style?: CSSProperties;
    readonly allow?: string;
    readonly allowFullScreen?: boolean;
    readonly sandbox?: string;
}) {
    return (
        <NodeViewWrapper className="not-prose" contentEditable={false}>
            <iframe
                allow={allow}
                allowFullScreen={allowFullScreen}
                className={className}
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox={sandbox}
                src={src}
                style={style}
                title={title}
            />
        </NodeViewWrapper>
    );
}
