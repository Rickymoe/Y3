# Y3 helseformidling

Ren HTML, CSS og JavaScript uten byggesteg. Alle filer ligger lokalt.

    python3 -m http.server 8033     # åpne http://localhost:8033
    node --test tests/*.test.js     # speiling og geometri

- `js/stillinger.js` har tekst og vinkler, skrevet for syk og frisk side. All speiling skjer der.
- «Interaktivt» venter på trykk (`klar` og `vent` i `js/epley.js`), «Ferdig program» går av seg selv. Valgene lagres i `y3-epley-valg`.
- Under øvelsen kan man ikke hoppe mellom stillingene. `?test=1` viser Forrige og Neste og loggfører ingenting.
- `sw.js` lagrer filene for bruk uten nett. Legg nye filer i `FILER` og øk `VERSJON` ved endringer.
- Når innholdet kontrolleres mot kildene, må datoen under «Kilder» på siden oppdateres.
- Service worker og Wake Lock krever `localhost` eller https.
