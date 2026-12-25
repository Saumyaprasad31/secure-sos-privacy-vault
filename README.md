# Secure SOS & Privacy Vault

A personal-safety and privacy web app built as an academic project by
[Saumya Prasad](https://github.com/Saumyaprasad31), third-year B.Tech CSE
(Cybersecurity) student at Manipal University Jaipur.

## Features

- **SOS Alert** — one-tap emergency button that obtains live geolocation
  and generates a Google Maps link with the current coordinates.
- **Privacy Vault** — PIN-protected vault for storing sensitive items,
  encrypted with AES (CryptoJS) and persisted in browser localStorage.
  Includes failed-attempt tracking and temporary lockout after 5 wrong PINs.
- **Threat Score** — weighted risk scoring (emotion confidence 40%,
  duration 40%, time of day 20%) that recommends triggering SOS above a
  high-risk threshold.
- **Security Audit** — audit log of security events (unlock attempts,
  SOS triggers, vault changes) and SHA-256 integrity verification of
  stored vault data to detect tampering.

## Tech Stack

- HTML, CSS, vanilla JavaScript (single file)
- [CryptoJS](https://github.com/brix/crypto-js) — AES encryption, SHA-256 hashing
- Browser Geolocation API
- localStorage for persistence

## Run Locally

Open `index.html` in any modern browser. No build step or server required.
Allow location access for the SOS feature.

## Roadmap

- [ ] Password-derived encryption key (PBKDF2 + AES-GCM via Web Crypto API),
      replacing the current hardcoded key/PIN
- [ ] Authenticated encryption for built-in tamper detection
- [ ] Auto-lock with key wipe on inactivity
- [ ] SOS delivery to saved emergency contacts (WhatsApp/SMS share links)
- [ ] Split into separate HTML/CSS/JS modules with a documented threat model

## Note

This is a learning project. The current version demonstrates security
concepts (encryption, hashing, lockout, audit logging) but is not yet
suitable for storing real secrets — see the roadmap above.
