// Small, dependency-free chart helpers for the Backtest ledger.
(() => {
const $ = id => document.getElementById(id);
const SC = ['var(--s1)', 'var(--s2)', 'var(--s3)'];
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function fmt(v, u = '%', d = 1, signed = true) {
  if (v == null || isNaN(v)) return '–';
  const s = v < 0 ? '−' : (signed && v > 0 ? '+' : '');
  const a = Math.abs(v).toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
  if (u === '$') return s + '$' + a;
  if (u === '' ) return s + a;
  return s + a + (u === 'bp' || u === 'R' ? ' ' + u : u);
}

function nice(lo, hi, n = 5) {
  if (lo === hi) { hi = lo + 1; }
  const span = hi - lo, raw = span / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => span / s <= n) || 10 * mag;
  const a = Math.floor(lo / step) * step, b = Math.ceil(hi / step) * step, t = [];
  for (let x = a; x <= b + step / 1e6; x += step) t.push(+x.toFixed(10));
  return {lo: a, hi: b, t, step};
}

function legend(names, colors) {
  return `<div class="legend">${names.map((n, i) => `<span><i style="background:${colors[i]}"></i>${esc(n)}</span>`).join('')}</div>`;
}

// Horizontal bars. rows: [label, value | [values], tooltip?]; '-' as a row adds a divider.
function hbar(id, o) {
  const el = $(id); if (!el) return;
  const u = o.unit ?? '%', d = o.dec ?? 1, ser = o.series, k = ser ? ser.length : 1;
  const rows = o.rows;
  const vals = rows.filter(r => r !== '-').flatMap(r => [].concat(r[1])).filter(v => v != null);
  const N = nice(Math.min(0, o.min ?? Math.min(...vals)), Math.max(0, o.max ?? Math.max(...vals)), o.ticks || 5);
  const P = v => (v - N.lo) / (N.hi - N.lo) * 100, z = P(0);
  const grid = N.t.map(t => `<b class="g" style="left:${P(t)}%"></b>`).join('');
  const col = (v, i) => ser ? SC[i] : (o.color || (v < 0 ? 'var(--neg)' : v > 0 ? 'var(--pos)' : 'var(--mut)'));
  let h = ser ? legend(ser, SC) : '';
  h += '<div class="hb">';
  for (const r of rows) {
    if (r === '-') { h += '<div class="sep"></div>'; continue; }
    const vs = [].concat(r[1]);
    const tt = esc(r[2] || (r[0] + ': ' + vs.map((v, i) => (ser ? ser[i] + ' ' : '') + fmt(v, u, d, o.signed !== false)).join(' · ')));
    h += `<div class="row" data-tt="${tt}"><div class="l">${esc(r[0])}</div><div class="t" style="min-height:${vs.length * 15 + 14}px">${grid}<b class="z" style="left:${z}%"></b><div class="bars">`;
    vs.forEach((v, i) => {
      if (v == null) { h += '<div class="b"></div>'; return; }
      const a = Math.min(P(v), z), w = Math.max(Math.abs(P(v) - z), .6);
      h += `<div class="b"><i class="${v < 0 ? 'n' : ''}" style="left:${a}%;width:${w}%;background:${r[3] || col(v, i)}"></i></div>`;
    });
    h += `</div></div><div class="v">${vs.map(v => `<span>${fmt(v, u, d, o.signed !== false)}</span>`).join('')}</div></div>`;
  }
  h += `<div class="ax">${N.t.map(t => `<span style="left:${P(t)}%">${fmt(t, u, N.step < 1 ? (N.step < .1 ? 2 : 1) : 0, false)}</span>`).join('')}</div></div>`;
  el.innerHTML = h;
}

// Vertical columns (e.g. by year). rows: [label, value, tooltip?]
function vbar(id, o) {
  const el = $(id); if (!el) return;
  const u = o.unit ?? '%', d = o.dec ?? 1, vals = o.rows.map(r => r[1]);
  const lo = Math.min(0, ...vals), hi = Math.max(0, ...vals), pad = (hi - lo) * .14 || 1;
  const L = lo < 0 ? lo - pad : 0, H = hi + pad, P = v => (H - v) / (H - L) * 100, z = P(0);
  el.innerHTML = `<div class="vb">${o.rows.map(([l, v, t]) => {
    const top = Math.min(P(v), z), ht = Math.max(Math.abs(P(v) - z), .4);
    const c = o.color || (v < 0 ? 'var(--neg)' : 'var(--pos)');
    const lab = v < 0 ? `top:calc(${top + ht}% + 4px)` : `top:calc(${top}% - 20px)`;
    return `<div class="c" data-tt="${esc(t || l + ': ' + fmt(v, u, d))}"><div class="pl"><b class="zl" style="top:${z}%"></b><i class="${v < 0 ? 'n' : ''}" style="top:${top}%;height:${ht}%;background:${c}"></i><em style="${lab}">${fmt(v, u, d)}</em></div><div class="x">${esc(l)}</div></div>`;
  }).join('')}</div>`;
}

// Scatter. pts: {l, x, y, lab:true to print label, c:color, r}
function scatter(id, o) {
  const el = $(id); if (!el) return;
  const draw = () => {
    const W = el.clientWidth || 600, H = o.h || 340, m = {l: 54, r: 16, t: 14, b: 44};
    const xs = o.pts.map(p => p.x), ys = o.pts.map(p => p.y);
    const X = nice(Math.min(o.xmin ?? Infinity, ...xs), Math.max(o.xmax ?? -Infinity, ...xs), W < 500 ? 4 : 6);
    const Y = nice(Math.min(o.ymin ?? Infinity, ...ys), Math.max(o.ymax ?? -Infinity, ...ys), 5);
    const x = v => m.l + (v - X.lo) / (X.hi - X.lo) * (W - m.l - m.r), y = v => m.t + (Y.hi - v) / (Y.hi - Y.lo) * (H - m.t - m.b);
    let s = '';
    Y.t.forEach(t => s += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--rule)" ${t === 0 ? 'stroke-width="1.5" stroke="var(--mut)"' : ''}/><text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end" font-size="12" fill="var(--mut)">${fmt(t, o.yu ?? '%', Y.step < 1 ? 1 : 0, false)}</text>`);
    X.t.forEach(t => s += `<line y1="${m.t}" y2="${H - m.b}" x1="${x(t)}" x2="${x(t)}" stroke="var(--rule)" ${t === 0 ? 'stroke-width="1.5" stroke="var(--mut)"' : ''}/><text x="${x(t)}" y="${H - m.b + 18}" text-anchor="middle" font-size="12" fill="var(--mut)">${fmt(t, o.xu ?? '%', X.step < 1 ? 1 : 0, false)}</text>`);
    s += `<text x="${(m.l + W - m.r) / 2}" y="${H - 6}" text-anchor="middle" font-size="13" fill="var(--mut)">${esc(o.xl)}</text>`;
    s += `<text transform="translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle" font-size="13" fill="var(--mut)">${esc(o.yl)}</text>`;
    if (o.line) s += `<line x1="${x(o.line[0][0])}" y1="${y(o.line[0][1])}" x2="${x(o.line[1][0])}" y2="${y(o.line[1][1])}" stroke="var(--mut)" stroke-dasharray="5 4"/>`;
    o.pts.forEach(p => {
      const cx = x(p.x), cy = y(p.y), c = p.c || 'var(--s1)';
      const t = esc(p.t || `${p.l}: ${o.yn || 'y'} ${fmt(p.y, o.yu ?? '%', o.yd ?? 1)}, ${o.xn || 'x'} ${fmt(p.x, o.xu ?? '%', o.xd ?? 1)}`);
      s += `<g data-tt="${t}"><circle cx="${cx}" cy="${cy}" r="14" fill="transparent"/><circle cx="${cx}" cy="${cy}" r="${p.r || 6}" fill="${c}" stroke="var(--panel)" stroke-width="2"/></g>`;
      if (p.lab) { const right = cx < W * .62; s += `<text x="${cx + (right ? 10 : -10)}" y="${cy + (p.dy || 4)}" text-anchor="${right ? 'start' : 'end'}" font-size="13" fill="var(--ink)" font-weight="600" pointer-events="none">${esc(p.l)}</text>`; }
    });
    el.innerHTML = `<svg class="svgc" viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.aria || o.yl + ' against ' + o.xl)}">${s}</svg>`;
  };
  draw(); new ResizeObserver(() => draw()).observe(el);
}

