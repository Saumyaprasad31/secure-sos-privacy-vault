# Secure SOS & Privacy Vault

A browser-only demonstration app split into `index.html`, `style.css`, `app.js`, and `crypto.js`. Use a current browser over HTTPS or `localhost`; browser modules and cryptographic APIs may not work when opening the HTML directly as a `file://` URL.

## Run locally

Serve this folder from localhost with any static file server, then open `index.html`. The app makes no network requests for its code and uses the browser's built-in Web Crypto API. SOS links intentionally open external messaging and maps services after you choose an action.

## Design

- First use asks for a password and confirmation. The app displays a basic strength estimate and warns that there is no recovery route.
- A fresh 16-byte random salt and 12-byte random AES-GCM nonce are generated. PBKDF2-HMAC-SHA-256 with 310,000 iterations derives a non-exportable AES-256-GCM key from the password.
- Contacts, labels, and secrets are serialized together and encrypted as one authenticated blob. Each save uses a fresh nonce. AES-GCM authentication detects changes to the ciphertext.
- Wrong passwords fail authentication. Failed unlocks use an increasing local delay, capped at five minutes.
- The app locks after two minutes without pointer, keyboard, or touch activity. Locking drops references to the key and decrypted data; JavaScript cannot guarantee immediate memory erasure.
- Exported JSON backups contain the salt, nonce, KDF settings, and ciphertext, not the password or plaintext. Import verifies decryption before replacing the current browser vault.
- The audit log and failed-attempt delay are stored separately in ordinary local storage. The log is editable and not tamper-proof. The delay can also be bypassed by someone who can edit browser storage.
- The threat score is illustrative arithmetic, not detection or a safety signal.
- SOS gets one current location fix and builds a Google Maps link. The user reviews a prefilled WhatsApp or SMS message and sends it. This page cannot silently send a message or initiate a messaging service's ongoing live-location feature.

## Threat model

### What it helps protect

- Vault contents at rest in this browser profile against someone who can read the stored vault blob but does not know the password, assuming a strong password and a trustworthy browser/device.
- Accidental or unauthorized edits to the encrypted vault blob, because AES-GCM rejects modified ciphertext, nonce, or encrypted payloads.
- Casual shoulder-surfing after the app is locked; the decrypted vault is removed from the visible interface and its in-memory references are dropped.

### What it does not protect against

- Malware, browser extensions, developer tools, compromised operating systems, keyloggers, or someone using the app while it is unlocked.
- Weak or reused passwords, offline guessing against a copied backup, or denial of service through deleting/corrupting browser storage.
- Metadata such as the fact that a vault exists, approximate ciphertext size, and the separate audit log.
- Reliable emergency delivery, cellular connectivity, GPS accuracy, recipient response, or whether WhatsApp/SMS sends the message. The app only prepares links and leaves sending to the user.
- A genuinely live location feed. The map URL is a point-in-time location snapshot.
- Enforced lockout against a person with access to browser storage; client-side state is editable.

## Later ideas

Decoy vaults, duress PINs, and WebAuthn-based unlock are not implemented. A duress feature needs careful design so it does not create false confidence or expose a user to greater risk.
