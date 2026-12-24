// Codes à usage unique TOTP (RFC 6238 : HMAC-SHA1, 6 chiffres, pas de 30 s), calculés dans l'interface avec WebCrypto.
// La clé n'est jamais envoyée ailleurs qu'au coffre. Accepte une clé Base32 (espaces permis) ou une adresse otpauth://.

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// Extrait les paramètres d'une clé ou d'une adresse otpauth://totp/...?secret=…&digits=…&period=…
export function parseTotp(input) {
  let secret = String(input || "").trim(), digits = 6, period = 30;
  if (/^otpauth:\/\//i.test(secret)) {
    try {
      const q = new URL(secret).searchParams;
      secret = q.get("secret") || "";
      digits = [6, 7, 8].includes(Number(q.get("digits"))) ? Number(q.get("digits")) : 6;
      period = Number(q.get("period")) > 0 ? Number(q.get("period")) : 30;
    } catch { return null; }
  }
  secret = secret.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  return secret && [...secret].every((c) => B32.includes(c)) ? { secret, digits, period } : null;
}

function base32Bytes(s) {
  let bits = 0, value = 0;
  const out = [];
  for (const c of s) {
    value = (value << 5) | B32.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

// Renvoie { code, left } : le code actuel et le nombre de secondes avant son changement, ou null si la clé est invalide.
export async function totpNow(input, now = Date.now()) {
  const p = parseTotp(input);
  if (!p) return null;
  const counter = Math.floor(now / 1000 / p.period);
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, counter);
  const key = await crypto.subtle.importKey("raw", base32Bytes(p.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  const code = String(bin % 10 ** p.digits).padStart(p.digits, "0");
  return { code, left: p.period - (Math.floor(now / 1000) % p.period) };
}