// Table inside a <details>, for every chart.
function table(id, head, rows, numFrom = 1) {
  const el = $(id); if (!el) return;
  el.innerHTML = `<details class="tbl"><summary>Show the numbers</summary><div class="scroll"><table class="stack"><thead><tr>${head.map((h, i) => `<th${i >= numFrom ? ' class="n"' : ''}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td data-l="${esc(head[i])}"${i >= numFrom ? ' class="n"' : ''}>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}

// Tooltip
const tt = document.createElement('div'); tt.className = 'tt'; document.body.append(tt);
let cur = null;
document.addEventListener('pointermove', e => {
  const t = e.target.closest && e.target.closest('[data-tt]');
  if (!t) { tt.classList.remove('on'); cur = null; return; }
  if (t !== cur) { tt.textContent = t.getAttribute('data-tt'); cur = t; }
  tt.classList.add('on');
  const r = tt.getBoundingClientRect(), x = Math.min(e.clientX + 14, innerWidth - r.width - 8), y = e.clientY - r.height - 12;
  tt.style.left = x + 'px'; tt.style.top = (y < 8 ? e.clientY + 18 : y) + 'px';
});
document.addEventListener('pointerleave', () => tt.classList.remove('on'));

// Theme toggle
const root = document.documentElement, btn = document.querySelector('.theme');
const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
const label = () => { if (btn) { btn.textContent = isDark() ? '☀' : '☾'; btn.setAttribute('aria-label', isDark() ? 'Switch to light theme' : 'Switch to dark theme'); } };
try { const s = localStorage.getItem('ledger-theme'); if (s) root.dataset.theme = s; } catch (e) {}
label();
btn && btn.addEventListener('click', () => { root.dataset.theme = isDark() ? 'light' : 'dark'; try { localStorage.setItem('ledger-theme', root.dataset.theme); } catch (e) {} label(); });

const curLink=document.querySelector('.links [aria-current]');if(curLink){const ln=curLink.parentElement;ln.scrollLeft=curLink.offsetLeft-ln.clientWidth/2+curLink.clientWidth/2;}
window.L = {nice,hbar, vbar, scatter, table, fmt, legend, $};
})();
