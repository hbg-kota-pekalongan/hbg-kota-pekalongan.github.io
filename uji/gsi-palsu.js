/* Tiruan https://accounts.google.com/gsi/client untuk uji Playwright (tidak pernah dimuat di situs sungguhan).
   Tombol dari renderButton memanggil callback dengan {credential:'palsu:<email>'}; email dari window.__GSI_EMAIL. */
(function () {
  var cb = null;
  window.google = window.google || {};
  window.google.accounts = {
    id: {
      initialize: function (o) { cb = o && o.callback; },
      renderButton: function (el) {
        el.innerHTML = '';
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'gsi-palsu'; b.textContent = 'Masuk dengan Google (tiruan)';
        b.onclick = function () { if (cb) cb({ credential: 'palsu:' + window.__GSI_EMAIL }); };
        el.appendChild(b);
      },
      prompt: function () {}, cancel: function () {}, disableAutoSelect: function () {}
    }
  };
})();
