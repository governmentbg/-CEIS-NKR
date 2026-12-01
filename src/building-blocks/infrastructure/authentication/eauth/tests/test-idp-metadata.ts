import { SignedXml } from "xml-crypto";
import { escapeXml } from "../eauth-xml";
import type { TestCertificate } from "./test-certificates";

export function createTestIdpMetadata({
    certificates,
    idpEntityId = "https://idp.example.test",
    singleSignOnServiceUrl = `${idpEntityId}/SingleSignOnService`,
    validUntil = new Date(Date.now() + 300_000).toISOString(),
    cacheDuration = "PT5M",
    signer,
}: {
    certificates: readonly TestCertificate[];
    idpEntityId?: string;
    singleSignOnServiceUrl?: string;
    validUntil?: string;
    cacheDuration?: string;
    signer?: TestCertificate;
}): string {
    const xml = `<md:EntityDescriptor xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" ID="metadata1" entityID="${escapeXml(idpEntityId)}" validUntil="${escapeXml(validUntil)}" cacheDuration="${escapeXml(cacheDuration)}"><md:IDPSSODescriptor protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">${certificates.map((certificate) => `<md:KeyDescriptor use="signing"><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${certificate.base64Certificate}</ds:X509Certificate></ds:X509Data></ds:KeyInfo></md:KeyDescriptor>`).join("")}<md:SingleSignOnService Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST" Location="${escapeXml(singleSignOnServiceUrl)}"/></md:IDPSSODescriptor></md:EntityDescriptor>`;
    if (!signer) return xml;
    const signature = new SignedXml({
        privateKey: signer.privateKeyPem,
        publicCert: signer.pemCertificate,
        idAttribute: "ID",
        signatureAlgorithm: "http://www.w3.org/2001/04/xmldsig-more#rsa-sha256",
        canonicalizationAlgorithm: "http://www.w3.org/2001/10/xml-exc-c14n#",
    });
    signature.addReference({
        xpath: "/*[local-name()='EntityDescriptor']",
        digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
        transforms: [
            "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
            "http://www.w3.org/2001/10/xml-exc-c14n#",
        ],
    });
    signature.computeSignature(xml, {
        prefix: "ds",
        location: { reference: "/*", action: "prepend" },
    });
    return signature.getSignedXml();
}
