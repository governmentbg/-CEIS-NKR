export async function calculateFileSha256Hash(file: File): Promise<string> {
    const hash = await crypto.subtle.digest(
        "SHA-256",
        await file.arrayBuffer(),
    );

    return btoa(String.fromCodePoint(...new Uint8Array(hash)));
}
