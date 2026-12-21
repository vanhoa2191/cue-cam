/* The screen for cutting a take and for captions. CueStudioUI.init(hooks) then open(take, 'trim' | 'caps').
   hooks: toast(msg), words(take) -> [{t,end}], addTake(record) -> Promise, patch(id, fields), saveFile(blob, name), onNew(record) */
(() => {
  'use strict';
  const S = window.CueStudio;
  let H = null, el = null, st = null;
  const q = s => el.querySelector(s);
  const clock = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');
  const CSS = `
#studio{position:fixed;inset:0;z-index:65;background:var(--ink,#0d0f12);display:none;flex-direction:column;color:var(--text,#eee)}
#studio.on{display:flex}
#studio .stop{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:10px 14px;border-bottom:1px solid var(--line,#262a31)}
#studio .stop b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#studio .stage{position:relative;background:#000;height:40vh;flex:none}
#studio .stage video,#studio .stage canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
#studio .stage canvas{pointer-events:none}
#studio .sbody{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:12px}
#studio .sbody>*{flex-shrink:0}
#studio .sfoot{display:flex;gap:8px;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--line,#262a31)}
#studio .sfoot .btn{flex:1;justify-content:center;padding:12px 8px}
#studio label.sr{display:grid;gap:4px;font-size:13px}
#studio .srow2{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:13px}
#studio select{background:var(--panel,#15181d);border:1px solid var(--line,#262a31);border-radius:8px;padding:6px 8px;max-width:100%}
#studio .cue{border:1px solid var(--line,#262a31);border-radius:10px;padding:8px;display:grid;gap:6px}
#studio .cue.now{border-color:var(--cue,#ffb547)}
#studio .cue textarea{background:transparent;border:0;resize:none;width:100%;font:inherit;font-size:15px}
#studio .hint{margin:0}`;

  function build() {
    const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
    el = document.createElement('div'); el.id = 'studio'; el.setAttribute('role', 'dialog');
    el.innerHTML = `<div class="stop"><b></b><button class="btn small" data-a="close" type="button">Đóng</button></div>
      <div class="stage"><video playsinline controls preload="auto"></video><canvas></canvas></div>
      <div class="sbody"></div><div class="sfoot"></div>`;
    document.body.appendChild(el);
    q('[data-a=close]').onclick = close;
  }
  function init(hooks) { H = hooks; }
  function close() {
    if (st && st.busy) { H.toast('Đang xử lý video, bạn chờ một chút nhé.'); return false; }
    if (!st) return true;
    cancelAnimationFrame(st.raf); const v = q('video'); v.pause(); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(st.url);
    st = null; el.classList.remove('on'); return true;
  }
  async function open(take, mode) {
    if (!el) build();
    if (!window.VideoEncoder) { H.toast('Máy này chưa chỉnh được video trong app. Bạn cập nhật Chrome rồi thử lại nhé.'); return; }
    if (st && !close()) return;
    st = { take, mode, url: URL.createObjectURL(take.blob), dur: take.dur, sp: null, cues: [], style: localStorage.getItem('cuecam.capStyle') || 'box', raf: 0 };
    const mine = st;
    el.classList.add('on');
    q('.stop b').textContent = (mode === 'trim' ? '✂ Cắt · ' : '💬 Phụ đề · ') + take.name;
    q('.sbody').innerHTML = '<p class="hint">Đang nghe lại video…</p>'; q('.sfoot').innerHTML = '';
    const c = q('canvas'); c.getContext('2d').clearRect(0, 0, c.width, c.height);
    const v = q('video'); v.src = st.url;
    v.onloadedmetadata = () => { if (isFinite(v.duration) && mine === st) st.dur = v.duration; };
    try { mine.sp = await S.analyze(take.blob); } catch (e) { mine.sp = { segs: [], syllables: 0, duration: take.dur }; }
    if (mine !== st) return;
    st.dur = mine.sp.duration || st.dur;
    mode === 'trim' ? trimView() : capsView();
  }

  /* ---------- cut ---------- */
  function trimView() {
    const sp = st.sp, v = q('video');
    st.a = sp.segs.length ? Math.max(0, sp.segs[0][0] - 0.3) : 0;
    st.b = sp.segs.length ? Math.min(st.dur, sp.segs[sp.segs.length - 1][1] + 0.4) : st.dur;
    q('.sbody').innerHTML = `<p class="hint">${sp.segs.length ? 'Đã đánh dấu sẵn đoạn có tiếng nói. Bạn kéo lại nếu muốn.' : 'Không nghe thấy tiếng, bạn tự kéo chọn đoạn muốn giữ.'}</p>
      <label class="sr"><span>Bắt đầu <b data-o="a"></b></span><input type="range" data-r="a" min="0" step="0.1"></label>
      <label class="sr"><span>Kết thúc <b data-o="b"></b></span><input type="range" data-r="b" min="0" step="0.1"></label>
      <div class="srow2"><button class="btn small" data-a="try" type="button">▶ Xem đoạn đã chọn</button><span data-o="len"></span></div>`;
    q('.sfoot').innerHTML = '<button class="btn primary" data-a="go" type="button">✂ Lưu bản đã cắt</button>';
    const show = () => {
      ['a', 'b'].forEach(k => { const r = q(`[data-r=${k}]`); r.max = st.dur; r.value = st[k]; q(`[data-o=${k}]`).textContent = clock(st[k]); });
      q('[data-o=len]').textContent = 'Còn lại ' + clock(st.b - st.a);
    };
    q('[data-r=a]').oninput = e => { st.a = Math.min(+e.target.value, st.b - 0.5); v.pause(); v.currentTime = st.a; show(); };
    q('[data-r=b]').oninput = e => { st.b = Math.max(+e.target.value, st.a + 0.5); v.pause(); v.currentTime = st.b; show(); };
    q('[data-a=try]').onclick = () => { v.currentTime = st.a; v.play().catch(() => {}); st.stopAt = st.b; };
    v.ontimeupdate = () => { if (st && st.stopAt && v.currentTime >= st.stopAt) { v.pause(); st.stopAt = 0; } };
    q('[data-a=go]').onclick = () => {
      const a = st.a, b = st.b, old = st.take.cues;
      const cues = old && old.filter(c => c.end > a && c.start < b).map(c => ({ text: c.text, start: Math.max(0, c.start - a), end: Math.min(b, c.end) - a }));
      make([{ blob: st.take.blob, start: a, end: b }], {}, ' · đã cắt', { cues: cues && cues.length ? cues : undefined });
    };
    show(); v.currentTime = st.a;
  }

  /* ---------- captions ---------- */
  function lineEnds(words) {
    const out = []; let n = 0;
    S.phrases(words).forEach(p => { n = p.ix[p.ix.length - 1] + 1; out.push({ n, label: p.ix.slice(-6).map(i => words[i].t).join(' ') }); });
    return out;
  }
  function capsView() {
    const t = st.take;
    st.words = H.words(t) || [];
    st.count = t.wordCount || S.guessCount(st.words, st.sp);
    st.cues = t.cues ? t.cues.map(c => ({ ...c })) : build_cues();
    const body = q('.sbody');
    if (!st.cues.length) { body.innerHTML = '<p class="hint">' + (st.sp.segs.length ? 'Không tìm thấy kịch bản của video này để làm phụ đề.' : 'Không nghe thấy tiếng nói trong video nên chưa làm được phụ đề.') + '</p>'; return; }
    body.innerHTML = `<p class="hint">Phụ đề lấy chữ từ kịch bản và canh theo tiếng bạn nói. Xem thử, câu nào lệch thì chỉnh.</p>
      <label class="sr"><span>Trong video bạn đọc tới câu</span><select data-a="upto"></select></label>
      <div class="srow2"><span>Kiểu chữ</span><select data-a="style"><option value="box">Trắng, nền đen</option><option value="yellow">Vàng, viền đen</option></select>
        <span>Cả bài</span><button class="btn small" data-a="allm" type="button">Sớm hơn</button><button class="btn small" data-a="allp" type="button">Muộn hơn</button></div>
      <div data-o="list" style="display:grid;gap:8px"></div>`;
    const sel = q('[data-a=upto]');
    lineEnds(st.words).forEach(e => { const o = document.createElement('option'); o.value = e.n; o.textContent = '… ' + e.label; sel.appendChild(o); });
    sel.value = String(st.count);
    sel.onchange = () => { st.count = +sel.value; st.cues = build_cues(); list(); save(); };
    q('[data-a=style]').value = st.style;
    q('[data-a=style]').onchange = e => { st.style = e.target.value; localStorage.setItem('cuecam.capStyle', st.style); paint(true); };
    const shift = d => { st.cues.forEach(c => { c.start = Math.max(0, c.start + d); c.end = Math.max(c.start + 0.2, c.end + d); }); list(); save(); };
    q('[data-a=allm]').onclick = () => shift(-0.1);
    q('[data-a=allp]').onclick = () => shift(0.1);
    q('.sfoot').innerHTML = '<button class="btn" data-a="srt" type="button">📝 Tải .srt</button><button class="btn primary" data-a="go" type="button">💬 Gắn vào video</button>';
    q('[data-a=srt]').onclick = () => H.saveFile(new Blob([S.toSrt(st.cues)], { type: 'application/x-subrip' }), t.name, 'srt');
    q('[data-a=go]').onclick = () => make([{ blob: t.blob }], { cues: st.cues.filter(c => c.text.trim()), style: st.style }, ' · có phụ đề', { burned: true });
    list(); loop();
  }
  const build_cues = () => S.toCues(S.align(st.words.slice(0, st.count), st.sp), st.dur);
  function save() { st.take.cues = st.cues.map(c => ({ ...c })); st.take.wordCount = st.count; H.patch(st.take.id, { cues: st.take.cues, wordCount: st.count }); paint(true); }
  function list() {
    const box = q('[data-o=list]'), v = q('video'); box.innerHTML = '';
    st.cues.forEach((c, i) => {
      const d = document.createElement('div'); d.className = 'cue';
      d.innerHTML = `<textarea rows="2" aria-label="Câu phụ đề"></textarea>
        <div class="srow2"><button class="btn small" data-a="play" type="button">▶ <span></span></button><button class="btn small" data-a="m" type="button" aria-label="Sớm hơn 0,1 giây">−</button><button class="btn small" data-a="p" type="button" aria-label="Muộn hơn 0,1 giây">+</button><button class="btn small" data-a="here" type="button">Bắt đầu ở đây</button></div>`;
      const ta = d.querySelector('textarea'); ta.value = c.text;
      const label = () => { d.querySelector('span').textContent = clock(c.start); };
      const move = s => {
        c.start = Math.max(0, Math.min(st.dur - 0.2, s)); c.end = Math.max(c.end, c.start + 0.2);
        const prev = st.cues[i - 1]; if (prev && prev.end > c.start) prev.end = Math.max(prev.start + 0.1, c.start);
        label(); save();
      };
      ta.onchange = () => { c.text = ta.value.replace(/\s+/g, ' ').trim(); save(); };
      d.querySelector('[data-a=play]').onclick = () => { v.currentTime = c.start + 0.01; v.play().catch(() => {}); };
      d.querySelector('[data-a=m]').onclick = () => move(c.start - 0.1);
      d.querySelector('[data-a=p]').onclick = () => move(c.start + 0.1);
      d.querySelector('[data-a=here]').onclick = () => move(v.currentTime);
      label(); box.appendChild(d);
    });
  }
  let shown = null;
  function paint(force) {
    if (!st || st.mode !== 'caps') return;
    const v = q('video'), c = q('canvas'); if (!v.videoWidth) return;
    const i = st.cues.findIndex(x => v.currentTime >= x.start && v.currentTime < x.end);
    const key = i + '|' + v.videoWidth + (i >= 0 ? st.cues[i].text : '');
    if (!force && key === shown) return; shown = key;
    if (c.width !== v.videoWidth || c.height !== v.videoHeight) { c.width = v.videoWidth; c.height = v.videoHeight; }
    const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height);
    if (i >= 0) S.drawCaption(g, c.width, c.height, st.cues[i].text, st.style);
    el.querySelectorAll('.cue').forEach((d, k) => d.classList.toggle('now', k === i));
  }
  function loop() { paint(); if (st) st.raf = requestAnimationFrame(loop); }

  /* ---------- write the new take ---------- */
  async function make(clips, opt, suffix, extra) {
    if (st.busy) return; st.busy = true;
    const btn = q('[data-a=go]'), label = btn.textContent, src = st.take;
    q('video').pause(); btn.disabled = true;
    let done = null;
    try {
      const out = await S.render(clips, { ...opt, onProgress: p => { btn.textContent = 'Đang xử lý ' + p + '%'; } });
      done = await H.addTake({ ...src, ...out, name: src.name + suffix, size: out.blob.size, cues: undefined, srt: '', saved: false, star: false, driveId: undefined, driveLink: undefined, ...extra });
    } catch (e) {
      console.error(e);
      H.toast('Chưa xử lý được video này trên máy bạn. Bản gốc vẫn còn nguyên.');
    }
    st.busy = false; btn.disabled = false; btn.textContent = label;
    if (done) { close(); H.onNew(done); }
  }

  window.CueStudioUI = { init, open, close };
})();
