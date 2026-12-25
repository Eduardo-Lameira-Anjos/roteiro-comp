// Scriptable: widget médio. Cole o link do roteiro no campo "Parameter" do widget.
const LINK = ""; // opcional: cole aqui para testar dentro do Scriptable
const m = /^(https:\/\/[^\/#]+)[^#]*#v=([a-f0-9]{32})/.exec(args.widgetParameter || LINK);
const w = new ListWidget();
w.backgroundColor = new Color("#1a211f");
const text = (box, s, size, color, bold) => {
  const t = box.addText(s);
  t.font = bold ? Font.boldSystemFont(size) : Font.systemFont(size);
  t.textColor = new Color(color);
  t.lineLimit = 2;
};
if (!m) text(w, "Cole o link do roteiro no parâmetro do widget", 14, "#e8eeeb");
else {
  const api = `${m[1]}/api/trip?t=${m[2]}`;
  const items = await new Request(api).loadJSON();
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  const now = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
  const at = (s) => `${s.date}T${s.time || "23:59"}`;
  const s = Object.entries(items)
    .filter(([id, v]) => id !== "_config" && v && !v.done && at(v) >= now)
    .map(([, v]) => v).sort((a, b) => at(a).localeCompare(at(b)))[0];
  w.url = args.widgetParameter || LINK;
  if (!s) text(w, "Nenhuma próxima atração", 16, "#e8eeeb", true);
  else {
    const row = w.addStack();
    row.centerAlignContent();
    if (s.imgs && s.imgs.length) {
      try {
        const img = row.addImage(await new Request(`${api}&f=${s.imgs[0]}`).loadImage());
        img.imageSize = new Size(110, 110);
        img.applyFillingContentMode();
        img.cornerRadius = 10;
        row.addSpacer(12);
      } catch (e) {}
    }
    const col = row.addStack();
    col.layoutVertically();
    const day = new Date(s.date + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
    text(col, "Próxima atração", 12, "#9aa8a3");
    text(col, s.name, 17, "#e8eeeb", true);
    text(col, `${day} · ${s.time || "sem horário"}`, 14, "#4fc3b5");
  }
}
if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
