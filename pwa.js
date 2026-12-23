/* PWA: scope-relative URLs allow GitHub project Pages /repository/. */
(() => {
  let prompt;
  const box = document.getElementById('pwaInstall');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); prompt = e; box.hidden = false;
  });
  document.getElementById('installPwa').onclick = async () => {
    if (!prompt) return;
    await prompt.prompt(); await prompt.userChoice; prompt = null; box.hidden = true;
  };
  document.getElementById('dismissPwa').onclick = () => { box.hidden = true; };
  window.addEventListener('appinstalled', () => { box.hidden = true; });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js', {scope:'./'}).catch(e => console.warn('Mode offline belum tersedia', e)));
  }
})();
