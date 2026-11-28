import { put, list } from '@vercel/blob';

const KEY = 'shoes.json';

async function read() {
  const { blobs } = await list({ prefix: KEY });
  if (!blobs.length) return [];
  const r = await fetch(blobs[0].url + '?t=' + Date.now());
  return r.ok ? r.json() : [];
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') return res.status(200).json(await read());
  if (req.method !== 'POST') return res.status(405).json({ error: 'Not allowed' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  if (!process.env.ADMIN_PASSWORD) return res.status(500).json({ error: 'ADMIN_PASSWORD is not set in Vercel yet' });
  if (b.pw !== process.env.ADMIN_PASSWORD) {
    await new Promise(r => setTimeout(r, 1500));
    return res.status(401).json({ error: 'Wrong password' });
  }

  let L = await read();
  if (b.action === 'add') {
    let img = '';
    if (b.image) {
      const buf = Buffer.from(b.image.split(',')[1], 'base64');
      const o = await put('shoes/' + Date.now() + '.jpg', buf, { access: 'public', contentType: 'image/jpeg' });
      img = o.url;
    }
    L.unshift({ id: Date.now(), n: String(b.n).slice(0, 80), b: String(b.b).slice(0, 40), p: +b.p, s: (b.s || []).slice(0, 12), c: +b.c, img, sold: 0 });
  } else if (b.action === 'sold') {
    L = L.map(x => (x.id == b.id ? { ...x, sold: b.sold ? 1 : 0 } : x));
  } else if (b.action === 'edit') {
    L = L.map(x => (x.id == b.id ? { ...x, p: +b.p } : x));
  } else if (b.action === 'del') {
    L = L.filter(x => x.id != b.id);
  } else if (b.action !== 'check') {
    return res.status(400).json({ error: 'Unknown action' });
  }

  if (b.action !== 'check') {
    await put(KEY, JSON.stringify(L), { access: 'public', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 60 });
  }
  return res.status(200).json(L);
}
