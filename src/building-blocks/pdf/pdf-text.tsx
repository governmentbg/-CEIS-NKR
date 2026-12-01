import { Text } from "@react-pdf/renderer";
import {
    Children,
    type ComponentProps,
    type ReactElement,
    type ReactNode,
} from "react";

import { pdfNoSyllableBreakPenalty } from "./pdf-fonts";

// @react-pdf's layout reads `hyphenationPenalty` from a Text's props, but its
// published TextProps does not declare it.
const noSyllableBreakProps = {
    hyphenationPenalty: pdfNoSyllableBreakPenalty,
} as object;

// The fonts carry "ѝ" and "ѐ" only as single letters and have no separate
// grave accent, so the same letter typed as a base letter followed by a
// combining mark would print without its accent.
function composeAccentedLetters(children: ReactNode): ReactNode {
    if (typeof children === "string") {
        return children.normalize("NFC");
    }

    return Children.map(children, (child) =>
        typeof child === "string" ? child.normalize("NFC") : child,
    );
}

export function PdfText(props: ComponentProps<typeof Text>): ReactElement {
    const composedProps =
        "children" in props
            ? { ...props, children: composeAccentedLetters(props.children) }
            : props;

    return <Text {...noSyllableBreakProps} {...composedProps} />;
}
