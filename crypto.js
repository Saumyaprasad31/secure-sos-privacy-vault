const ITERATIONS = 310_000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function toBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function fromBase64(value) {
  if (typeof value !== "string" || value.length > 20_000_000) throw new Error("Invalid backup data.");
  const binary = atob(value);
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}

async function deriveKey(password, salt, iterations = ITERATIONS) {
  if (typeof password !== "string" || password.length === 0) throw new Error("Enter a password.");
  if (!Number.isInteger(iterations) || iterations < ITERATIONS || iterations > 2_000_000) throw new Error("Unsupported key settings.");
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, material,
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

function validateData(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.contacts) || !Array.isArray(data.items)) {
    throw new Error("The decrypted vault has an unsupported format.");
  }
  for (const contact of data.contacts) {
    if (!contact || typeof contact.name !== "string" || typeof contact.phone !== "string") throw new Error("Invalid contact data.");
  }
  for (const item of data.items) {
    if (!item || typeof item.label !== "string" || typeof item.secret !== "string") throw new Error("Invalid item data.");
  }
  return data;
}

export async function createVault(password, data) {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const key = await deriveKey(password, salt);
  const plaintext = encoder.encode(JSON.stringify(validateData(data)));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, plaintext);
  return { envelope: { version: 1, kdf: "PBKDF2-SHA-256", iterations: ITERATIONS, cipher: "AES-256-GCM", salt: toBase64(salt), iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) }, key, data };
}

export async function decryptVault(envelope, password) {
  if (!envelope || envelope.version !== 1 || envelope.kdf !== "PBKDF2-SHA-256" || envelope.cipher !== "AES-256-GCM") throw new Error("Unsupported vault backup.");
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  if (salt.length !== SALT_BYTES || iv.length !== IV_BYTES) throw new Error("Invalid vault parameters.");
  const key = await deriveKey(password, salt, envelope.iterations);
  const plaintext = await crypto.subtle.decrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, fromBase64(envelope.ciphertext));
  const data = validateData(JSON.parse(decoder.decode(plaintext)));
  return { key, data };
}

export async function reencryptVault(key, data, envelope) {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const plaintext = encoder.encode(JSON.stringify(validateData(data)));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, plaintext);
  return { ...envelope, iv: toBase64(iv), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}
