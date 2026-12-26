(function () {
  const $ = (id) => document.getElementById(id);
  const TEKSTTID = 14; // sekunder til å flytte seg når stemme mangler
  const MAKS_PER_GANG = 3;
  const MAKS_PER_DAG = 9;

  const PAAMINNELSE = 30000; // ms mellom påminnelsene i «Interaktivt»
  const SPERRETID = 700; // ms, så et dobbelttrykk ikke hopper over noe
  const PAA_PLASS = 'Trykk når du er på plass';
  const GITT_SEG = 'Trykk når svimmelheten har gitt seg';
  const LAGER = 'y3-epley-valg';
  const PAUSETEKST = 'Bli i stillingen. Har du satt deg opp eller mistet stillingen, start på nytt fra A.';
  // Bare med ?test=1 kan man hoppe mellom stillingene, og da loggføres ingenting.
  const testmodus = new URLSearchParams(location.search).get('test') === '1';
  let pauseFoer = false; // var øvelsen satt på pause da «Start på nytt» ble trykket?
  const valg = { ore: 'venstre', tid: 60, modus: 'interaktivt', skjerm: true };
  let faseStart = 0;
  let knappet = -SPERRETID;
  let henterLaas = false;
  let faseKnapp = 0;
  let steg = [];
  let nr = 0;
  let fase = 'av'; // av, flytt, klar, hold, vent, ferdig. klar og vent finnes bare i «Interaktivt».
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

  const interaktivt = () => valg.modus === 'interaktivt';
  const nyFase = (navn) => { fase = navn; faseStart = performance.now(); };

  function lesValg() {
    try {
      const v = JSON.parse(localStorage.getItem(LAGER)) || {};
      if (v.modus === 'program') valg.modus = v.modus;
      if (v.skjerm === false) valg.skjerm = false;
    } catch (feil) { /* uten lagring brukes standardvalgene */ }
    document.querySelector(`input[name="modus"][value="${valg.modus}"]`).checked = true;
    $('skjerm').checked = valg.skjerm;
  }
  function lagreValg() {
    try { localStorage.setItem(LAGER, JSON.stringify({ modus: valg.modus, skjerm: valg.skjerm })); } catch (feil) { /* se over */ }
  }
  function visModus() {
    $('modus-hjelp').textContent = interaktivt()
      ? 'Du trykker på skjermen når du er på plass, og igjen når svimmelheten har gitt seg.'
      : 'Øvelsen går av seg selv fra stilling til stilling.';
  }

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
    const signaler = interaktivt()
      ? 'En lang tone betyr at holdetiden starter, og to fallende toner at den er ute.'
      : 'Tre korte, lyse pip teller ned det siste, og en lang tone betyr at holdetiden starter.';
    $('stemme-status').textContent = Lyd.harStemme
      ? `Norsk stemme er klar: ${Lyd.stemmenavn}.`
      : `Fant ingen norsk stemme på enheten. Du får pipelyder og tekst: ett pip for A, to for B og videre til seks for F. ${signaler} Be gjerne noen lese høyt.`;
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
  const RAAD = 'Øk skjermtiden i telefonens innstillinger før du starter.';

  // Prøver låsen på startsiden, så et avslag vises før øvelsen begynner.
  async function sjekkSkjerm() {
    const status = $('skjerm-status');
    if (!valg.skjerm) { status.textContent = `Av. Skjermen kan slukke under øvelsen. ${RAAD}`; return; }
    if (!('wakeLock' in navigator)) { status.textContent = `Denne nettleseren kan ikke holde skjermen på. ${RAAD}`; return; }
    if (document.visibilityState !== 'visible') return;
    try {
      const prove = await navigator.wakeLock.request('screen');
      await prove.release();
      if (valg.skjerm) status.textContent = 'Skjermen holdes på mens øvelsen pågår.';
    } catch (feil) {
      if (valg.skjerm) status.textContent = `Telefonen avslo å holde skjermen på, for eksempel på grunn av strømsparing. ${RAAD}`;
    }
  }

  const paagaar = () => fase !== 'av' && fase !== 'ferdig';

  async function holdVaaken() {
    if (!valg.skjerm) { $('laas-status').hidden = true; return; }
    if (!('wakeLock' in navigator)) { $('laas-status').hidden = false; return; }
    if (henterLaas || (laas && !laas.released)) return;
    henterLaas = true;
    try {
      const ny = await navigator.wakeLock.request('screen');
      if (!paagaar()) { ny.release(); return; }
      laas = ny;
      $('laas-status').hidden = true;
      // Systemet kan ta låsen tilbake, for eksempel ved strømsparing.
      ny.addEventListener?.('release', () => {
        if (laas === ny && paagaar() && document.visibilityState === 'visible') $('laas-status').hidden = false;
      });
    } catch (feil) { $('laas-status').hidden = false; } finally { henterLaas = false; }
  }
  function slippSkjerm() {
    const gammel = laas;
    laas = null;
    if (gammel) gammel.release().catch(() => {});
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
    nyFase('flytt');
    $('kjoring').classList.toggle('interaktiv', interaktivt());
    $('mer').disabled = interaktivt();
    if (interaktivt()) $('mer').setAttribute('aria-hidden', 'true'); else $('mer').removeAttribute('aria-hidden');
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
    nyFase('flytt');
    Lyd.stopp();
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
    lukkBekreft();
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
    if (interaktivt()) ventPaaPlass(); else tegnTid();
  }

  function ventPaaPlass() {
    nyFase('klar');
    tegnTid();
    Lyd.si(PAA_PLASS);
  }

  function ventPaaBedring() {
    nyFase('vent');
    igjen = PAAMINNELSE;
    tegnTid();
    Lyd.tidenUte();
    const min = ++sekvens;
    setTimeout(() => { if (min === sekvens && fase === 'vent' && !pause) Lyd.si(GITT_SEG); }, 1100);
  }

  function videre() {
    if (nr === steg.length - 1) fullfor(); else gaaTil(nr + 1);
  }

  function trykk() {
    if (pause || performance.now() - faseStart < SPERRETID) return;
    if (fase === 'klar') startHold();
    else if (fase === 'vent') videre();
  }

  function startHold() {
    const s = steg[nr];
    nyFase('hold');
    sagtTi = false;
    igjen = (s.fastTid || valg.tid) * 1000;
    Lyd.startsignal();
    Lyd.si(s.fastTid ? 'Sitt slik et øyeblikk.' : `Hold stillingen i ${valg.tid} sekunder, og til svimmelheten har gitt seg.`);
    tegnTid();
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
    } else if (fase === 'klar') {
      return;
    } else if (fase === 'vent') {
      igjen -= dt;
      if (igjen <= 0) {
        igjen = PAAMINNELSE;
        Lyd.si(GITT_SEG).then((lest) => { if (!lest && fase === 'vent' && !pause) Lyd.paaminnelse(); });
      }
      return;
    } else {
      igjen -= dt;
      if (!interaktivt() && !sagtTi && igjen <= 10000 && igjen > 3000 && !steg[nr].fastTid) {
        sagtTi = true;
        Lyd.pip(1, 440);
        Lyd.si('Ti sekunder igjen. Er du fortsatt svimmel, trykk på figuren øverst på skjermen for å få mer tid.');
      }
      if (igjen <= 0) {
        // A er bare startstillingen og går videre av seg selv.
        if (interaktivt() && !steg[nr].fastTid) ventPaaBedring(); else videre();
        return;
      }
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
    $('fase-melding').textContent = pause ? 'Pause' // teksten leses opp fra vekslePause
      : del === 'klar' ? '' : del === 'vent' ? 'Tiden er ute.'
      : del === 'lytt' ? `Hør etter. Holdetiden er ${s.fastTid || valg.tid} sekunder.`
        : del === 'starter' ? `Starter om ${sek} sekunder`
          : `Hold i ${sek} sekunder`;
  }

  function tegnTid() {
    const del = fase !== 'flytt' ? fase : snakker ? 'lytt' : 'starter';
    const s = steg[nr];
    const venter = del === 'klar' || del === 'vent';
    const knapp = venter && !pause;
    const hadde = !$('trykk').hidden;
    if (!knapp && document.activeElement === $('trykk')) $('pause').focus({ preventScroll: true });
    $('trykk').textContent = del === 'klar' ? PAA_PLASS : GITT_SEG;
    $('trykk').hidden = !knapp;
    if (knapp && !hadde) $('trykk').focus({ preventScroll: true });
    $('pause').classList.toggle('hoved', !knapp);
    document.querySelector('.kjor-tid').hidden = knapp;
    $('tid').textContent = venter ? '' : del === 'lytt' ? s.fastTid || valg.tid : Math.max(0, Math.ceil(igjen / 1000));
    $('tid-tekst').textContent = venter ? '' : del === 'hold' ? 'Hold til svimmelheten har gitt seg'
      : del === 'lytt' ? 'Hør etter' : 'Starter om';
    $('tid-pause').hidden = !pause;
    $('tid-pause').textContent = pause ? `Pause. ${PAUSETEKST}` : '';
    $('tid-tekst').hidden = pause;
    $('kjoring').dataset.fase = pause ? 'pause' : fase;
    $('kjoring').dataset.del = del;
    meldFase(del);
    $('mer-tekst').textContent = 'Fortsatt svimmel? Trykk her for 30 sekunder til';
  }

  function merTid() {
    if (fase !== 'hold' || interaktivt() || !$('bekreft').hidden) return;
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
    if (pause) Lyd.si(`Pause. ${PAUSETEKST}`);
    else if (fase === 'flytt' && snakker) lesSteg(); // avbrutt opplesning begynner på nytt
    else Lyd.si(fase === 'klar' ? PAA_PLASS : fase === 'vent' ? GITT_SEG : 'Fortsetter.');
    tegnTid();
  }

  // ---------- Start på nytt ----------
  function spoerOmstart() {
    pauseFoer = pause;
    settPause(true);
    tegnTid();
    $('bekreft').hidden = false;
    $('kjoring').classList.add('bekrefter');
    faseKnapp = performance.now();
    $('bekreft-nei').focus();
  }
  function lukkBekreft() {
    $('bekreft').hidden = true;
    $('kjoring').classList.remove('bekrefter');
  }
  function avbrytOmstart() {
    lukkBekreft();
    if (!pauseFoer) vekslePause();
    $('omstart').focus();
  }
  function startPaaNytt() {
    if (performance.now() - faseKnapp < SPERRETID) return;
    gaaTil(0);
    $('pause').focus();
  }

  function fullfor() {
    nyFase('ferdig');
    sekvens++;
    settPause(false);
    Lyd.stopp();
    const lagret = testmodus ? false : Logg.leggTil(valg.ore);
    $('aktiv').hidden = true;
    $('ferdig').hidden = false;
    $('kjoring').dataset.fase = 'ferdig';
    $('ferdig-antall').textContent = lagret
      ? `Runden er lagt i loggen. Du har gjort ${Logg.iDag().length} i dag.` : testmodus ? 'Testmodus. Runden er ikke loggført.' : 'Runden ble ikke lagret, fordi nettleseren ikke tillater lagring.';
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
    if (!testmodus) Logg.settBorte(svar);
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
    lukkBekreft();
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
    lesValg();
    document.querySelectorAll('input[name="modus"]').forEach((e) => {
      e.addEventListener('change', () => { valg.modus = e.value; lagreValg(); visModus(); visStemme(); });
    });
    $('skjerm').addEventListener('change', (e) => { valg.skjerm = e.target.checked; lagreValg(); sjekkSkjerm(); });
    // Et trykk hvor som helst utenom de andre knappene teller.
    $('kjoring').addEventListener('click', (e) => {
      if (interaktivt() && !e.target.closest('button:not(#trykk), a')) trykk();
    });
    // En tast som holdes nede, skal ikke trykke flere ganger.
    $('kjoring').addEventListener('keydown', (e) => {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    });
    // Andre halvdel av et dobbelttrykk skal ikke treffe knappene på ferdigskjermen.
    $('ferdig').addEventListener('click', (e) => {
      if (performance.now() - faseStart < SPERRETID) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    const blaa = (flytt) => {
      if (performance.now() - knappet < SPERRETID) return;
      knappet = performance.now();
      flytt();
    };
    $('start').addEventListener('click', () => { rundeNr = 0; start(); });
    $('ny-runde').addEventListener('click', start);
    $('pause').addEventListener('click', vekslePause);
    $('omstart').addEventListener('click', spoerOmstart);
    $('bekreft-ja').addEventListener('click', startPaaNytt);
    $('bekreft-nei').addEventListener('click', avbrytOmstart);
    $('testrad').hidden = !testmodus;
    $('test-merke').hidden = !testmodus;
    $('forrige').addEventListener('click', () => blaa(() => gaaTil(Math.max(0, nr - 1))));
    $('neste').addEventListener('click', () => blaa(videre));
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
      if (document.visibilityState !== 'visible') return;
      if (paagaar()) holdVaaken(); else if (fase === 'av') sjekkSkjerm();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || fase === 'av') return;
      if ($('bekreft').hidden) avslutt(); else avbrytOmstart();
    });
    visModus();
    sjekkSkjerm();
    visValg();
    visStemme();
    visLogg();
  });
})();
