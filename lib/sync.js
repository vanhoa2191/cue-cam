/* Merging the script library of two devices. Newest edit wins; a script changed on both sides
   since the last sync keeps the older version as a copy, so nothing is lost. */
(() => {
  'use strict';
  const same = (a, b) => a.title === b.title && a.body === b.body;
  function merge(local, remote, deleted, lastSync, newId) {
    const gone = { ...(remote.deleted || {}) };
    Object.entries(deleted || {}).forEach(([id, t]) => { gone[id] = Math.max(t, gone[id] || 0); });
    const map = new Map();
    const copies = [];
    (remote.scripts || []).forEach(s => map.set(s.id, s));
    local.filter(s => !s.example).forEach(s => {
      const r = map.get(s.id);
      if (!r) { map.set(s.id, s); return; }
      if (same(r, s)) { map.set(s.id, s.updated >= r.updated ? s : r); return; }
      const [win, lose] = s.updated >= r.updated ? [s, r] : [r, s];
      map.set(s.id, win);
      if (lastSync && s.updated > lastSync && r.updated > lastSync) copies.push({ ...lose, id: newId(), title: lose.title + ' (bản khác)' });
    });
    const scripts = [...map.values(), ...copies].filter(s => !(gone[s.id] >= s.updated));
    scripts.forEach(s => { delete gone[s.id]; }); // edited after it was deleted elsewhere: it stays
    return { scripts, deleted: gone };
  }
  window.CueSync = { merge };
})();
