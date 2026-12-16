/*
 * Reenvía las fotos de jugadores de unas pocas webs con permiso para leerlas (CORS): así el
 * navegador puede quitarles el fondo y medir la cabeza. Solo esas webs y solo imágenes.
 */
const HOSTS = new Set(['img.uefa.com', 'upload.wikimedia.org', 'r2.thesportsdb.com']);

export default async function handler(req, res) {
  let target;
  try {
    target = new URL(new URL(req.url, 'http://local').searchParams.get('u') ?? '');
  } catch {
    res.status(400).end();
    return;
  }
  if (target.protocol !== 'https:' || !HOSTS.has(target.hostname)) {
    res.status(403).end();
    return;
  }
  const answer = await fetch(target, { headers: { 'user-agent': 'botin-de-goleo/1.0 (fotos de cartas)' } }).catch(() => undefined);
  const type = answer?.headers.get('content-type') ?? '';
  if (!answer?.ok || !type.startsWith('image/')) {
    res.status(502).end();
    return;
  }
  res.setHeader('content-type', type);
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('cache-control', 'public, max-age=31536000, s-maxage=31536000, immutable');
  res.status(200).send(Buffer.from(await answer.arrayBuffer()));
}
