// Tegner en enkel 3D-dukke på en seng som SVG.
// Koordinater i cm: h = personens høyre ved start, o = opp, f = mot fotenden.
// Kameraet står bak hodeenden, dreid mot den friske siden, og ser skrått ned.
// Da sees både senga og personen skrått forfra, og venstre i bildet er fortsatt personens venstre.
(function (rot) {
  const G = Math.PI / 180;
  const KAMERA = 40 * G;
  const DREINING = 32 * G;
  let dreid = 0; // settes i tegn(), med fortegn etter hvilket øre som er sykt
  const NS = 'http://www.w3.org/2000/svg';

  const pluss = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const gange = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

  // Dreining om loddrett akse, positiv mot høyre.
  function sving([h, o, f], v) {
    const c = Math.cos(v * G), s = Math.sin(v * G);
    return [h * c + f * s, o, f * c - h * s];
  }
  // Tipping bakover: opp går mot hodeenden, fram går mot taket.
  function tipp([h, o, f], v) {
    const c = Math.cos(v * G), s = Math.sin(v * G);
    return [h, o * c + f * s, f * c - o * s];
  }
  function projiser([h0, o, f0]) {
    const c = Math.cos(dreid), s = Math.sin(dreid);
    const h = h0 * c + f0 * s, f = f0 * c - h0 * s;
    return {
      x: h,
      y: -(o * Math.cos(KAMERA) + f * Math.sin(KAMERA)),
      z: f * Math.cos(KAMERA) - o * Math.sin(KAMERA), // større = lenger unna
    };
  }

  // Ledd i rommet for en positur. Skilt ut så geometrien kan testes uten nettleser.
  function skjelett(p) {
    const hofte = [p.ut, p.hoyde, 0];
    const kropp = (v) => tipp(sving(v, p.kropp), p.ligg);
    const punkt = (v) => pluss(hofte, kropp(v));
    const bein = (side) => {
      const lar = [0, -Math.cos(p.hofte * G), Math.sin(p.hofte * G)];
      const leggVinkel = p.hofte - p.kne;
      const legg = [0, -Math.cos(leggVinkel * G), Math.sin(leggVinkel * G)];
      const rotPkt = [side * 9, 0, 0];
      const kne = pluss(rotPkt, gange(lar, 42));
      const ankel = pluss(kne, gange(legg, 40));
      const fot = pluss(ankel, gange([0, legg[2], -legg[1]], 9));
      return { rot: punkt(rotPkt), kne: punkt(kne), ankel: punkt(ankel), fot: punkt(fot) };
    };
    const arm = (side) => ({
      skulder: punkt([side * 19, 45, 0]),
      albue: punkt([side * 25, 22, 3]),
      hand: punkt([side * 12, 8, 15]),
    });
    const nakke = [0, 49, 0];
    // Hodets retninger: først dreining om nakken, så bøy bakover, så kroppen.
    const retning = (v) => kropp(tipp(sving(v, p.hode), p.bak));
    const hode = pluss(punkt(nakke), kropp(tipp([0, 20, 0], p.bak)));
    return {
      hofte, hode, retning,
      nakke: punkt(nakke),
      skuldre: [punkt([-17, 44, 0]), punkt([17, 44, 0])],
      hofter: [punkt([-11, 2, 0]), punkt([11, 2, 0])],
      bein: { v: bein(-1), h: bein(1) },
      arm: { v: arm(-1), h: arm(1) },
      nese: retning([0, 0, 1]),
    };
  }

  const tall = (n) => n.toFixed(1);
  const sti = (pkt, lukk) => 'M' + pkt.map((q) => `${tall(q.x)} ${tall(q.y)}`).join('L') + (lukk ? 'Z' : '');

  function strek(punkter, bredde, klasse) {
    const pr = punkter.map(projiser);
    const z = pr.reduce((s, q) => s + q.z, 0) / pr.length;
    return { z, svg: `<path class="${klasse}" d="${sti(pr)}" stroke-width="${bredde}"/>` };
  }

  function boks(h0, h1, o0, o1, f0, f1, klasse) {
    const P = (h, o, f) => projiser([h, o, f]);
    const topp = [P(h0, o1, f0), P(h1, o1, f0), P(h1, o1, f1), P(h0, o1, f1)];
    const front = [P(h0, o0, f0), P(h1, o0, f0), P(h1, o1, f0), P(h0, o1, f0)];
    const hs = dreid > 0 ? h1 : h0;
    const side = [P(hs, o0, f0), P(hs, o0, f1), P(hs, o1, f1), P(hs, o1, f0)];
    return `<path class="${klasse}-side" d="${sti(side, true)}"/><path class="${klasse}-front" d="${sti(front, true)}"/><path class="${klasse}-topp" d="${sti(topp, true)}"/>`;
  }

  // Et sirkelformet felt på hodet (ansiktet), klippet mot hodets omriss.
  function felt(senter, sk, midt, radius, R, klasse) {
    const [a, b, c] = midt;
    let u = Math.abs(b) < 0.9 ? [c, 0, -a] : [1, 0, 0];
    const lu = Math.hypot(...u); u = gange(u, 1 / lu);
    const w = [b * u[2] - c * u[1], c * u[0] - a * u[2], a * u[1] - b * u[0]];
    const N = 60;
    const rand = [];
    for (let i = 0; i < N; i++) {
      const v = (i / N) * 2 * Math.PI;
      const r = pluss(gange(midt, Math.cos(radius * G)),
        gange(pluss(gange(u, Math.cos(v)), gange(w, Math.sin(v))), Math.sin(radius * G)));
      rand.push(projiser(sk.retning(r)));
    }
    const plasser = (q) => ({ x: senter.x + q.x * R, y: senter.y + q.y * R });
    if (rand.every((q) => q.z <= 0)) return `<path class="${klasse}" d="${sti(rand.map(plasser), true)}"/>`;
    if (rand.every((q) => q.z > 0)) return '';
    // Bare en del av feltet vender mot oss. Ta den synlige randen og lukk den
    // langs hodets omriss, på den siden der feltets midtpunkt ligger.
    const forste = rand.findIndex((q, i) => q.z <= 0 && rand[(i + N - 1) % N].z > 0);
    const synlig = [];
    for (let i = 0; i < N && rand[(forste + i) % N].z <= 0; i++) synlig.push(rand[(forste + i) % N]);
    const vinkel = (q) => Math.atan2(q.y, q.x);
    const hel = 2 * Math.PI, mod = (v) => ((v % hel) + hel) % hel;
    const fra = vinkel(synlig[synlig.length - 1]), til = vinkel(synlig[0]);
    const mot = vinkel(projiser(sk.retning(midt)));
    let bue = mod(til - fra);
    if (mod(mot - fra) > bue) bue -= hel;
    for (let i = 0; i <= 24; i++) {
      const v = fra + (bue * i) / 24;
      synlig.push({ x: Math.cos(v), y: Math.sin(v) });
    }
    return `<path class="${klasse}" d="${sti(synlig.map(plasser), true)}"/>`;
  }

  function hodeSvg(sk, syk) {
    const R = 13.5;
    const s = projiser(sk.hode);
    const del = (v, k) => {
      const q = projiser(sk.retning(v));
      return { x: s.x + q.x * R * k, y: s.y + q.y * R * k, z: q.z };
    };
    const bak = [], foran = [];
    const legg = (q, svg) => (q.z > 0.02 ? bak : foran).push(svg);

    for (const [navn, tegn] of [['venstre', -1], ['høyre', 1]]) {
      const q = del([tegn, -0.08, -0.05], 1.04);
      const erSyk = navn === syk;
      legg(q, `<circle class="${erSyk ? 'ore-syk' : 'ore'}" data-ore="${navn}" cx="${tall(q.x)}" cy="${tall(q.y)}" r="${erSyk ? 4.6 : 3.2}"/>`);
    }
    const nr = del([0, -0.05, 1], 0.86), nt = del([0, -0.16, 1], 1.34);
    legg(nt, `<path class="nese" d="M${tall(nr.x)} ${tall(nr.y)}L${tall(nt.x)} ${tall(nt.y)}"/>`);
    // Pil som viser hvor nesen peker.
    const p0 = del([0, 0, 1], 1.55), p1 = del([0, 0, 1], 2.75);
    const lp = Math.hypot(p1.x - p0.x, p1.y - p0.y) || 1;
    const ex = (p1.x - p0.x) / lp, ey = (p1.y - p0.y) / lp;
    const hake = (k) => `L${tall(p1.x - ex * 5 + k * ey * 4)} ${tall(p1.y - ey * 5 - k * ex * 4)}`;
    const d = `M${tall(p0.x)} ${tall(p0.y)}L${tall(p1.x)} ${tall(p1.y)}${hake(1)}M${tall(p1.x)} ${tall(p1.y)}${hake(-1)}`;
    const pil = `<path class="pil-kant" d="${d}"/><path class="pil" d="${d}"/>`;
    for (const t of [-1, 1]) {
      const q = del([t * 0.36, 0.16, 0.92], 1);
      if (q.z < -0.1) foran.push(`<circle class="oye" cx="${tall(q.x)}" cy="${tall(q.y)}" r="1.4"/>`);
    }
    const m1 = del([-0.2, -0.48, 0.85], 1), m2 = del([0.2, -0.48, 0.85], 1);
    if (m1.z < 0 && m2.z < 0) foran.push(`<path class="munn" d="M${tall(m1.x)} ${tall(m1.y)}L${tall(m2.x)} ${tall(m2.y)}"/>`);
    const l = Math.hypot(0.32, 0.95);
    const ansikt = felt(s, sk, [0, -0.32 / l, 0.95 / l], 66, R, 'hud-felt');
    return {
      z: s.z - 8,
      svg: `<g class="hode">${bak.join('')}<circle class="har" cx="${tall(s.x)}" cy="${tall(s.y)}" r="${R}"/>${ansikt}${foran.join('')}</g>`,
      pil,
    };
  }

  function tegn(p, syk) {
    dreid = syk === 'venstre' ? DREINING : -DREINING;
    const sk = skjelett(p);
    const deler = [];
    for (const k of ['v', 'h']) {
      const b = sk.bein[k], a = sk.arm[k];
      deler.push(strek([b.rot, b.kne], 14, 'bukse'));
      deler.push(strek([b.kne, b.ankel], 11, 'bukse'));
      deler.push(strek([b.ankel, b.fot], 8, 'sokk'));
      deler.push(strek([a.skulder, a.albue], 9, 'genser-arm'));
      deler.push(strek([a.albue, a.hand], 7, 'hud-arm'));
    }
    const t = [sk.skuldre[0], sk.skuldre[1], sk.hofter[1], sk.hofter[0]].map(projiser);
    deler.push({
      z: t.reduce((s, q) => s + q.z, 0) / 4,
      svg: `<path class="kropp" d="${sti(t, true)}"/>`,
    });
    deler.push(strek([sk.skuldre[0], sk.nakke, sk.skuldre[1]], 12, 'genser-arm'));
    deler.push(strek([sk.nakke, sk.hode], 8, 'hud-arm'));
    const hode = hodeSvg(sk, syk);
    deler.push(hode);
    deler.sort((a, b) => b.z - a.z);
    return boks(-52, 52, -34, 0, -84, 100, 'seng')
      + boks(-32, 32, 0, 7, -58, -34, 'pute')
      + deler.map((d) => d.svg).join('') + hode.pil;
  }

  class Figur {
    constructor(svg) {
      this.svg = svg;
      svg.setAttribute('viewBox', '-104 -96 208 192');
      this.lag = document.createElementNS(NS, 'g');
      svg.append(this.lag);
      this.naa = null;
      this.ramme = 0;
    }
    sett(positur, syk) {
      cancelAnimationFrame(this.ramme);
      this.naa = { ...positur };
      this.lag.innerHTML = tegn(this.naa, syk);
    }
    flytt(positur, syk, ms = 1800) {
      const rolig = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!this.naa || rolig) return this.sett(positur, syk);
      cancelAnimationFrame(this.ramme);
      const fra = { ...this.naa };
      const start = performance.now();
      const steg = (t) => {
        const k = Math.max(0, Math.min(1, (t - start) / ms));
        const e = k * k * (3 - 2 * k);
        for (const n in positur) this.naa[n] = fra[n] + (positur[n] - fra[n]) * e;
        this.lag.innerHTML = tegn(this.naa, syk);
        if (k < 1) this.ramme = requestAnimationFrame(steg);
      };
      this.ramme = requestAnimationFrame(steg);
    }
  }

  rot.Figur = Figur;
  rot.Figur.skjelett = skjelett;
  rot.Figur.tegn = tegn;
  if (typeof module !== 'undefined') module.exports = { skjelett, tegn };
})(typeof window !== 'undefined' ? window : globalThis);
