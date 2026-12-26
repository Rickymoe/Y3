(function () {
  const $ = (id) => document.getElementById(id);
  const TEKSTTID = 14; // sekunder til å flytte seg når stemme mangler
  const MAKS_PER_GANG = 3;
  const MAKS_PER_DAG = 9;

  const valg = { ore: 'venstre', tid: 60 };
  let steg = [];
  let nr = 0;
  let fase = 'av'; // av, flytt, hold, ferdig
  let pause = false;
  let igjen = 0; // millisekunder
  let snakker = false;
  let sagtTi = false;
  let sistePip = 0; // siste hele sekund det er pipet for i «Starter om N»
  let sist = 0;
  let klokke = 0;
  let sekvens = 0;
  let laas = null;
  let rundeNr = 0;
  let valgFigur, kjorFigur;

  const stor = (s) => s[0].toUpperCase() + s.slice(1);

  // ---------- Oppsett ----------
  function visValg() {
    const alle = Stillinger.forSide(valg.ore);
    document.querySelectorAll('[data-syk]').forEach((e) => { e.textContent = valg.ore; });
    document.querySelectorAll('[data-frisk]').forEach((e) => { e.textContent = Stillinger.motsatt(valg.ore); });
    valgFigur.flytt(alle[0].positur, valg.ore, 700);
    $('start').textContent = `Start med ${valg.ore} øre`;

    $('oversikt').innerHTML = alle.map((s) => `
      <li>
        <svg class="figur" viewBox="-104 -96 208 192" aria-hidden="true">${Figur.tegn(s.positur, valg.ore)}</svg>
        <div><h3><span class="bokstav">${s.id}</span> ${s.tittel}</h3><p>${s.tekst}</p>${s.merknad ? `<p class="merknad">${s.merknad}</p>` : ''}</div>
      </li>`).join('');
    visSperre();
  }

  function visSperre() {
    const til = Logg.sperretTil(valg.ore);
    $('start').disabled = !!til;
    $('sperre').hidden = !til;
    if (til) {
      const nar = new Date(til).toLocaleString('nb-NO', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
      $('sperre').textContent = `Loggen viser at du har gjort øvelsen for ${Stillinger.motsatt(valg.ore)} øre det siste døgnet. Vent til ${nar} før du tar ${valg.ore} øre. Er loggen feil, kan du slette den lenger ned.`;
    }
  }

  function visStemme() {
    $('stemme-status').textContent = Lyd.harStemme
      ? `Norsk stemme er klar: ${Lyd.stemmenavn}.`
      : 'Fant ingen norsk stemme på enheten. Du får pipelyder og tekst: ett pip for A, to for B og videre til seks for F. Tre korte, lyse pip teller ned det siste, og en lang tone betyr at holdetiden starter. Be gjerne noen lese høyt.';
  }

  function visLogg() {
    const iDag = Logg.iDag();
    const d = Logg.les();
    const n = iDag.length;
    $('logg-antall').textContent = n === 0 ? 'Ingen runder i dag.'
      : `${n} ${n === 1 ? 'runde' : 'runder'} i dag, ${[...new Set(iDag.map((r) => r.ore))].join(' og ')} øre.`;
    $('logg-borte').textContent = d.borte
      ? `Svimmelheten: ${d.borte.svar === 'ja' ? 'borte' : 'ikke borte'}, notert ${new Date(d.borte.t).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}.`
      : 'Du har ikke notert om svimmelheten er borte.';
    const rad = [];
    if (n >= MAKS_PER_DAG) rad.push('Du har nådd ni runder i dag, som er det meste 1177 beskriver. Vent til i morgen.');
    if (Logg.dagerMedPlager() >= 7) rad.push('Det er en uke siden du begynte. Er du ikke bedre, bør du kontakte lege.');
    $('logg-rad').textContent = rad.join(' ');
    $('logg-rad').hidden = !rad.length;
    $('slett-logg').hidden = !d.runder.length && !d.borte;
    visSperre();
  }

  // ---------- Våken skjerm ----------
  async function holdVaaken() {
    if (!('wakeLock' in navigator)) { $('laas-status').hidden = false; return; }
    if (laas && !laas.released) return;
    try {
      const ny = await navigator.wakeLock.request('screen');
      if (fase === 'av') { ny.release(); return; }
      laas = ny;
      $('laas-status').hidden = true;
    } catch (feil) { $('laas-status').hidden = false; }
  }
  function slippSkjerm() {
    if (laas) { laas.release().catch(() => {}); laas = null; }
  }

  // ---------- Selve runden ----------
  async function start() {
    if (Logg.sperretTil(valg.ore)) { visSperre(); return; }
    steg = Stillinger.forSide(valg.ore);
    rundeNr += 1;
    kjorFigur.sett(steg[0].positur, valg.ore);
    $('kjoring').hidden = false;
    $('side').inert = true;
    document.body.classList.add('kjorer');
    fase = 'flytt';
    holdVaaken();
    const klar = Lyd.laasOpp();
    clearInterval(klokke);
    sist = Date.now();
    klokke = setInterval(tikk, 200);
    gaaTil(0);
    $('pause').focus();
    await klar;
  }

  function gaaTil(i) {
    nr = i;
    const s = steg[nr];
    fase = 'flytt';
    settPause(false);
    sagtTi = false;
    $('ferdig').hidden = true;
    $('aktiv').hidden = false;
    $('steg-bokstav').textContent = s.id;
    $('steg-tittel').textContent = s.tittel;
    $('steg-tekst').textContent = s.tekst;
    $('steg-merknad').textContent = s.merknad;
    $('forrige').disabled = nr === 0;
    $('neste').textContent = nr === steg.length - 1 ? 'Fullfør' : 'Neste';
    document.querySelectorAll('#framdrift li').forEach((li, k) => {
      li.classList.toggle('gjort', k < nr);
      if (k === nr) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    kjorFigur.flytt(s.positur, valg.ore);
    lesSteg();
    tegnTid();
  }

  // Leser opp stillingen. Nedtellingen venter til teksten er lest og du har fått flytte deg.
  async function lesSteg() {
    const s = steg[nr];
    const min = ++sekvens;
    igjen = (Lyd.harStemme ? s.flytt : TEKSTTID) * 1000;
    sistePip = 0;
    snakker = true;
    Lyd.laasOpp().then(() => { if (min === sekvens) Lyd.pip(nr + 1); });
    await new Promise((r) => setTimeout(r, 400 + (nr + 1) * 280));
    if (min !== sekvens) return;
    const lest = await Lyd.si(`Stilling ${s.id}. ${s.tekst} ${s.merknad}`);
    if (min !== sekvens) return;
    if (!lest) igjen = Math.max(igjen, TEKSTTID * 1000);
    snakker = false;
  }

  function startHold() {
    const s = steg[nr];
    fase = 'hold';
    sagtTi = false;
    igjen = (s.fastTid || valg.tid) * 1000;
    Lyd.startsignal();
    Lyd.si(s.fastTid ? 'Sitt slik et øyeblikk.' : `Hold stillingen i ${valg.tid} sekunder, og til svimmelheten har gitt seg.`);
  }

  function tikk() {
    const naa = Date.now();
    const dt = naa - sist;
    sist = naa;
    if (pause || fase === 'av' || fase === 'ferdig') return;
    if (fase === 'flytt') {
      if (snakker) return;
      igjen -= dt;
      if (igjen <= 0) startHold();
      else pipNed();
    } else {
      igjen -= dt;
      if (!sagtTi && igjen <= 10000 && igjen > 3000 && !steg[nr].fastTid) {
        sagtTi = true;
        Lyd.pip(1, 440);
        Lyd.si('Ti sekunder igjen. Er du fortsatt svimmel, trykk på figuren øverst på skjermen for å få mer tid.');
      }
      if (igjen <= 0) { if (nr === steg.length - 1) fullfor(); else gaaTil(nr + 1); return; }
    }
    tegnTid();
  }

  // Ett kort pip for hvert av de tre siste sekundene før holdetiden.
  function pipNed() {
    const n = Math.ceil(igjen / 1000);
    if (n > 3 || n === sistePip) return;
    sistePip = n;
    Lyd.nedtellingspip();
  }

  // Skjermleseren får beskjed når fasen skifter, ikke hvert sekund.
  function meldFase(del) {
    const s = steg[nr];
    const sek = Math.ceil(igjen / 1000);
    const nokkel = `${rundeNr}-${nr}-${del}-${pause}`;
    if ($('fase-melding').dataset.nokkel === nokkel) return;
    $('fase-melding').dataset.nokkel = nokkel;
    $('fase-melding').textContent = pause ? 'Pause'
      : del === 'lytt' ? `Hør etter. Holdetiden er ${s.fastTid || valg.tid} sekunder.`
        : del === 'starter' ? `Starter om ${sek} sekunder`
          : `Hold i ${sek} sekunder`;
  }

  function tegnTid() {
    const del = fase === 'hold' ? 'hold' : snakker ? 'lytt' : 'starter';
    const s = steg[nr];
    $('tid').textContent = del === 'lytt' ? s.fastTid || valg.tid : Math.max(0, Math.ceil(igjen / 1000));
    $('tid-tekst').textContent = del === 'hold' ? 'Hold til svimmelheten har gitt seg'
      : del === 'lytt' ? 'Hør etter' : 'Starter om';
    $('tid-pause').hidden = !pause;
    $('kjoring').dataset.fase = pause ? 'pause' : fase;
    $('kjoring').dataset.del = del;
    meldFase(del);
    $('mer-tekst').textContent = 'Fortsatt svimmel? Trykk her for 30 sekunder til';
  }

  function merTid() {
    if (fase !== 'hold') return;
    igjen += 30000;
    sagtTi = false;
    Lyd.pip(1, 520);
    Lyd.si('Tretti sekunder til.');
    if (pause) settPause(false);
    tegnTid();
  }

  function settPause(paa) {
    pause = paa;
    $('pause').textContent = pause ? 'Fortsett' : 'Pause';
    if (pause) { sekvens++; Lyd.stopp(); }
  }

  function vekslePause() {
    settPause(!pause);
    if (pause) Lyd.si('Pause.');
    else if (fase === 'flytt' && snakker) lesSteg(); // avbrutt opplesning begynner på nytt
    else Lyd.si('Fortsetter.');
    tegnTid();
  }

  function fullfor() {
    fase = 'ferdig';
    sekvens++;
    settPause(false);
    Lyd.stopp();
    const lagret = Logg.leggTil(valg.ore);
    $('aktiv').hidden = true;
    $('ferdig').hidden = false;
    $('kjoring').dataset.fase = 'ferdig';
    $('ferdig-antall').textContent = lagret
      ? `Runden er lagt i loggen. Du har gjort ${Logg.iDag().length} i dag.` : 'Runden ble ikke lagret, fordi nettleseren ikke tillater lagring.';
    $('angre').hidden = !lagret;
    $('svar').textContent = '';
    const flere = rundeNr < MAKS_PER_GANG && Logg.iDag().length < MAKS_PER_DAG;
    $('ny-runde').hidden = true;
    $('ny-runde').dataset.flere = flere ? 'ja' : 'nei';
    Lyd.pip(3, 740);
    setTimeout(() => {
      if (fase === 'ferdig') Lyd.si('Runden er ferdig. Bli sittende til du er stø, og reis deg langsomt.');
    }, 1100);
    slippSkjerm();
    $('ferdig-tittel').focus();
  }

  function svarBorte(svar) {
    Logg.settBorte(svar);
    const flere = $('ny-runde').dataset.flere === 'ja';
    $('svar').textContent = svar === 'ja'
      ? 'Fint. Da kan du slutte med øvelsen. Du kan likevel være litt ustø en stund.'
      : flere ? 'Du kan ta inntil tre runder per gang. Hvil litt først.'
        : 'Det holder for denne gangen. Prøv igjen senere, høyst tre ganger om dagen.';
    $('ny-runde').hidden = svar === 'ja' || !flere;
  }

  function avslutt() {
    fase = 'av';
    sekvens++;
    clearInterval(klokke);
    Lyd.stopp();
    slippSkjerm();
    $('kjoring').hidden = true;
    $('side').inert = false;
    document.body.classList.remove('kjorer');
    visLogg();
    $('start').focus();
  }

  // ---------- Kobling ----------
  document.addEventListener('DOMContentLoaded', () => {
    valgFigur = new Figur($('valg-figur'));
    kjorFigur = new Figur($('kjor-figur'));
    document.querySelectorAll('input[name="ore"]').forEach((e) => {
      if (e.checked) valg.ore = e.value;
      e.addEventListener('change', () => { valg.ore = e.value; rundeNr = 0; visValg(); });
    });
    document.querySelectorAll('input[name="tid"]').forEach((e) => {
      if (e.checked) valg.tid = Number(e.value);
      e.addEventListener('change', () => { valg.tid = Number(e.value); });
    });
    $('start').addEventListener('click', () => { rundeNr = 0; start(); });
    $('ny-runde').addEventListener('click', start);
    $('pause').addEventListener('click', vekslePause);
    $('forrige').addEventListener('click', () => gaaTil(Math.max(0, nr - 1)));
    $('neste').addEventListener('click', () => (nr === steg.length - 1 ? fullfor() : gaaTil(nr + 1)));
    $('mer').addEventListener('click', merTid);
    document.querySelectorAll('[data-avslutt]').forEach((b) => b.addEventListener('click', avslutt));
    $('svar-ja').addEventListener('click', () => svarBorte('ja'));
    $('svar-nei').addEventListener('click', () => svarBorte('nei'));
    $('angre').addEventListener('click', () => {
      Logg.angreSiste();
      $('angre').hidden = true;
      $('ferdig-antall').textContent = 'Runden er tatt ut av loggen.';
    });
    $('slett-logg').addEventListener('click', () => {
      if (confirm('Vil du slette loggen på denne enheten?')) { Logg.slett(); visLogg(); }
    });
    $('prov-lyd').addEventListener('click', async () => {
      await Lyd.laasOpp();
      Lyd.pip(1);
      setTimeout(() => Lyd.si(`Slik høres stemmen ut. Du har valgt ${valg.ore} øre.`), 500);
    });
    document.addEventListener('stemme-endret', visStemme);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && fase !== 'av' && fase !== 'ferdig') holdVaaken();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && fase !== 'av') avslutt();
    });
    visValg();
    visStemme();
    visLogg();
  });
})();
