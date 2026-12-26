/* QR code version 10, correction M (57 x 57, 213 octets au plus) : juste ce qu'il faut pour la clé protégée. */
window.dessinerQR = (() => {
  "use strict";
  const N = 57, BLOCS = [43, 43, 43, 43, 44], EC = 26, DONNEES = 216;
  const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
  let gen = [1];
  for (let i = 0; i < EC; i++) { const g = [...gen, 0]; gen.forEach((c, j) => { g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  function correction(d) {
    const r = [...d, ...Array(EC).fill(0)];
    for (let i = 0; i < d.length; i++) { const c = r[i]; if (c) gen.forEach((g, j) => { r[i + j] ^= mul(g, c); }); }
    return r.slice(d.length);
  }
  function octets(texte) {
    const t = [...new TextEncoder().encode(texte)]; if (t.length > 213) throw new Error("texte trop long pour le QR code");
    const bits = [0, 1, 0, 0]; const pousser = (v, n) => { while (n--) bits.push((v >> n) & 1); };
    pousser(t.length, 16); t.forEach((o) => pousser(o, 8)); pousser(0, 4);
    const d = []; for (let i = 0; i < bits.length; i += 8) d.push(parseInt(bits.slice(i, i + 8).join("").padEnd(8, "0"), 2));
    for (let i = 0; d.length < DONNEES; i++) d.push(i % 2 ? 0x11 : 0xec);
    let p = 0; const b = BLOCS.map((n) => d.slice(p, p += n)), e = b.map(correction), s = [];
    for (let i = 0; i < 44; i++) b.forEach((x) => { if (i < x.length) s.push(x[i]); });
    for (let i = 0; i < EC; i++) e.forEach((x) => s.push(x[i]));
    return s;
  }
  function grille(texte) {
    const m = Array.from({ length: N }, () => Array(N).fill(null)), mettre = (l, c, v) => { if (l >= 0 && c >= 0 && l < N && c < N) m[l][c] = v ? 1 : 0; };
    for (const [l, c] of [[0, 0], [0, N - 7], [N - 7, 0]]) for (let i = -1; i < 8; i++) for (let j = -1; j < 8; j++) {
      const a = Math.max(Math.abs(i - 3), Math.abs(j - 3)); mettre(l + i, c + j, a !== 2 && a < 4);
    }
    for (const l of [6, 28, 50]) for (const c of [6, 28, 50]) if (m[l][c] === null) for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) mettre(l + i, c + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
    for (let i = 8; i < N - 8; i++) { mettre(6, i, i % 2 === 0); mettre(i, 6, i % 2 === 0); }
    const f = 0x5412;   // correction M (00), masque 0 (000)
    for (let i = 0; i < 15; i++) {
      const b = (f >> i) & 1;
      if (i < 6) mettre(i, 8, b); else if (i < 8) mettre(i + 1, 8, b); else mettre(N - 15 + i, 8, b);
      if (i < 8) mettre(8, N - 1 - i, b); else if (i === 8) mettre(8, 7, b); else mettre(8, 14 - i, b);
    }
    mettre(N - 8, 8, 1);
    for (let i = 0; i < 18; i++) { const b = (0x0a4d3 >> i) & 1, a = Math.floor(i / 3), z = N - 11 + i % 3; mettre(a, z, b); mettre(z, a, b); }
    const o = octets(texte); let k = 0, haut = true;
    for (let c = N - 1; c > 0; c -= 2) {
      if (c === 6) c--;
      for (let i = 0; i < N; i++) for (const x of [c, c - 1]) {
        const l = haut ? N - 1 - i : i; if (m[l][x] !== null) continue;
        const b = k < o.length * 8 ? (o[k >> 3] >> (7 - (k & 7))) & 1 : 0; k++; m[l][x] = b ^ ((l + x) % 2 === 0 ? 1 : 0);
      }
      haut = !haut;
    }
    return m;
  }
  return (toile, texte) => {
    const m = grille(texte), P = 8, B = 4; toile.width = toile.height = (N + 2 * B) * P;
    const g = toile.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, toile.width, toile.width); g.fillStyle = "#000";
    m.forEach((r, l) => r.forEach((v, c) => { if (v) g.fillRect((c + B) * P, (l + B) * P, P, P); }));
  };
})();
