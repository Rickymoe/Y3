// Enkel logg i localStorage. Ingenting sendes fra enheten.
(function (rot) {
  const NOKKEL = 'y3-epley-logg';
  const DOGN = 24 * 60 * 60 * 1000;

  function les() {
    try {
      const d = JSON.parse(localStorage.getItem(NOKKEL));
      if (d && Array.isArray(d.runder)) return { runder: d.runder, borte: d.borte || null };
    } catch (feil) { console.warn('Kunne ikke lese loggen', feil); }
    return { runder: [], borte: null };
  }
  function skriv(d) {
    try { localStorage.setItem(NOKKEL, JSON.stringify(d)); return true; }
    catch (feil) { console.warn('Kunne ikke lagre loggen', feil); return false; }
  }

  const sammeDag = (a, b) => new Date(a).toDateString() === new Date(b).toDateString();

  rot.Logg = {
    les,
    leggTil(ore, naa = Date.now()) {
      const d = les();
      d.runder.push({ t: naa, ore });
      return skriv(d);
    },
    angreSiste() { const d = les(); d.runder.pop(); skriv(d); },
    settBorte(svar, naa = Date.now()) { const d = les(); d.borte = { t: naa, svar }; skriv(d); },
    slett() { try { localStorage.removeItem(NOKKEL); } catch (feil) { console.warn(feil); } },
    iDag(naa = Date.now()) { return les().runder.filter((r) => sammeDag(r.t, naa)); },
    // Tidspunktet da dette øret kan behandles, hvis det andre er behandlet siste døgn.
    sperretTil(ore, naa = Date.now()) {
      const andre = les().runder.filter((r) => r.ore !== ore && naa - r.t < DOGN).map((r) => r.t);
      return andre.length ? Math.max(...andre) + DOGN : 0;
    },
    // Dager siden første runde etter at svimmelheten sist var borte.
    dagerMedPlager(naa = Date.now()) {
      const d = les();
      if (d.borte && d.borte.svar === 'ja' && !d.runder.some((r) => r.t > d.borte.t)) return 0;
      const fra = d.borte && d.borte.svar === 'ja' ? d.borte.t : 0;
      const forste = d.runder.find((r) => r.t > fra);
      return forste ? Math.floor((naa - forste.t) / DOGN) : 0;
    },
  };
})(window);
