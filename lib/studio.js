/* CueCam: after-recording tools. Cut the ends, captions timed to the voice, join section takes.
   Everything runs on the phone. Video work uses the vendored mediabunny (WebCodecs). */
(() => {
  'use strict';
  const BASE = new URL('.', document.currentScript.src);
  let mbP = null;
  const MB = () => mbP || (mbP = import(new URL('matte/mediabunny.min.mjs?v=1', BASE).href).catch(e => { mbP = null; throw e; }));

  /* ---------------- listening: where is the voice? ---------------- */
  const HOP = 0.02;
  // loudness every 20 ms -> speech stretches + syllable-like peaks
  function speechFrom(pcm, rate) {
    const n = Math.floor(pcm.length / (rate * HOP)), env = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = Math.floor(i * HOP * rate), b = Math.floor((i + 1) * HOP * rate);
      let s = 0; for (let k = a; k < b; k++) s += pcm[k] * pcm[k];
      env[i] = Math.sqrt(s / Math.max(1, b - a));
    }
    const sorted = Float32Array.from(env).sort();
    const floor = sorted[Math.floor(n * 0.1)] || 0, loud = sorted[Math.floor(n * 0.95)] || 0;
    const thr = Math.max(floor * 2.5, floor + (loud - floor) * 0.08, 0.004);
    const raw = [];
    for (let i = 0; i < n; i++) if (env[i] > thr) {
      const last = raw[raw.length - 1];
      if (last && i * HOP - last[1] < 0.18) last[1] = (i + 1) * HOP; else raw.push([i * HOP, (i + 1) * HOP]);
    }
    const segs = raw.filter(s => s[1] - s[0] >= 0.12); // taps and clicks are not speech
    let peaks = 0, lastPeak = -1;
    const sm = env.map((v, i) => (v + (env[i - 1] || v) + (env[i + 1] || v)) / 3);
    segs.forEach(([a, b]) => {
      for (let i = Math.round(a / HOP); i < Math.round(b / HOP); i++)
        if (sm[i] > thr && sm[i] >= (sm[i - 1] || 0) && sm[i] > (sm[i + 1] || 0) && i * HOP - lastPeak > 0.12) { peaks++; lastPeak = i * HOP; }
    });
    return { segs, syllables: peaks, duration: pcm.length / rate };
  }
  async function analyze(blob) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    try {
      const ab = await ctx.decodeAudioData(await blob.arrayBuffer());
      return speechFrom(ab.getChannelData(0), ab.sampleRate);
    } finally { ctx.close().catch(() => {}); }
  }

  /* ---------------- matching the script to the voice ---------------- */
  const sylOf = w => {
    const t = w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const digits = (t.match(/\d/g) || []).length;
    return Math.max(1, digits + (t.replace(/\d/g, ' ').match(/[aeiouy]+/g) || []).length);
  };
  // phrases: cut at punctuation and line ends, long ones every 8 words
  function phrases(words) {
    const out = []; let cur = [];
    words.forEach((w, i) => {
      cur.push(i);
      if (w.end || /[.!?…,;:]["')\]]?$/.test(w.t) || cur.length >= 8) { out.push(cur); cur = []; }
    });
    if (cur.length) out.push(cur);
    return out.map(ix => ({ ix, syl: ix.reduce((a, i) => a + sylOf(words[i].t), 0), stop: /[.!?…]$/.test(words[ix[ix.length - 1]].t) || !!words[ix[ix.length - 1]].end }));
  }
  // how many words were probably spoken, from the number of syllables heard (always ends on a phrase)
  function guessCount(words, sp) {
    if (!words.length) return 0;
    let acc = 0, best = words.length, err = Infinity;
    const total = words.reduce((a, w) => a + sylOf(w.t), 0);
    if (sp.syllables >= total * 0.75) return words.length;
    phrases(words).forEach(p => { acc += p.syl; const e = Math.abs(acc - sp.syllables); if (e < err) { err = e; best = p.ix[p.ix.length - 1] + 1; } });
    return best;
  }
  /* Phrase boundaries are snapped to real pauses (dynamic programming), then words share the
     speaking time in between by syllable count (one Vietnamese word is one syllable). */
  function align(words, sp) {
    if (!words.length || !sp.segs.length) return [];
    const segs = sp.segs, ph = phrases(words);
    const before = [0]; segs.forEach(s => before.push(before[before.length - 1] + s[1] - s[0]));
    const talk = before[segs.length];
    const cum = [0]; ph.forEach(p => cum.push(cum[cum.length - 1] + p.syl));
    const rate = cum[ph.length] / talk;
    // node (i, j): boundary after phrase i-1 falls on the pause after segment j-1
    const B = ph.length, P = segs.length, LB = 8, LP = 10;
    const cost = Array.from({ length: B + 1 }, () => new Float64Array(P + 1).fill(Infinity));
    const from = Array.from({ length: B + 1 }, () => new Array(P + 1));
    cost[0][0] = 0;
    const gap = j => j > 0 && j < P ? segs[j][0] - segs[j - 1][1] : 1;
    for (let i = 1; i <= B; i++) for (let j = 1; j <= P; j++) {
      if ((i === B) !== (j === P)) continue;
      for (let a = i - 1; a >= Math.max(0, i - LB); a--) for (let b = j - 1; b >= Math.max(0, j - LP); b--) {
        if (cost[a][b] === Infinity) continue;
        const want = (cum[i] - cum[a]) / rate, got = before[j] - before[b];
        let c = cost[a][b] + (got - want) ** 2 / (want * 0.35 + 0.2);
        for (let k = a + 1; k < i; k++) c += ph[k - 1].stop ? 0.9 : 0.12; // a full stop without a pause is unusual
        for (let k = b + 1; k < j; k++) c += Math.min(2, Math.max(0, gap(k) - 0.2) * 2.5); // long pause inside a phrase
        if (j < P) c -= Math.min(0.5, gap(j)) * (ph[i - 1].stop ? 1.2 : 0.6);
        if (c < cost[i][j]) { cost[i][j] = c; from[i][j] = [a, b]; }
      }
    }
    const path = [[B, P]];
    if (cost[B][P] !== Infinity) { let n = [B, P]; while (n[0] > 0) { n = from[n[0]][n[1]]; path.unshift(n); } } else path.unshift([0, 0]);
    // speaking time -> clock time
    const clock = (t, isEnd) => {
      let j = 0; while (j < P - 1 && (isEnd ? t > before[j + 1] + 1e-6 : t >= before[j + 1] - 1e-6)) j++;
      return Math.min(segs[j][1], segs[j][0] + Math.max(0, t - before[j]));
    };
    const at = new Array(words.length);
    for (let s = 1; s < path.length; s++) {
      const [a, b] = path[s - 1], [i, j] = path[s];
      const list = []; for (let k = a; k < i; k++) list.push(...ph[k].ix);
      const syl = list.reduce((x, w) => x + sylOf(words[w].t), 0);
      let acc = before[b]; const per = (before[j] - before[b]) / syl;
      list.forEach(w => { const d = sylOf(words[w].t) * per; at[w] = [clock(acc, false), clock(acc + d, true)]; acc += d; });
    }
    return ph.map(p => ({ start: at[p.ix[0]][0], end: at[p.ix[p.ix.length - 1]][1], text: p.ix.map(i => words[i].t).join(' ') }));
  }
  // short neighbouring phrases share one caption; captions stay up a moment but never overlap
  function toCues(lines, duration) {
    const out = [];
    lines.forEach(l => {
      const p = out[out.length - 1];
      if (p && l.start - p.end < 0.25 && !/[.!?…]$/.test(p.text) && (p.text + ' ' + l.text).split(' ').length <= 8) { p.end = l.end; p.text += ' ' + l.text; }
      else out.push({ ...l });
    });
    out.forEach((c, k) => { const next = k + 1 < out.length ? out[k + 1].start : duration; c.end = Math.min(next, c.end + 0.35); });
    return out;
  }
  const tc = x => { const ms = Math.round(Math.max(0, x) * 1000), p = (v, n = 2) => String(v).padStart(n, '0'); return p(Math.floor(ms / 3600000)) + ':' + p(Math.floor(ms / 60000) % 60) + ':' + p(Math.floor(ms / 1000) % 60) + ',' + p(ms % 1000, 3); };
  const toSrt = cues => cues.filter(c => c.text.trim()).map((c, k) => (k + 1) + '\n' + tc(c.start) + ' --> ' + tc(c.end) + '\n' + c.text.trim() + '\n').join('\n');

  /* ---------------- drawing and writing video ---------------- */
  function drawCaption(g, w, h, text, style) {
    if (!text) return;
    const size = Math.round(Math.min(w, h) * 0.058), max = w * 0.86;
    g.save();
    g.font = '700 ' + size + 'px "Be Vietnam Pro", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = []; let row = '';
    text.split(/\s+/).forEach(word => { const t = row ? row + ' ' + word : word; if (row && g.measureText(t).width > max) { rows.push(row); row = word; } else row = t; });
    if (row) rows.push(row);
    const lh = size * 1.35, bottom = h * (h > w ? 0.78 : 0.9);
    rows.forEach((r, i) => {
      const y = bottom - (rows.length - 1 - i) * lh;
      if (style === 'yellow') { g.lineJoin = 'round'; g.lineWidth = size * 0.22; g.strokeStyle = '#000'; g.strokeText(r, w / 2, y); g.fillStyle = '#ffd83d'; }
      else { const tw = g.measureText(r).width; g.fillStyle = 'rgba(0,0,0,.66)'; g.fillRect(w / 2 - tw / 2 - size * 0.35, y - lh / 2, tw + size * 0.7, lh); g.fillStyle = '#fff'; }
      g.fillText(r, w / 2, y);
    });
    g.restore();
  }

  /* One writer for cutting, captions and joining: clips = [{ blob, start, end }] (seconds).
     cues are on the timeline of the finished video. */
  async function render(clips, { cues = [], style = 'box', onProgress } = {}) {
    const M = await MB();
    if (!window.VideoEncoder) throw new Error('unsupported');
    const open = [];
    for (const c of clips) {
      const input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(c.blob) });
      const v = await input.getPrimaryVideoTrack(), a = await input.getPrimaryAudioTrack();
      if (!v || !(await v.canDecode())) throw new Error('unsupported');
      const len = await input.computeDuration();
      open.push({ input, v, a: a && await a.canDecode() ? a : null, start: Math.max(0, c.start || 0), end: Math.min(len, c.end == null ? len : c.end) });
    }
    const W = (await open[0].v.getDisplayWidth()) & ~1, H = (await open[0].v.getDisplayHeight()) & ~1;
    const hasAudio = open.some(o => o.a);
    let mp4 = await M.canEncodeVideo('avc', { width: W, height: H });
    let acodec = null;
    if (mp4 && hasAudio) { if (await M.canEncodeAudio('aac')) acodec = 'aac'; else mp4 = false; }
    if (!mp4 && hasAudio) acodec = 'opus';
    const vcodec = mp4 ? 'avc' : (await M.canEncodeVideo('vp9', { width: W, height: H })) ? 'vp9' : 'vp8';
    const output = new M.Output({ format: mp4 ? new M.Mp4OutputFormat({ fastStart: 'in-memory' }) : new M.WebMOutputFormat(), target: new M.BufferTarget() });
    const canvas = new OffscreenCanvas(W, H), g = canvas.getContext('2d');
    const vsrc = new M.CanvasSource(canvas, { codec: vcodec, bitrate: 8e6, keyFrameInterval: 2 });
    output.addVideoTrack(vsrc);
    const asrc = hasAudio ? new M.AudioSampleSource({ codec: acodec, bitrate: 128e3 }) : null;
    if (asrc) output.addAudioTrack(asrc);
    await output.start();
    const total = open.reduce((s, o) => s + o.end - o.start, 0) || 1;
    let offset = 0, ci = 0, lastV = -1;
    try {
      for (const o of open) {
        const len = o.end - o.start;
        const video = async () => {
          for await (const s of new M.VideoSampleSink(o.v).samples(o.start, o.end)) {
            const t = offset + Math.max(0, s.timestamp - o.start);
            if (t <= lastV || t >= offset + len) { s.close(); continue; }
            const dw = s.displayWidth, dh = s.displayHeight, k = Math.min(W / dw, H / dh);
            g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
            s.draw(g, (W - dw * k) / 2, (H - dh * k) / 2, dw * k, dh * k);
            const dur = Math.max(0.001, Math.min(s.duration || 1 / 30, offset + len - t)); s.close();
            while (ci < cues.length - 1 && cues[ci].end <= t) ci++;
            const cue = cues[ci]; if (cue && t >= cue.start && t < cue.end) drawCaption(g, W, H, cue.text, style);
            await vsrc.add(t, dur); lastV = t;
            onProgress && onProgress(Math.min(99, Math.round(t / total * 100)));
          }
        };
        const audio = async () => {
          if (!o.a || !asrc) return;
          for await (const s of new M.AudioSampleSink(o.a).samples(o.start, o.end)) {
            const t = s.timestamp - o.start;
            if (t >= 0 && t < len) { s.setTimestamp(offset + t); await asrc.add(s); }
            s.close();
          }
        };
        await Promise.all([video(), audio()]);
        offset += len;
      }
      await output.finalize();
    } catch (e) { try { await output.cancel(); } catch (e2) {} throw e; }
    finally { open.forEach(o => { try { o.input.dispose(); } catch (e) {} }); }
    const type = mp4 ? 'video/mp4' : 'video/webm';
    return { blob: new Blob([output.target.buffer], { type }), type, ext: mp4 ? 'mp4' : 'webm', dur: total };
  }

  window.CueStudio = { speechFrom, analyze, phrases, guessCount, align, toCues, toSrt, render, drawCaption };
})();
