/* Codes 53RG3 — version iPhone du « Generateur de codes 53RG3 ». Mêmes clé, formule et logiciels.
   La clé privée n'est JAMAIS dans ces fichiers : elle est protégée par mot de passe (PBKDF2 + AES-GCM) et reste sur l'appareil. */
(() => {
  "use strict";
  const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const CLE_PUBLIQUE = "RUNTMSAAAAC2O/bIdHKH/BfUbl993GA82egBNhVi8Ak6uIxYm0Ygz22/AkHBz7VvzQUxcph9Jq3hBQ6m0CUph4JJ/53xsd3/";
  const LOGICIELS = [["53RG3 Studio", "53RG3 STUDIO|"], ["53RG3 Création 3D", "53RG3 CREATION 3D|"], ["Studio IA", ""],
    ["DiagPC Vocal", "DIAGPC VOCAL|"], ["DiagPC portable (clé USB)", "DIAGPC PORTABLE|"]];
  const ENTETE = "53RG3-CLE1.", TOURS = 600000, STOCK = "53rg3.codes.cle", JOURNAL = "53rg3.codes.journal", ATTENTE = 5 * 60000;
  const $ = (id) => document.getElementById(id), ALGO = { name: "ECDSA", namedCurve: "P-256" }, SIGNE = { name: "ECDSA", hash: "SHA-256" };
  const deB64 = (t) => Uint8Array.from(atob(t.trim()), (c) => c.charCodeAt(0));
  const enB64 = (o) => btoa(String.fromCharCode(...o));
  const url = (o) => enB64(o).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const grouper = (s, n) => s.match(new RegExp(`.{1,${n}}`, "g")).join("-");
  let cle = null, dernier = null, cacheDepuis = 0, protege = "", flux = null;

  function dire(id, texte, bon) { $(id).textContent = texte; $(id).className = "msg " + (bon ? "ok" : "err"); }
  function base32(octets) {
    let s = "", val = 0, bits = 0;
    for (const o of octets) { val = ((val << 8) | o) & 0xffff; bits += 8; while (bits >= 5) { bits -= 5; s += ALPHABET[(val >> bits) & 31]; } }
    return bits ? s + ALPHABET[(val << (5 - bits)) & 31] : s;
  }

  // ---------- clé
  /** Fichier du PC (base64 d'un bloc Windows « ECS2 » : X, Y, d) -> clé de signature non exportable. */
  async function importerCle(octets) {
    const pub = deB64(CLE_PUBLIQUE);
    if (octets.length !== 104 || String.fromCharCode(...octets.slice(0, 4)) !== "ECS2") throw new Error("ce n'est pas le fichier de ta clé privée");
    if (!octets.slice(8, 72).every((o, i) => o === pub[8 + i])) throw new Error("cette clé n'est pas celle de tes logiciels");
    return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: url(octets.slice(8, 40)), y: url(octets.slice(40, 72)), d: url(octets.slice(72)) }, ALGO, false, ["sign"]);
  }
  async function cleMdp(mdp, sel) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(mdp.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations: TOURS }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function proteger(octets, mdp) {
    const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cleMdp(mdp, sel), octets));
    return ENTETE + enB64(new Uint8Array([...sel, ...iv, ...c]));
  }
  async function ouvrir(texte, mdp) {
    const o = deB64(texte.slice(ENTETE.length)), k = await cleMdp(mdp, o.slice(0, 16));
    let clair;
    try { clair = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: o.slice(16, 28) }, k, o.slice(28))); } catch { throw new Error("mot de passe incorrect"); }
    try { return await importerCle(clair); } finally { clair.fill(0); }
  }
  const protegeValide = (t) => { try { return t.startsWith(ENTETE) && deB64(t.slice(ENTETE.length)).length === 148; } catch { return false; } };

  // ---------- code
  async function creerCode(prefixe, machine) {
    const msg = new TextEncoder().encode(prefixe + machine);
    const sig = new Uint8Array(await crypto.subtle.sign(SIGNE, cle, msg));
    const p = deB64(CLE_PUBLIQUE);   // format brut : 04, X, Y
    const pub = await crypto.subtle.importKey("raw", new Uint8Array([4, ...p.slice(8)]), ALGO, false, ["verify"]);
    if (!await crypto.subtle.verify(SIGNE, pub, sig, msg)) throw new Error("le code ne se vérifie pas");
    return grouper(base32(sig), 5);
  }
  function lireMachine() {
    const brut = $("machine").value.toUpperCase().replace(/[\s\-–—_.]/g, "");
    return { machine: brut, faux: [...new Set([...brut].filter((c) => !ALPHABET.includes(c)))] };
  }

  // ---------- affichage
  function vue() {
    const a = !!localStorage.getItem(STOCK);
    $("vueDepart").hidden = a; $("vueMdp").hidden = !a || !!cle; $("vueCode").hidden = !cle; $("verrouiller").hidden = !cle;
    if (cle) dessinerJournal();
  }
  function fermer() { cle = null; dernier = null; $("mdp").value = ""; $("resultat").hidden = true; $("code").textContent = ""; vue(); }
  const lireJournal = () => { try { return JSON.parse(localStorage.getItem(JOURNAL)) || []; } catch { return []; } };
  function dessinerJournal() {
    const l = lireJournal(); $("journal").replaceChildren(...(l.length ? l.slice().reverse().map((x) => {
      const d = document.createElement("div"), b = document.createElement("b"); d.className = "ligne"; b.textContent = `${x.logiciel}${x.qui ? " — " + x.qui : ""}`;
      d.append(b, `${x.machine} · ${x.date}`); return d; }) : [Object.assign(document.createElement("p"), { textContent: "Aucun code pour l'instant." })]));
    $("exporter").hidden = !l.length;
  }
  function verifierMachine() {
    const { machine, faux } = lireMachine(); let t = "";
    if (faux.length) t = `Caractère impossible : ${faux.join(" ")}. Un code machine n'a jamais de I, O, 0 ni 1.`;
    else if (machine.length > 16) t = `Trop long : ${machine.length} caractères au lieu de 16.`;
    else if (machine.length && machine.length < 16) t = `Encore ${16 - machine.length} caractère${machine.length < 15 ? "s" : ""}.`;
    dire("msgMachine", t || (machine ? "✓ Code machine complet." : ""), !t);
    $("creer").disabled = !!t || !machine; $("resultat").hidden = true; dernier = null;
  }
  async function copier(texte, bouton) {
    const avant = bouton.dataset.t || (bouton.dataset.t = bouton.textContent);
    try { await navigator.clipboard.writeText(texte); bouton.textContent = "Copié ✓"; } catch { bouton.textContent = "Copie refusée"; }
    setTimeout(() => { bouton.textContent = avant; }, 1800);
  }

  LOGICIELS.forEach(([nom], i) => {
    const l = document.createElement("label"), r = Object.assign(document.createElement("input"), { type: "radio", name: "log", value: i, checked: !i });
    l.className = "log"; l.append(r, nom); $("logiciels").append(l);
  });
  $("logiciels").onchange = () => { $("resultat").hidden = true; dernier = null; };
  $("machine").oninput = verifierMachine;
  $("creer").onclick = async () => {
    const [nom, prefixe] = LOGICIELS[+document.querySelector("[name=log]:checked").value], { machine } = lireMachine(), qui = $("pourQui").value.trim();
    if (!cle || machine.length !== 16) return;
    $("creer").disabled = true;
    try {
      const code = await creerCode(prefixe, machine), m = grouper(machine, 4);
      dernier = { nom, code, m };
      const d = new Date(), p = (n) => String(n).padStart(2, "0");
      localStorage.setItem(JOURNAL, JSON.stringify([...lireJournal(), { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`, logiciel: nom, machine: m, qui }]));
      $("titreCode").textContent = `Code pour ${nom}`; $("code").textContent = code; $("resultat").hidden = false; dire("msgCode", ""); dessinerJournal();
      $("resultat").scrollIntoView({ behavior: "smooth", block: "nearest" });
    } catch (e) { dire("msgCode", `Impossible : ${e.message}.`); }
    $("creer").disabled = false;
  };
  $("copier").onclick = () => dernier && copier(dernier.code, $("copier"));
  $("partager").onclick = async () => {
    if (!dernier) return;
    const text = `Code d'activation de ${dernier.nom}\nPour le code machine ${dernier.m} :\n\n${dernier.code}`;
    if (navigator.share) { try { await navigator.share({ text }); } catch { /* annulé */ } } else copier(text, $("partager"));
  };
  $("exporter").onclick = () => copier(lireJournal().map((x) => `${x.date} | ${x.logiciel} | ${x.machine} | ${x.qui || "-"} | iPhone`).join("\n"), $("exporter"));

  function adopter(t) { localStorage.setItem(STOCK, t); arreterScan(); dire("msgImport", ""); dire("msgScan", ""); vue(); if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); }

  // ---------- QR code lu avec l'appareil photo (les images restent sur l'appareil)
  function arreterScan() { if (flux) flux.getTracks().forEach((t) => t.stop()); flux = null; $("video").srcObject = null; $("camera").hidden = true; $("scanner").hidden = false; }
  async function scanner() {
    dire("msgScan", ""); $("scanner").hidden = true;
    let f;
    try { f = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 1280 } } }); }
    catch (e) { arreterScan(); return dire("msgScan", e.name === "NotAllowedError" ? "L'appareil photo est refusé. Touche à nouveau « Scanner » et choisis Autoriser." : "L'appareil photo n'est pas disponible. Utilise plutôt le fichier."); }
    if (document.hidden) { f.getTracks().forEach((t) => t.stop()); return arreterScan(); }
    flux = f; const v = $("video"), toile = document.createElement("canvas"), g = toile.getContext("2d", { willReadFrequently: true });
    $("camera").hidden = false; v.srcObject = f; try { await v.play(); } catch { /* interrompu */ }
    while (flux === f) {
      const c = Math.min(v.videoWidth, v.videoHeight);
      if (c) {   // le carré du milieu, comme à l'écran
        const n = toile.width = toile.height = Math.min(c, 900); g.drawImage(v, (v.videoWidth - c) / 2, (v.videoHeight - c) / 2, c, c, 0, 0, n, n);
        const r = window.jsQR(g.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: "dontInvert" });
        if (r && r.data) { if (protegeValide(r.data)) return adopter(r.data); dire("msgScan", "Ce QR code n'est pas celui de ta clé."); }
      }
      await new Promise((k) => setTimeout(k, 120));
    }
  }
  $("scanner").onclick = scanner; $("arreterScan").onclick = arreterScan;

  $("fichierProtege").onchange = async (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    const t = f.size < 5000 ? (await f.text()).trim() : "";
    if (!protegeValide(t)) return dire("msgImport", t && !t.startsWith(ENTETE) && t.length < 200 ? "Ce fichier n'est pas protégé. Prépare d'abord cle-iphone.txt sur ton PC." : "Ce n'est pas le fichier cle-iphone.txt.");
    adopter(t);
  };
  $("formPrep").onsubmit = async (e) => {
    e.preventDefault(); const f = $("fichierCle").files[0], m = $("mdp1").value;
    if (!f || f.size > 5000) return dire("msgPrep", "Choisis le fichier cle-privee-studio-ia.txt.");
    if (m.length < 12) return dire("msgPrep", "Le mot de passe doit avoir au moins 12 caractères.");
    if (m !== $("mdp2").value) return dire("msgPrep", "Les deux mots de passe sont différents.");
    try {
      let o; try { o = deB64(await f.text()); } catch { throw new Error("ce n'est pas le fichier de ta clé privée"); }
      await importerCle(o); const t = await proteger(o, m); o.fill(0);
      protege = t; window.dessinerQR($("qr"), t); $("formPrep").reset(); $("formPrep").hidden = true; $("blocQR").hidden = false;
      dire("msgPrep", "✓ Ta clé protégée est prête.", true);
    } catch (x) { dire("msgPrep", `Impossible : ${x.message}.`); }
  };
  $("enregistrer").onclick = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([protege], { type: "text/plain" })), download: "cle-iphone.txt" });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); dire("msgPrep", "✓ cle-iphone.txt est dans tes Téléchargements.", true);
  };
  $("masquerQR").onclick = () => { protege = ""; $("qr").width = $("qr").height = 0; $("blocQR").hidden = true; $("formPrep").hidden = false; dire("msgPrep", ""); };
  $("formMdp").onsubmit = async (e) => {
    e.preventDefault(); dire("msgMdp", "Ouverture…", true);
    try { cle = await ouvrir(localStorage.getItem(STOCK), $("mdp").value); $("mdp").value = ""; dire("msgMdp", ""); vue(); } catch (x) { dire("msgMdp", `Impossible : ${x.message}.`); }
  };
  $("oublier").onclick = () => { if (confirm("Retirer la clé de cet appareil ? La clé de ton PC n'est pas touchée. Il faudra réimporter cle-iphone.txt.")) { localStorage.removeItem(STOCK); fermer(); } };
  $("verrouiller").onclick = fermer;
  document.addEventListener("visibilitychange", () => { if (document.hidden) { cacheDepuis = Date.now(); arreterScan(); } else if (cle && Date.now() - cacheDepuis > ATTENTE) fermer(); });

  if (!window.crypto || !crypto.subtle) { document.querySelector("main").append("Cette page doit être ouverte en https."); return; }
  vue();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
})();
