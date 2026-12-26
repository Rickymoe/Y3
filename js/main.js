document.addEventListener('DOMContentLoaded', async () => {
  await hentDel('partials/header.html', 'site-header');
  await hentDel('partials/footer.html', 'site-footer');
});

async function hentDel(url, id) {
  const mal = document.getElementById(id);
  if (!mal) return;
  try {
    const svar = await fetch(url);
    if (!svar.ok) throw new Error(`${svar.status} ${svar.statusText}`);
    mal.outerHTML = await svar.text();
  } catch (feil) {
    console.error('Kunne ikke laste ' + url, feil);
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    const status = document.getElementById('frakoblet-status');
    try {
      await navigator.serviceWorker.register('sw.js');
      await navigator.serviceWorker.ready;
      if (status) status.textContent = 'Siden er lagret på enheten og virker uten nett.';
    } catch (feil) {
      console.warn('Frakoblet bruk er ikke tilgjengelig', feil);
    }
  });
}
