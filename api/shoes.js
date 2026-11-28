import { put, list } from '@vercel/blob';

const KEY = 'shoes.json';

async function read() {
  try {
    const { blobs } = await list({ prefix: KEY });
    if (!blobs || !blobs.length) return [];
    const r = await fetch(blobs[0].url + '?t=' + Date.now());
    return r.ok ? await r.json() : [];
  } catch {
    return [];
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      return res.status(200).json(await read());
    }
    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Not allowed' });
    }

    const b = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    let L = await read();

    if (b.action === 'add') {
      let img = '';
      if (b.image) {
        const buf = Buffer.from(String(b.image).split(',').pop(), 'base64');
        const o = await put('shoes/' + Date.now() + '.jpg', buf, {
          access: 'private',
          contentType: 'image/jpeg'
        });
        img = o.url || '';
      }
      L.unshift({
        id: Date.now(),
        n: String(b.n || '').slice(0, 80),
        b: String(b.b || '').slice(0, 40),
        p: Number(b.p) || 0,
        s: Array.isArray(b.s) ? b.s.slice(0, 12) : [],
        c: String(b.c || '').slice(0, 40),
        img,
        sold: 0
      });
    } else if (b.action === 'sold') {
      L = L.map(x => (x.id === b.id ? { ...x, sold: b.sold ? 1 : 0 } : x));
    } else if (b.action === 'edit') {
      L = L.map(x => (x.id === b.id ? { ...x, p: Number(b.p) || x.p } : x));
    } else if (b.action === 'del') {
      L = L.filter(x => x.id !== b.id);
    } else if (b.action !== 'check') {
      return res.status(400).json({ error: 'Unknown action' });
    }

    if (b.action !== 'check') {
      await put(KEY, JSON.stringify(L), {
        access: 'private',
        contentType: 'application/json',
        addRandomSuffix: false,
        allowOverwrite: true
      });
    }

    return res.status(200).json(L);
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Server error' });
  }
}
