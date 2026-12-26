import { createVault, decryptVault, reencryptVault } from "./crypto.js";

const VAULT_KEY = "secureSosVault";
const AUDIT_KEY = "secureSosAudit";
const LOCK_KEY = "secureSosLockout";
const AUTO_LOCK_MS = 120_000;
let envelope = readEnvelope();
let vaultKey = null;
let vaultData = null;
let autoLockTimer;

const $ = id => document.getElementById(id);
function readEnvelope() {
  try { return JSON.parse(localStorage.getItem(VAULT_KEY) || "null"); } catch { return null; }
}
function audit(action, status = "INFO") {
  let logs;
  try { logs = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]"); } catch { logs = []; }
  logs.push({ action, status, timestamp: new Date().toLocaleString() });
  localStorage.setItem(AUDIT_KEY, JSON.stringify(logs.slice(-200)));
  if ($("audit").classList.contains("active")) renderAudit();
}
function setVisible(id, visible) { $(id).classList.toggle("hidden", !visible); }
function showVaultState() {
  envelope = readEnvelope();
  setVisible("setupPanel", !envelope);
  setVisible("unlockPanel", !!envelope && !vaultKey);
  setVisible("vaultPanel", !!vaultKey);
  $("vaultHeading").textContent = envelope ? "Vault" : "Set up your vault";
  if (vaultKey) renderVault();
}
function renderAudit() {
  const root = $("auditList"); root.replaceChildren();
  let logs; try { logs = JSON.parse(localStorage.getItem(AUDIT_KEY) || "[]"); } catch { logs = []; }
  if (!logs.length) { root.textContent = "No local events recorded."; return; }
  for (const log of logs.slice().reverse()) {
    const row = document.createElement("div"); row.className = "list-row";
    const text = document.createElement("span"); text.textContent = `${log.timestamp} · ${log.status} · ${log.action}`;
    row.append(text); root.append(row);
  }
}
function renderVault() {
  const contacts = $("contactList"); contacts.replaceChildren();
  vaultData.contacts.forEach((contact, index) => {
    const row = document.createElement("div"); row.className = "list-row";
    const info = document.createElement("span"); info.textContent = `${contact.name} · ${contact.phone}`;
    const remove = document.createElement("button"); remove.className = "secondary"; remove.textContent = "Remove";
    remove.addEventListener("click", () => { vaultData.contacts.splice(index, 1); saveVault("Emergency contact removed"); });
    row.append(info, remove); contacts.append(row);
  });
  const items = $("itemList"); items.replaceChildren();
  vaultData.items.forEach((item, index) => {
    const row = document.createElement("div"); row.className = "list-row";
    const info = document.createElement("div");
    const label = document.createElement("strong"); label.textContent = item.label;
    const secret = document.createElement("p"); secret.className = "secret"; secret.textContent = item.secret;
    info.append(label, secret);
    const remove = document.createElement("button"); remove.className = "secondary"; remove.textContent = "Remove";
    remove.addEventListener("click", () => { vaultData.items.splice(index, 1); saveVault("Vault item removed"); });
    row.append(info, remove); items.append(row);
  });
  renderSosContacts();
}
function saveVault(action) {
  reencryptVault(vaultKey, vaultData, envelope).then(next => {
    envelope = next; localStorage.setItem(VAULT_KEY, JSON.stringify(envelope)); audit(action, "SUCCESS"); renderVault();
  }).catch(() => { $("backupMessage").textContent = "Could not save encrypted vault data."; });
}
function renderSosContacts(locationUrl) {
  const root = $("sosLinks"); root.replaceChildren();
  if (!vaultKey) return;
  if (!vaultData.contacts.length) { root.textContent = "Add an emergency contact in Vault first."; return; }
  for (const contact of vaultData.contacts) {
    const card = document.createElement("div"); card.className = "contact-card";
    const title = document.createElement("strong"); title.textContent = contact.name;
    card.append(title);
    if (locationUrl) {
      const message = `SOS: I may need help. My current location: ${locationUrl}`;
      const digits = contact.phone.replace(/\D/g, "");
      const wa = document.createElement("a"); wa.href = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`; wa.target = "_blank"; wa.rel = "noopener noreferrer"; wa.textContent = "Open WhatsApp";
      const sms = document.createElement("a"); sms.href = `sms:${encodeURIComponent(contact.phone)}?body=${encodeURIComponent(message)}`; sms.textContent = "Open SMS";
      card.append(document.createTextNode(" · "), wa, document.createTextNode(" · "), sms);
    }
    root.append(card);
  }
}
function getLockout() { try { return JSON.parse(localStorage.getItem(LOCK_KEY) || '{"failures":0,"until":0}'); } catch { return { failures: 0, until: 0 }; } }
function recordFailure() {
  const state = getLockout(); state.failures = Math.min((Number(state.failures) || 0) + 1, 12);
  const seconds = Math.min(5 * 60, 2 ** state.failures);
  state.until = Date.now() + seconds * 1000; localStorage.setItem(LOCK_KEY, JSON.stringify(state)); return seconds;
}
function resetLockout() { localStorage.removeItem(LOCK_KEY); }
function armAutoLock() {
  clearTimeout(autoLockTimer);
  if (vaultKey) autoLockTimer = setTimeout(() => lockVault("Vault locked after two minutes of inactivity."), AUTO_LOCK_MS);
}
function lockVault(message = "Vault locked.") {
  clearTimeout(autoLockTimer); vaultKey = null; vaultData = null;
  $("password").value = ""; $("sosLinks").replaceChildren();
  $("sosStatus").textContent = "Unlock your vault to use encrypted emergency contacts.";
  showVaultState(); audit("Vault locked", "INFO"); $("lockMessage").textContent = message;
}

document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".tab,.panel").forEach(node => node.classList.remove("active"));
  button.classList.add("active"); $(button.dataset.tab).classList.add("active");
  if (button.dataset.tab === "audit") renderAudit();
}));

$("newPassword").addEventListener("input", () => {
  const value = $("newPassword").value;
  let score = 0;
  if (value.length >= 12) score++;
  if (value.length >= 16) score++;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value) || /[^A-Za-z0-9]/.test(value)) score++;
  $("strengthFill").style.width = `${score * 25}%`;
  $("strengthFill").style.background = score < 2 ? "var(--danger)" : score < 4 ? "var(--warn)" : "var(--accent)";
  $("strengthText").textContent = ["Very weak", "Weak", "Fair", "Good", "Strong"][score] + " · Prefer a long, unique passphrase.";
});
$("createVault").addEventListener("click", async () => {
  const password = $("newPassword").value;
  if (password.length < 12) { $("setupMessage").textContent = "Choose at least 12 characters."; return; }
  if (password !== $("confirmPassword").value) { $("setupMessage").textContent = "Passwords do not match."; return; }
  try {
    const created = await createVault(password, { contacts: [], items: [] });
    envelope = created.envelope; vaultKey = created.key; vaultData = created.data;
    localStorage.setItem(VAULT_KEY, JSON.stringify(envelope)); resetLockout(); audit("Encrypted vault created", "SUCCESS");
    $("newPassword").value = ""; $("confirmPassword").value = ""; showVaultState(); armAutoLock();
  } catch { $("setupMessage").textContent = "Vault creation failed. Check browser storage and try again."; }
});
$("unlockVault").addEventListener("click", async () => {
  const state = getLockout();
  if (state.until > Date.now()) { $("lockMessage").textContent = `Please wait ${Math.ceil((state.until - Date.now()) / 1000)} seconds before trying again.`; return; }
  try {
    const opened = await decryptVault(envelope, $("password").value);
    vaultKey = opened.key; vaultData = opened.data; resetLockout(); $("password").value = "";
    audit("Vault unlocked", "SUCCESS"); $("lockMessage").textContent = ""; showVaultState(); armAutoLock();
  } catch {
    const seconds = recordFailure(); audit("Vault unlock failed", "WARNING");
    $("lockMessage").textContent = `Password did not unlock the vault. Try again in ${seconds} seconds.`;
    $("password").value = "";
  }
});
$("lockVault").addEventListener("click", () => lockVault());
$("addContact").addEventListener("click", () => {
  const name = $("contactName").value.trim(), phone = $("contactPhone").value.trim();
  if (!name || phone.replace(/\D/g, "").length < 5) { $("backupMessage").textContent = "Enter a name and a valid phone number."; return; }
  vaultData.contacts.push({ name, phone }); $("contactName").value = ""; $("contactPhone").value = ""; saveVault("Emergency contact saved");
});
$("addItem").addEventListener("click", () => {
  const label = $("itemLabel").value.trim(), secret = $("itemSecret").value;
  if (!label || !secret) { $("backupMessage").textContent = "Enter both a label and secret."; return; }
  vaultData.items.push({ label, secret }); $("itemLabel").value = ""; $("itemSecret").value = ""; saveVault("Vault item saved");
});
$("getLocation").addEventListener("click", () => {
  if (!vaultKey) { $("sosStatus").textContent = "Unlock your vault first."; return; }
  if (!navigator.geolocation) { $("sosStatus").textContent = "This browser does not support location."; return; }
  $("sosStatus").textContent = "Requesting your current location…";
  navigator.geolocation.getCurrentPosition(position => {
    const url = `https://maps.google.com/?q=${position.coords.latitude},${position.coords.longitude}`;
    $("sosStatus").textContent = "Choose a contact and messaging app. Review the message before sending.";
    renderSosContacts(url); audit("SOS location link prepared", "WARNING");
  }, () => { $("sosStatus").textContent = "Location unavailable or permission denied."; audit("SOS location unavailable", "WARNING"); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});
$("exportBackup").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: "application/json" });
  const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = "secure-sos-vault-backup.json"; link.click(); URL.revokeObjectURL(link.href);
  audit("Encrypted vault backup exported", "INFO");
});
$("importBackup").addEventListener("change", async event => {
  const file = event.target.files?.[0]; if (!file) return;
  try {
    const candidate = JSON.parse(await file.text());
    const password = prompt("Enter the password for this backup to verify it before import:");
    if (password === null) return;
    const opened = await decryptVault(candidate, password);
    envelope = candidate; vaultKey = opened.key; vaultData = opened.data;
    localStorage.setItem(VAULT_KEY, JSON.stringify(envelope)); resetLockout(); showVaultState(); armAutoLock();
    $("backupMessage").textContent = "Backup verified and imported."; audit("Encrypted backup imported", "SUCCESS");
  } catch { $("backupMessage").textContent = "Backup was not imported. The file or password is invalid."; }
  finally { event.target.value = ""; }
});
$("calculateThreat").addEventListener("click", () => {
  const signal = Number($("signal").value), duration = Number($("duration").value);
  if (!Number.isFinite(signal) || signal < 0 || signal > 1 || !Number.isFinite(duration) || duration < 0) { $("threatOutput").textContent = "Enter valid demo values."; return; }
  const score = Math.min(100, Math.round(signal * 40 + duration / 300 * 40 + ($("time").value === "night" ? 20 : 0)));
  $("threatOutput").textContent = `Illustrative score: ${score}/100. This number does not measure real-world danger.`;
  audit(`Illustrative threat score calculated: ${score}`, "INFO");
});
$("clearAudit").addEventListener("click", () => { localStorage.removeItem(AUDIT_KEY); renderAudit(); });
for (const eventName of ["pointerdown", "keydown", "touchstart"]) document.addEventListener(eventName, armAutoLock, { passive: true });
window.addEventListener("storage", event => { if (event.key === VAULT_KEY) lockVault("Vault changed in another tab. Unlock again."); });
showVaultState(); renderAudit();
