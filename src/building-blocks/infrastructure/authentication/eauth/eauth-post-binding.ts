import { escapeXml } from "./eauth-xml";

// eAuth expects the AuthnRequest over the HTTP-POST binding, and only accepts
// requests issued inside a ~30 second window, so the form is built per request
// and submitted as soon as it reaches the browser.
export function createEauthPostBindingForm({
    destination,
    encodedRequest,
    submitLabel,
    title,
}: {
    readonly destination: string;
    readonly encodedRequest: string;
    readonly submitLabel: string;
    readonly title: string;
}): string {
    return [
        "<!doctype html>",
        '<html lang="bg">',
        "<head>",
        '<meta charset="utf-8">',
        `<title>${escapeXml(title)}</title>`,
        "</head>",
        "<body>",
        `<form method="post" action="${escapeXml(destination)}">`,
        `<input type="hidden" name="SAMLRequest" value="${escapeXml(encodedRequest)}">`,
        `<noscript><button type="submit">${escapeXml(submitLabel)}</button></noscript>`,
        "</form>",
        "<script>document.forms[0].submit();</script>",
        "</body>",
        "</html>",
    ].join("");
}
