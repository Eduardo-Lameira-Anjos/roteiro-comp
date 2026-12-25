// Sincronização por link. Usa os globais de index.html: stops, cfg, urls, render, localSave.
const SKEY = "roteiro-sync";
let sync = null, busy = false, again = false;
try { sync = JSON.parse(localStorage.getItem(SKEY)); } catch (e) {}

const newSync = (id) => ({ id, dirty: {}, sent: {} });
const persist = () => localStorage.setItem(SKEY, JSON.stringify(sync));
const say = (m) => { document.getElementById("status").textContent = m; };
const editingNow = () => ["dlg", "cfg"].some((i) => document.getElementById(i).open);
const api = async (query, opt) => {
  const r = await fetch("/api/trip?" + query, { cache: "no-store", ...opt });
  if (!r.ok) throw new Error(r.status);
  return r;
};

function mark(id) {
  if (!sync) return;
  sync.dirty[id] = (sync.dirty[id] || 0) + 1;
  persist();
  setTimeout(syncNow);
}

async function syncNow() {
  if (!sync) return;
  if (busy) { again = true; return; }
  busy = true;
  const s = sync;
  try {
    // 1. envia o que mudou neste aparelho (fotos primeiro)
    for (const [id, n] of Object.entries(s.dirty)) {
      const value = id === "_config" ? cfg : stops[id] || null;
      for (const f of value?.imgs || []) {
        if (s.sent[f] || !urls[f]) continue;
        const blob = await (await fetch(urls[f])).blob();
        if (blob.size <= 4e6) await api(`t=${s.id}&f=${f}`, { method: "PUT", body: blob });
        s.sent[f] = 1;
      }
      await api(`t=${s.id}`, { method: "POST", body: JSON.stringify({ id, value }) });
      if (s.dirty[id] === n) delete s.dirty[id];
      persist();
    }
    // 2. recebe o que mudou nos outros
    const items = await (await api(`t=${s.id}`)).json();
    if (s !== sync || editingNow()) return;
    let changed = false;
    for (const [id, value] of Object.entries(items)) {
      if (s.dirty[id]) continue;
      const old = id === "_config" ? cfg : stops[id] || null;
      if (JSON.stringify(old) === JSON.stringify(value)) continue;
      if (id === "_config") cfg = value || cfg;
      else if (value) stops[id] = value;
      else delete stops[id];
      changed = true;
    }
    // 3. baixa fotos que faltam
    for (const f of Object.values(stops).flatMap((x) => x.imgs || [])) {
      if (urls[f]) continue;
      try {
        const blob = await (await api(`t=${s.id}&f=${f}`)).blob();
        urls[f] = URL.createObjectURL(blob);
        s.sent[f] = 1;
        changed = true;
        await tx("readwrite", (o) => o.put(blob, f));
      } catch (e) {}
    }
    persist();
    if (changed) { localSave(); render(); }
    say("Compartilhado · sincronizado");
  } catch (e) {
    say("Compartilhado · sem conexão, tentarei de novo");
  } finally {
    busy = false;
    if (again) { again = false; setTimeout(syncNow); }
  }
}

async function join(text) {
  const id = /[a-f0-9]{32}/.exec(text || "")?.[0];
  if (!id) return say("Link inválido.");
  if (sync?.id === id) return syncNow();
  try {
    const items = await (await api(`t=${id}`)).json();
    if (!items._config) return say("Roteiro não encontrado.");
    if (Object.keys(stops).length) {
      if (!confirm("Trocar o roteiro deste aparelho pelo compartilhado?")) return;
      localStorage.setItem(KEY + "-backup", JSON.stringify({ stops, cfg }));
    }
    sync = newSync(id);
    stops = {};
    persist(); localSave(); render();
    syncNow();
  } catch (e) { say("Não foi possível abrir o link. Verifique a conexão."); }
}

async function share() {
  if (!sync) {
    sync = newSync(crypto.randomUUID().replace(/-/g, ""));
    for (const id of ["_config", ...Object.keys(stops)]) sync.dirty[id] = 1;
    persist();
  }
  say("Enviando o roteiro…");
  await syncNow();
  while (busy) await new Promise((r) => setTimeout(r, 300));
  if (Object.keys(sync.dirty).length) return say("Falha no envio. Toque em Compartilhar de novo.");
  const url = `${location.origin}${location.pathname}#v=${sync.id}`;
  try {
    if (navigator.share) await navigator.share({ title: cfg.trip, url });
    else { await navigator.clipboard.writeText(url); say("Link copiado."); }
  } catch (e) {
    if (e.name !== "AbortError") prompt("Copie o link:", url);
  }
}

const fromHash = () => {
  if (!location.hash.startsWith("#v=")) return false;
  const h = location.hash;
  history.replaceState(null, "", location.pathname);
  join(h);
  return true;
};
function syncStart() {
  document.getElementById("shareBtn").onclick = share;
  document.getElementById("joinBtn").onclick = () => { const t = prompt("Cole o link do roteiro:"); if (t) join(t); };
  if (!fromHash()) syncNow();
  addEventListener("hashchange", fromHash);
  addEventListener("online", syncNow);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) syncNow(); });
  setInterval(() => { if (!document.hidden) syncNow(); }, 20000);
}
