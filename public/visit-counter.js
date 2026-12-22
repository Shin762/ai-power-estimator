// visit-counter client. Paste inside a <script> tag in the app's index.html
// and set ENDPOINT (the Apps Script web app URL) and APP (one of APPS in Code.gs).
// Sends one small message per page load. Never throws, never blocks the app.
//
// To stop counting your own visits on a browser, open the app once with ?vc=off
// (and ?vc=on to count again).
(function () {
  var ENDPOINT = 'https://script.google.com/macros/s/AKfycbxyBSpLEDHUIESuoAOXaYp3Dd3FizL0Ezs1qWruvJBd5BWl6q3GIavucVR01YaWBmi38g/exec';
  var APP = 'ai-power';
  try {
    // Only the published site counts, never a local dev server.
    if (location.hostname !== 'shin762.github.io') return;

    var q = location.search;
    if (/[?&]vc=off(&|$)/.test(q)) localStorage.setItem('vc-off', '1');
    if (/[?&]vc=on(&|$)/.test(q)) localStorage.removeItem('vc-off');
    if (localStorage.getItem('vc-off')) return;

    // A random id for this browser, so a second visit can be told apart from a new person.
    var vid = localStorage.getItem('vc-id');
    if (!vid || !/^[0-9a-f]{16}$/.test(vid)) {
      var bytes = new Uint8Array(8);
      crypto.getRandomValues(bytes);
      vid = Array.prototype.map.call(bytes, function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
      localStorage.setItem('vc-id', vid);
    }

    // "Returning" means this browser last opened this app on a different day.
    // The key is per app because the apps share one origin.
    var d = new Date();
    var today = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    var last = localStorage.getItem('vc-last-' + APP);
    var ret = !!last && last !== today;
    localStorage.setItem('vc-last-' + APP, today);

    // Where they came from (another site only), without the query string.
    var ref = '';
    if (document.referrer) {
      var r = new URL(document.referrer);
      if (r.host !== location.host) ref = r.origin + r.pathname;
    }

    var body = JSON.stringify({ app: APP, path: location.pathname, ref: ref, vid: vid, ret: ret });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(ENDPOINT, body);
    } else {
      fetch(ENDPOINT, { method: 'POST', body: body, mode: 'no-cors', keepalive: true });
    }
  } catch (e) {
    // Counting must never break the app.
  }
})();
