import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { buatHeaderVapid, enkripsiPayloadWebPush } from "./web-push";

function keBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function dariBase64Url(str: string): Buffer {
  const normal = str.replace(/-/g, "+").replace(/_/g, "/");
  const pad = "=".repeat((4 - (normal.length % 4)) % 4);
  return Buffer.from(normal + pad, "base64");
}

describe("Web Push RFC 8291 & RFC 8292", () => {
  it("menghasilkan VAPID ES256 JWT yang terverifikasi oleh public key", () => {
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.generateKeys();
    const pubB64 = keBase64Url(ecdh.getPublicKey());
    const privB64 = keBase64Url(ecdh.getPrivateKey());

    const header = buatHeaderVapid({
      endpoint: "https://fcm.googleapis.com/fcm/send/test-sub-123",
      publicKey: pubB64,
      privateKey: privB64,
      subject: "mailto:admin@reform-yhc.com",
    });

    expect(header.startsWith("vapid t=")).toBe(true);
    const match = header.match(/^vapid t=([^,]+), k=(.+)$/);
    expect(match).not.toBeNull();
    const jwt = match![1];
    const [h, p, s] = jwt.split(".");
    const payload = JSON.parse(dariBase64Url(p).toString("utf8")) as {
      aud: string;
      sub: string;
      exp: number;
    };
    expect(payload.aud).toBe("https://fcm.googleapis.com");
    expect(payload.sub).toBe("mailto:admin@reform-yhc.com");

    const pubBytes = ecdh.getPublicKey();
    const verifyKey = crypto.createPublicKey({
      key: {
        kty: "EC",
        crv: "P-256",
        x: keBase64Url(pubBytes.subarray(1, 33)),
        y: keBase64Url(pubBytes.subarray(33, 65)),
      },
      format: "jwk",
    });

    const valid = crypto.verify(
      "sha256",
      Buffer.from(`${h}.${p}`),
      { key: verifyKey, dsaEncoding: "ieee-p1363" },
      dariBase64Url(s)
    );
    expect(valid).toBe(true);
  });

  it("mengenkripsi payload aes128gcm dan dapat didekripsi kembali oleh subscriber", () => {
    const uaEcdh = crypto.createECDH("prime256v1");
    uaEcdh.generateKeys();
    const uaPub = uaEcdh.getPublicKey();
    const authSecret = crypto.randomBytes(16);

    const pesanAsli = JSON.stringify({
      title: "Lamaran Baru Masuk",
      body: "Ada 1 lamaran baru masuk. Buka Re:Form untuk meninjau.",
      url: "/rekrutmen/pelamar/42",
      lamaranId: 42,
    });

    const encrypted = enkripsiPayloadWebPush(pesanAsli, {
      p256dh: keBase64Url(uaPub),
      auth: keBase64Url(authSecret),
    });

    // Dekripsi ulang sesuai RFC 8291
    const salt = encrypted.subarray(0, 16);
    const idlen = encrypted[20];
    expect(idlen).toBe(65);
    const asPublic = encrypted.subarray(21, 21 + idlen);
    const ciphertextWithTag = encrypted.subarray(21 + idlen);
    const ciphertext = ciphertextWithTag.subarray(0, ciphertextWithTag.length - 16);
    const authTag = ciphertextWithTag.subarray(ciphertextWithTag.length - 16);

    const sharedSecret = uaEcdh.computeSecret(asPublic);
    const keyInfo = Buffer.concat([
      Buffer.from("WebPush: info\0", "utf8"),
      uaPub,
      asPublic,
    ]);
    const ikm = Buffer.from(
      crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32)
    );
    const cek = Buffer.from(
      crypto.hkdfSync(
        "sha256",
        ikm,
        salt,
        Buffer.from("Content-Encoding: aes128gcm\0", "utf8"),
        16
      )
    );
    const nonce = Buffer.from(
      crypto.hkdfSync(
        "sha256",
        ikm,
        salt,
        Buffer.from("Content-Encoding: nonce\0", "utf8"),
        12
      )
    );

    const decipher = crypto.createDecipheriv("aes-128-gcm", cek, nonce);
    decipher.setAuthTag(authTag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    // Delimiter 0x02 di byte terakhir
    expect(decrypted[decrypted.length - 1]).toBe(0x02);
    const teksHasil = decrypted.subarray(0, decrypted.length - 1).toString("utf8");
    expect(teksHasil).toBe(pesanAsli);
  });
});
