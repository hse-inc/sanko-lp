/* 案件の動き（土台の部品＋案件だけの動き）。ページ送りには触らない（swipe.js が担当。AGENTS.md 4）
 * 案件だけの動きは、この下に 2. 3. … と番号を足して書く。土台の部品（1.）は消さない・書き換えない
 */

/* 1. 数字のカウントアップ（土台の部品。v5 11/12。責任者決定「数字は基本カウントアップ」・sp-34。AGENTS.md 2.8）
 *    class="cu" を付けた要素の中の数字を、画面に見えたときに 0 から数え上げ、終わったら元の文字に戻す。
 *    HTML の文字はシートのまま（文言照合に影響しない）。画面から外れたら元の文字に戻し、また見えたら数え直す
 *    数えるもの：整数（「13,000」はカンマを付けたまま数える。「30万円」の 30 も数える）。範囲（13,000円～20,000円）は両端を同時に数える
 *    数えないもの（そのまま残す）：小数（1.5）・0 で始まる数字（05）・全角の数字
 *    style="--cd:1" で始まりを 0.65 秒ずつずらせる
 *    動きを減らす設定（prefers-reduced-motion）では数えない。自動操作のブラウザ（検査の道具。navigator.webdriver）でも数えない
 *    （検査が数えている途中の短い文字で測らないように。検査は最後の文字で測る）
 */
(() => {
  const els = document.querySelectorAll('.cu');
  if (!els.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.webdriver) return;
  const DUR = 1100, START = 300, STEP = 650;
  const NUM = /\d+(?:,\d{3})*(?:\.\d+)?/g;
  const fmt = (src, k) => src.replace(NUM, (m) => {
    if (m.includes('.') || /^0\d/.test(m)) return m;
    const v = Math.round(Number(m.replace(/,/g, '')) * k);
    return m.includes(',') ? v.toLocaleString('en-US') : String(v);
  });
  const texts = (el) => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); const out = [];
    while (w.nextNode()) if (/\d/.test(w.currentNode.data)) out.push({ n: w.currentNode, orig: w.currentNode.data });
    return out;
  };
  const stop = (el) => {
    clearTimeout(el._cuT); cancelAnimationFrame(el._cuR);
    (el._cuN || []).forEach((x) => { x.n.data = x.orig; });
  };
  const run = (el) => {
    stop(el);
    const nodes = el._cuN || (el._cuN = texts(el));
    nodes.forEach((x) => { x.n.data = fmt(x.orig, 0); });
    const delay = START + STEP * (parseFloat(getComputedStyle(el).getPropertyValue('--cd')) || 0);
    el._cuT = setTimeout(() => {
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, Math.max(0, (t - t0) / DUR)), k = 1 - Math.pow(1 - p, 3);
        nodes.forEach((x) => { x.n.data = p < 1 ? fmt(x.orig, k) : x.orig; });
        if (p < 1) el._cuR = requestAnimationFrame(tick);
      };
      el._cuR = requestAnimationFrame(tick);
    }, delay);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    const el = en.target;
    if (en.isIntersecting && !el._cuOn) { el._cuOn = true; run(el); }
    else if (!en.isIntersecting && el._cuOn) { el._cuOn = false; stop(el); }
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
})();

/* 2. オモテ・ウラのカード（p2。シート J4「カード形式で、クリックしたら裏返る」）
 *    押すと裏返る（もう一度で戻る）。ページに入って 1.6 秒後に「ウラ」のカードを1回だけ自動で裏返し、触れることを見せる
 */
(() => {
  const cards = document.querySelectorAll('.flip');
  cards.forEach((c) => c.addEventListener('click', () => {
    const on = c.classList.toggle('is-flip');
    c.setAttribute('aria-pressed', on ? 'true' : 'false');
  }));
  let hintT = null;
  document.addEventListener('pagechange', (e) => {
    clearTimeout(hintT);
    const card = e.detail.page.querySelector('.flip--ura');
    if (!card || navigator.webdriver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    hintT = setTimeout(() => {
      card.classList.add('is-flip');
      hintT = setTimeout(() => card.classList.remove('is-flip'), 1600);
    }, 1600);
  });
})();

/* 3. 写真の拡大（p3。シート J5「写真をクリックしたら、ポップアップが出てくるような感じ」）
 *    写真のカードを押すと、その写真を大きく出す。背景・×・Esc で閉じる
 */
(() => {
  const dlg = document.querySelector('.pop');
  if (!dlg || typeof dlg.showModal !== 'function') return;
  const img = dlg.querySelector('.pop__img');
  document.querySelectorAll('[data-pop]').forEach((b) => b.addEventListener('click', () => {
    img.src = b.dataset.pop;
    dlg.showModal();
  }));
  dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('.pop__x')) dlg.close(); });
})();

/* 4. FV のオモテ ⇄ ウラ（p1。りょうさん 12/2「表と裏が分かりやすいように、画像や背景を切り替える」）
 *    p1 にいる間、4.5 秒ごとに場面ごと切り替える（オモテ＝屋内・白い地／ウラ＝青空のデジタルの地）。画面を押しても切り替わる
 *    検査の道具・動きを減らす設定ではオモテのまま止める
 */
(() => {
  const fv = document.querySelector('.p1 .fv');
  if (!fv) return;
  const still = navigator.webdriver || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let t = null;
  const flip = () => fv.classList.toggle('is-ura');
  const stop = () => { clearInterval(t); t = null; };
  fv.addEventListener('click', () => { flip(); if (t) { stop(); t = setInterval(flip, 4500); } });
  document.addEventListener('pagechange', (e) => {
    stop();
    fv.classList.remove('is-ura');
    if (!still && e.detail.page.id === 'p1') t = setInterval(flip, 4500);
  });
})();
