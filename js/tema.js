const tmColor = () => {
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = document.documentElement.dataset.t === 'light' ? '#ffffff' : '#111a2e';
};
try {
  if (localStorage.getItem('ec_tema') === 'l') document.documentElement.dataset.t = 'light';
} catch (e) {}
tmColor();
window.addEventListener('error', function (e) {
  var d = document.createElement('div');
  d.style.cssText =
    'position:fixed;bottom:0;left:0;right:0;background:#9f1239;color:#fff;padding:10px;font:13px sans-serif;z-index:99';
  d.textContent = 'Error: ' + e.message + ' (línea ' + e.lineno + ')';
  (document.body || document.documentElement).appendChild(d);
});
function tema() {
  const h = document.documentElement,
    l = h.dataset.t !== 'light';
  h.dataset.t = l ? 'light' : '';
  try {
    localStorage.setItem('ec_tema', l ? 'l' : 'd');
  } catch (e) {}
  tmColor();
}
