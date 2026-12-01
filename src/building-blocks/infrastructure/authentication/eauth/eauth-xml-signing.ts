import "server-only";

import { SignedXml } from "xml-crypto";

import {
    type EauthCredential,
    toPemCertificate,
} from "./eauth-sp-configuration";

export const signatureAlgorithm =
    "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256";
export const digestAlgorithm = "http://www.w3.org/2001/04/xmlenc#sha256";
export const canonicalizationAlgorithm =
    "http://www.w3.org/2001/10/xml-exc-c14n#";
export const envelopedSignatureTransform =
    "http://www.w3.org/2000/09/xmldsig#enveloped-signature";

export function createXmlSigner(credential: EauthCredential): SignedXml {
    return new SignedXml({
        canonicalizationAlgorithm,
        getKeyInfoContent: ({ prefix } = {}) => {
            const namespacePrefix = prefix ? `${prefix}:` : "";

            return `<${namespacePrefix}X509Data><${namespacePrefix}X509Certificate>${credential.certificate}</${namespacePrefix}X509Certificate></${namespacePrefix}X509Data>`;
        },
        idAttribute: "ID",
        privateKey: credential.privateKey,
        publicCert: toPemCertificate(credential.certificate),
        signatureAlgorithm,
    });
}
