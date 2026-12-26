// Innhold og geometri for de seks stillingene.
// Alt er skrevet for {syk} og {frisk} side. Speilingen skjer ett sted: her.
//
// Vinkler i grader. «mot» er positiv mot den friske siden og negativ mot den syke.
//   ligg      0 = sitter, 90 = ligger flatt
//   kroppMot  hvor langt kroppen er rullet mot frisk side
//   hodeMot   hodets dreining i forhold til kroppen
//   bak       nakken bakover (+) eller framover (-)
(function (rot) {
  const STILLINGER = [
    {
      id: 'A',
      tittel: 'Sitt med hodet vridd mot {syk}',
      tekst: 'Sitt på senga med beina strakt foran deg. Vri hodet halvveis mot {syk} skulder, omtrent 45 grader.',
      flytt: 6, fastTid: 10,
      positur: { ligg: 0, kroppMot: 0, hodeMot: -45, bak: 0, hofte: 90, kne: 0, ut: 0, hoyde: 13 },
    },
    {
      id: 'B',
      tittel: 'Legg deg bakover',
      tekst: 'Legg deg raskt ned på ryggen, med hodet fortsatt vridd mot {syk}. Puta skal ligge under skuldrene, og hodet skal helle litt bakover.',
      merknad: 'Kommer det ingen svimmelhet her, kan du sette deg opp igjen og avslutte.',
      flytt: 6,
      positur: { ligg: 83, kroppMot: 0, hodeMot: -45, bak: 24, hofte: 0, kne: 0, ut: 0, hoyde: 13 },
    },
    {
      id: 'C',
      tittel: 'Vri hodet mot {frisk}',
      tekst: 'Bli liggende på ryggen. Vri hodet langsomt 90 grader, til det peker halvveis mot {frisk} skulder. Ikke løft hodet.',
      flytt: 6,
      positur: { ligg: 83, kroppMot: 0, hodeMot: 45, bak: 24, hofte: 0, kne: 0, ut: 0, hoyde: 13 },
    },
    {
      id: 'D',
      tittel: 'Rull over på {frisk} side',
      tekst: 'Rull hele kroppen over på {frisk} side. La hodet følge med, til nesen peker skrått ned mot gulvet.',
      flytt: 8,
      positur: { ligg: 88, kroppMot: 90, hodeMot: 45, bak: 0, hofte: 30, kne: 45, ut: -4, hoyde: 15 },
    },
    {
      id: 'E',
      tittel: 'Sett deg opp på {frisk} side',
      tekst: 'Sett deg langsomt opp med beina utenfor sengekanten. Hold hodet vridd mot {frisk}.',
      flytt: 10,
      positur: { ligg: 0, kroppMot: 90, hodeMot: 45, bak: 0, hofte: 90, kne: 90, ut: 32, hoyde: 13 },
    },
    {
      id: 'F',
      tittel: 'Bøy nakken lett fram',
      tekst: 'Bli sittende. Bøy hodet litt ned mot {frisk}.',
      flytt: 4,
      positur: { ligg: 0, kroppMot: 90, hodeMot: 45, bak: -28, hofte: 90, kne: 90, ut: 32, hoyde: 13 },
    },
  ];

  const motsatt = (side) => (side === 'venstre' ? 'høyre' : 'venstre');

  function fyll(tekst, syk) {
    return tekst.replaceAll('{syk}', syk).replaceAll('{frisk}', motsatt(syk));
  }

  // Gir stillingene for ett øre. I resultatet er vinkler positive mot personens høyre.
  function forSide(syk) {
    if (syk !== 'venstre' && syk !== 'høyre') throw new Error('Ukjent side: ' + syk);
    const tegn = syk === 'venstre' ? 1 : -1;
    return STILLINGER.map((s) => ({
      id: s.id,
      tittel: fyll(s.tittel, syk),
      tekst: fyll(s.tekst, syk),
      merknad: s.merknad ? fyll(s.merknad, syk) : '',
      flytt: s.flytt,
      fastTid: s.fastTid || 0,
      positur: {
        ligg: s.positur.ligg,
        kropp: tegn * s.positur.kroppMot,
        hode: tegn * s.positur.hodeMot,
        bak: s.positur.bak,
        hofte: s.positur.hofte,
        kne: s.positur.kne,
        ut: tegn * s.positur.ut,
        hoyde: s.positur.hoyde,
      },
    }));
  }

  rot.Stillinger = { forSide, motsatt };
  if (typeof module !== 'undefined') module.exports = rot.Stillinger;
})(typeof window !== 'undefined' ? window : globalThis);
