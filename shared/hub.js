/*
  shared/hub.js: ana səhifədə AZ / RU dəyişdiricisi.
  Dil core.js-də saxlanılır (psim.v1.lang), ona görə seçim 1 və 4-cü layihələrdə də qalır.
  core.js yüklənməsə, səhifə azərbaycanca qalır və keçidlər işləyir.
*/
(function () {
  'use strict';

  const i18n = window.PSim && window.PSim.i18n;
  if (!i18n) return;

  const box = document.getElementById('hub-lang');
  const buttons = box.querySelectorAll('button');
  const texts = [...document.querySelectorAll('[data-ru]')].map((node) => ({ node, az: node.textContent, ru: node.dataset.ru }));

  function draw() {
    texts.forEach((t) => { t.node.textContent = t[i18n.lang]; });
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === i18n.lang)));
  }

  buttons.forEach((b) => b.addEventListener('click', () => i18n.set(b.dataset.lang)));
  document.addEventListener('psim:lang', draw);
  /* «Geri» düyməsi səhifəni yaddaşdan qaytara bilər: dil layihədə dəyişibsə, yenidən oxunsun. */
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });

  draw();
  box.hidden = false;
})();
