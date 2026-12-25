import { getStore } from "@netlify/blobs";

export default async (req) => {
  const q = new URL(req.url).searchParams, t = q.get("t") || "", f = q.get("f");
  if (!/^[a-f0-9]{32}$/.test(t)) return new Response("link inválido", { status: 400 });
  const store = getStore({ name: "roteiros", consistency: "strong" });
  if (f) {
    if (!/^f[a-z0-9]+$/.test(f)) return new Response(null, { status: 400 });
    const key = `${t}/f/${f}`;
    if (req.method === "PUT") {
      const body = await req.arrayBuffer();
      if (body.byteLength > 4e6) return new Response(null, { status: 413 });
      await store.set(key, body);
      return new Response(null, { status: 204 });
    }
    const img = await store.get(key, { type: "arrayBuffer" });
    return img ? new Response(img, { headers: { "content-type": "image/jpeg" } }) : new Response(null, { status: 404 });
  }
  if (req.method === "POST") {
    const text = await req.text();
    if (text.length > 20000) return new Response(null, { status: 413 });
    const { id, value } = JSON.parse(text);
    if (!/^(_config|s[a-z0-9]+)$/.test(id)) return new Response(null, { status: 400 });
    await store.setJSON(`${t}/s/${id}`, { value });
    return new Response(null, { status: 204 });
  }
  const prefix = `${t}/s/`, { blobs } = await store.list({ prefix });
  const items = {};
  await Promise.all(blobs.map(async ({ key }) => {
    items[key.slice(prefix.length)] = (await store.get(key, { type: "json" }))?.value ?? null;
  }));
  return Response.json(items, { headers: { "cache-control": "no-store" } });
};

export const config = { path: "/api/trip" };
