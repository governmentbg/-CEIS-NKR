import { createSign, generateKeyPairSync, X509Certificate } from "node:crypto";

// The eAuth signature paths can only be exercised against a real X.509
// certificate, and no key material may be committed, so tests mint a throwaway
// self-signed certificate at run time. Node can parse certificates but not
// issue them, hence the minimal DER encoder below.

export type TestCertificate = {
    readonly base64Certificate: string;
    readonly pemCertificate: string;
    readonly privateKeyPem: string;
};

export function createSelfSignedTestCertificate(
    commonName: string,
): TestCertificate {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", {
        modulusLength: 2048,
    });
    const subjectPublicKeyInfo = publicKey.export({
        format: "der",
        type: "spki",
    });
    const name = encodeDistinguishedName(commonName);
    const signatureAlgorithm = encodeSha256WithRsaEncryption();
    const tbsCertificate = encodeSequence(
        Buffer.concat([
            encodeInteger(Buffer.from([0x01])),
            signatureAlgorithm,
            name,
            encodeValidity(),
            name,
            subjectPublicKeyInfo,
        ]),
    );
    const signature = createSign("RSA-SHA256")
        .update(tbsCertificate)
        .sign(privateKey);
    const certificate = encodeSequence(
        Buffer.concat([
            tbsCertificate,
            signatureAlgorithm,
            encodeBitString(signature),
        ]),
    );

    // Parsing proves the encoding is a certificate the runtime accepts before a
    // test blames the SAML code for a malformed fixture.
    const parsedCertificate = new X509Certificate(certificate);

    return {
        base64Certificate: certificate.toString("base64"),
        pemCertificate: parsedCertificate.toString(),
        privateKeyPem: privateKey
            .export({ format: "pem", type: "pkcs8" })
            .toString(),
    };
}

function encodeLength(length: number): Buffer {
    if (length < 0x80) {
        return Buffer.from([length]);
    }

    const lengthBytes: number[] = [];
    let remainingLength = length;

    while (remainingLength > 0) {
        lengthBytes.unshift(remainingLength & 0xff);
        remainingLength >>= 8;
    }

    return Buffer.from([0x80 | lengthBytes.length, ...lengthBytes]);
}

function encodeElement(tag: number, contents: Buffer): Buffer {
    return Buffer.concat([
        Buffer.from([tag]),
        encodeLength(contents.length),
        contents,
    ]);
}

function encodeSequence(contents: Buffer): Buffer {
    return encodeElement(0x30, contents);
}

function encodeSet(contents: Buffer): Buffer {
    return encodeElement(0x31, contents);
}

function encodeInteger(contents: Buffer): Buffer {
    return encodeElement(0x02, contents);
}

function encodeBitString(contents: Buffer): Buffer {
    return encodeElement(0x03, Buffer.concat([Buffer.from([0x00]), contents]));
}

function encodeObjectIdentifier(identifier: string): Buffer {
    const parts = identifier.split(".").map(Number);
    const contents = [parts[0] * 40 + parts[1]];

    for (const part of parts.slice(2)) {
        const encodedPart: number[] = [part & 0x7f];
        let remainingValue = part >> 7;

        while (remainingValue > 0) {
            encodedPart.unshift((remainingValue & 0x7f) | 0x80);
            remainingValue >>= 7;
        }

        contents.push(...encodedPart);
    }

    return encodeElement(0x06, Buffer.from(contents));
}

function encodeUtf8String(value: string): Buffer {
    return encodeElement(0x0c, Buffer.from(value, "utf8"));
}

function encodeUtcTime(value: Date): Buffer {
    const timestamp = `${value
        .toISOString()
        .replace(/[-:T]/g, "")
        .slice(2, 14)}Z`;

    return encodeElement(0x17, Buffer.from(timestamp, "ascii"));
}

function encodeDistinguishedName(commonName: string): Buffer {
    return encodeSequence(
        encodeSet(
            encodeSequence(
                Buffer.concat([
                    encodeObjectIdentifier("2.5.4.3"),
                    encodeUtf8String(commonName),
                ]),
            ),
        ),
    );
}

function encodeValidity(): Buffer {
    const notBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const notAfter = new Date(Date.now() + 24 * 60 * 60 * 1000);

    return encodeSequence(
        Buffer.concat([encodeUtcTime(notBefore), encodeUtcTime(notAfter)]),
    );
}

function encodeSha256WithRsaEncryption(): Buffer {
    return encodeSequence(
        Buffer.concat([
            encodeObjectIdentifier("1.2.840.113549.1.1.11"),
            Buffer.from([0x05, 0x00]),
        ]),
    );
}
