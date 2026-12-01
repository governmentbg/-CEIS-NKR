import { beforeAll, describe, expect, it } from "vitest";

import { createXmlSigner } from "../../eauth-xml-signing";
import {
    createSelfSignedTestCertificate,
    type TestCertificate,
} from "../test-certificates";

let credential: TestCertificate;

beforeAll(() => {
    credential = createSelfSignedTestCertificate("xml-signing-test");
});

describe("createXmlSigner", () => {
    describe("success", () => {
        it("embeds the certificate in KeyInfo with the given namespace prefix", () => {
            // Arrange
            const signer = createXmlSigner({
                certificate: credential.base64Certificate,
                privateKey: credential.privateKeyPem,
            });
            const prefix = "ds";

            // Act
            const result = signer.getKeyInfoContent({ prefix });

            // Assert
            expect(result).toBe(
                `<ds:X509Data><ds:X509Certificate>${credential.base64Certificate}</ds:X509Certificate></ds:X509Data>`,
            );
        });

        it("embeds the certificate in KeyInfo without a prefix when none is given", () => {
            // Arrange
            const signer = createXmlSigner({
                certificate: credential.base64Certificate,
                privateKey: credential.privateKeyPem,
            });

            // Act
            const result = signer.getKeyInfoContent({});

            // Assert
            expect(result).toBe(
                `<X509Data><X509Certificate>${credential.base64Certificate}</X509Certificate></X509Data>`,
            );
        });
    });
});
