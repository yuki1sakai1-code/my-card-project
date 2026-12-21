/* Deck draw probability calculator (hypergeometric). Static, no network. */
(function () {
  function comb(n, k) {
    if (k < 0 || k > n) return 0;
    k = Math.min(k, n - k);
    var r = 1;
    for (var i = 1; i <= k; i++) r = r * (n - k + i) / i;
    return r;
  }
  function hyper(N, K, n, k) { return comb(K, k) * comb(N - K, n - k) / comb(N, n); }
  function pct(x) { return (x * 100).toFixed(1) + '%'; }
  function every(p) {
    if (p <= 1e-7) return 'ほぼ起きない';
    if (p >= 0.9999) return 'ほぼ毎回';
    var v = 1 / p;
    return '約' + (v < 10 ? v.toFixed(1) : Math.round(v)) + '回に1回';
  }
  var $ = function (id) { return document.getElementById(id); };
  var ids = ['r0', 'r1', 'rge1', 'rge2'], clear = ['d0', 'd1', 'd2', 'dg', 'summary'];
  function update() {
    var N = +$('dc-N').value, K = +$('dc-K').value, n = +$('dc-n').value, err = $('dc-err');
    if (!(N > 0 && K >= 0 && n > 0) || K > N || n > N) {
      err.textContent = '対象カードの枚数と見る枚数は、デッキ枚数以下にしてください。';
      ids.forEach(function (i) { $(i).textContent = '-'; });
      clear.forEach(function (i) { $(i).textContent = ''; });
      ['b0', 'b1', 'b2'].forEach(function (i) { $(i).style.width = '0'; });
      return;
    }
    err.textContent = '';
    var p0 = hyper(N, K, n, 0), p1 = hyper(N, K, n, 1), p2 = Math.max(0, 1 - p0 - p1), pg = 1 - p0;
    $('r0').textContent = pct(p0); $('r1').textContent = pct(p1);
    $('rge1').textContent = pct(pg); $('rge2').textContent = pct(p2);
    $('b0').style.width = (p0 * 100) + '%'; $('b1').style.width = (p1 * 100) + '%'; $('b2').style.width = (p2 * 100) + '%';
    $('d0').textContent = every(p0); $('d1').textContent = every(p1); $('d2').textContent = every(p2); $('dg').textContent = every(pg);
    $('summary').innerHTML = 'デッキ<b>' + N + '枚</b>の中に対象カードが<b>' + K + '枚</b>。上から<b>' + n +
      '枚</b>を見ると、対象カードを<b>1枚以上引ける確率は ' + pct(pg) + '</b>。そのうち、ちょうど1枚が ' + pct(p1) + '、ダブるのが ' + pct(p2) + ' です。';
  }
  ['dc-N', 'dc-K', 'dc-n'].forEach(function (id) { $(id).addEventListener('input', update); });
  update();
})();
