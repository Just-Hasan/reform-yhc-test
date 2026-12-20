/**
 * Implementasi Web Push server-side murni Node.js (`node:crypto`):
 * - RFC 8292 (VAPID ES256 JWT)
 * - RFC 8291 + RFC 8188 (enkripsi payload `aes128gcm`)
 *
 * Keunggulan:
 * - Zero dependency eksternal (aman di Node.js / Vercel serverless)
 * - Private VAPID key hanya pernah dibaca di server
 * - Mengembalikan status HTTP agar langganan mati (404/410) bisa dibersihkan otomatis
 */

import crypto from "node:crypto";

export interface LanggananPush {
  id?: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export interface PayloadPushMinimal {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  tag?: string;
  dedupeKey?: string;
  lamaranId?: number;
  requireInteraction?: boolean;
}

export interface HasilKirimPush {
  berhasil: boolean;
  statusCode?: number;
  kedaluwarsa: boolean;
  galat?: string;
}

function keBase64Url(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function dariBase64Url(str: string): Buffer {
  const normal = str.replace(/-/g, "+").replace(/_/g, "/");
  const padding = "=".repeat((4 - (normal.length % 4)) % 4);
  return Buffer.from(normal + padding, "base64");
}

/**
 * Buat header Authorization VAPID (RFC 8292) memakai ES256.
 */
export function buatHeaderVapid(opsi: {
  endpoint: string;
  publicKey: string;
  privateKey: string;
  subject: string;
  ttlDetik?: number;
}): string {
  const url = new URL(opsi.endpoint);
  const pubBytes = dariBase64Url(opsi.publicKey.trim());
  const privBytes = dariBase64Url(opsi.privateKey.trim());

  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("Format VAPID public key tidak valid (harus 65 byte P-256 uncompressed).");
  }
  if (privBytes.length !== 32) {
    throw new Error("Format VAPID private key tidak valid (harus 32 byte P-256).");
  }

  const x = pubBytes.subarray(1, 33);
  const y = pubBytes.subarray(33, 65);

  const keyObject = crypto.createPrivateKey({
    key: {
      kty: "EC",
      crv: "P-256",
      x: keBase64Url(x),
      y: keBase64Url(y),
      d: keBase64Url(privBytes),
    },
    format: "jwk",
  });

  const headerB64 = keBase64Url(
    Buffer.from(JSON.stringify({ typ: "JWT", alg: "ES256" }))
  );
  const exp = Math.floor(Date.now() / 1000) + (opsi.ttlDetik ?? 12 * 3600);
  const payloadB64 = keBase64Url(
    Buffer.from(
      JSON.stringify({
        aud: url.origin,
        exp,
        sub: opsi.subject,
      })
    )
  );

  const signingInput = `${headerB64}.${payloadB64}`;
  const sig = crypto.sign("sha256", Buffer.from(signingInput), {
    key: keyObject,
    dsaEncoding: "ieee-p1363",
  });

  const jwt = `${signingInput}.${keBase64Url(sig)}`;
  return `vapid t=${jwt}, k=${opsi.publicKey.trim()}`;
}

/**
 * Enkripsi payload Web Push sesuai RFC 8291 (`aes128gcm`).
 */
export function enkripsiPayloadWebPush(
  payloadTeks: string,
  keys: { p256dh: string; auth: string }
): Buffer {
  const uaPublic = dariBase64Url(keys.p256dh);
  const authSecret = dariBase64Url(keys.auth);

  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error("Kunci p256dh subscriber tidak valid.");
  }
  if (authSecret.length !== 16) {
    throw new Error("Kunci auth subscriber tidak valid.");
  }

  const ecdh = crypto.createECDH("prime256v1");
  ecdh.generateKeys();
  const localPublic = ecdh.getPublicKey();
  const sharedSecret = ecdh.computeSecret(uaPublic);

  const salt = crypto.randomBytes(16);

  // IKM = HKDF-SHA256(salt=authSecret, ikm=sharedSecret, info="WebPush: info\0" || uaPublic || localPublic, L=32)
  const keyInfo = Buffer.concat([
    Buffer.from("WebPush: info\0", "utf8"),
    uaPublic,
    localPublic,
  ]);
  const ikm = Buffer.from(
    crypto.hkdfSync("sha256", sharedSecret, authSecret, keyInfo, 32)
  );

  // CEK (16 byte) & Nonce (12 byte)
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

  // Plaintext + delimiter 0x02 (akhir record RFC 8188)
  const plaintext = Buffer.concat([
    Buffer.from(payloadTeks, "utf8"),
    Buffer.from([0x02]),
  ]);

  const cipher = crypto.createCipheriv("aes-128-gcm", cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  // Header RFC 8188: salt (16B) || rs (4B BE) || idlen (1B=65) || keyid (65B)
  const rs = Buffer.alloc(4);
  rs.writeUInt32BE(4096, 0);
  const idlen = Buffer.from([localPublic.length]);

  return Buffer.concat([salt, rs, idlen, localPublic, ciphertext, authTag]);
}

/**
 * Kirim satu Web Push terenkripsi ke endpoint push browser.
 */
export async function kirimWebPushSatu(
  langganan: LanggananPush,
  payload: PayloadPushMinimal
): Promise<HasilKirimPush> {
  const publicKey = (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY ?? "").trim();
  const subject =
    (process.env.VAPID_SUBJECT ?? "").trim() || "mailto:admin@reform-yhc.com";

  if (!publicKey || !privateKey) {
    return {
      berhasil: false,
      kedaluwarsa: false,
      galat: "VAPID key belum dikonfigurasi di environment server.",
    };
  }

  try {
    const authHeader = buatHeaderVapid({
      endpoint: langganan.endpoint,
      publicKey,
      privateKey,
      subject,
    });
    const bodyTerenkripsi = enkripsiPayloadWebPush(
      JSON.stringify(payload),
      langganan.keys
    );

    const res = await fetch(langganan.endpoint, {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/octet-stream",
        "Content-Encoding": "aes128gcm",
        TTL: "86400",
        Urgency: "normal",
      },
      body: new Uint8Array(bodyTerenkripsi),
      signal: AbortSignal.timeout(8000),
    });

    if (res.ok) {
      return { berhasil: true, statusCode: res.status, kedaluwarsa: false };
    }

    // HTTP 404 / 410 = langganan push sudah dicabut / tidak valid di push service
    const kedaluwarsa = res.status === 404 || res.status === 410;
    return {
      berhasil: false,
      statusCode: res.status,
      kedaluwarsa,
      galat: `Push service menolak permintaan (HTTP ${res.status}).`,
    };
  } catch (err) {
    return {
      berhasil: false,
      kedaluwarsa: false,
      galat: err instanceof Error ? err.message : "Gagal mengirim Web Push.",
    };
  }
}
