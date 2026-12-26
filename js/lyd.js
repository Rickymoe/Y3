// Stemme og lydsignal. Bare stemmer som ligger på enheten brukes, fordi
// nettstemmer sender teksten til leverandøren og slutter å virke uten nett.
(function (rot) {
  let ctx = null;
  let stemme = null;
  let ventNr = 0;
  const synt = window.speechSynthesis;

  function finnStemme() {
    if (!synt) return;
    const norske = synt.getVoices().filter((v) => /^(nb|no|nn)([-_]|$)/i.test(v.lang) && v.localService);
    const rang = (v) => (/^(nb|no)/i.test(v.lang) ? 0 : 1);
    stemme = norske.sort((a, b) => rang(a) - rang(b))[0] || null;
    document.dispatchEvent(new CustomEvent('stemme-endret'));
  }
  if (synt) {
    finnStemme();
    synt.addEventListener?.('voiceschanged', finnStemme);
  }

  function tone(start, frekvens, varighet, form = 'sine') {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = form;
    o.frequency.value = frekvens;
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, start + varighet);
    o.connect(g).connect(ctx.destination);
    o.start(start);
    o.stop(start + varighet + 0.05);
  }

  rot.Lyd = {
    get harStemme() { return !!stemme; },
    get stemmenavn() { return stemme ? stemme.name : ''; },
    // Må kalles fra et trykk, ellers nekter mobilen å spille lyd.
    async laasOpp() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state !== 'running') { try { await ctx.resume(); } catch (feil) { console.warn(feil); } }
    },
    // Nummersignal: ett pip for A, to for B og så videre.
    pip(antall = 1, frekvens = 620) {
      if (!ctx || ctx.state !== 'running') return;
      for (let i = 0; i < antall; i++) tone(ctx.currentTime + 0.05 + i * 0.28, frekvens, 0.18);
    },
    // Nedtelling: ett kort og lyst pip per sekund. Stillingspipene er mørkere, lengre og kommer tett.
    nedtellingspip() { if (ctx && ctx.state === 'running') tone(ctx.currentTime + 0.02, 1400, 0.08, 'triangle'); },
    // Holdetiden er ute: to fallende toner. Påminnelsen er bare den siste.
    tidenUte() { if (ctx && ctx.state === 'running') { tone(ctx.currentTime + 0.02, 784, 0.3); tone(ctx.currentTime + 0.36, 523, 0.6); } },
    paaminnelse() { if (ctx && ctx.state === 'running') tone(ctx.currentTime + 0.02, 523, 0.6); },
    startsignal() { if (ctx && ctx.state === 'running') tone(ctx.currentTime + 0.02, 880, 0.5); },
    // Løses når teksten er lest, eller straks når stemme mangler eller svikter.
    si(tekst) {
      const nr = ++ventNr;
      if (!synt || !stemme) return Promise.resolve(false);
      synt.cancel();
      return new Promise((ferdig) => {
        const y = new SpeechSynthesisUtterance(tekst);
        y.voice = stemme;
        y.lang = stemme.lang;
        y.rate = 0.92;
        let startet = false;
        const slutt = (ok) => { clearTimeout(a); clearTimeout(b); ferdig(ok); };
        const a = setTimeout(() => { if (!startet && nr === ventNr) slutt(false); }, 4000);
        const b = setTimeout(() => slutt(false), 25000);
        y.onstart = () => { startet = true; };
        y.onend = () => slutt(true);
        y.onerror = () => slutt(false);
        rot.Lyd._siste = y; // hindrer at noen nettlesere rydder bort setningen for tidlig
        synt.speak(y);
      });
    },
    stopp() { ventNr++; if (synt) synt.cancel(); },
  };
})(window);
