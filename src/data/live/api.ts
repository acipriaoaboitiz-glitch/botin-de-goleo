/* Acceso a la API pública de Wikipedia en inglés. No necesita claves. */

const API = 'https://en.wikipedia.org/w/api.php';

interface Page {
  title: string;
  revisions?: { slots: { main: { content?: string } } }[];
  imageinfo?: { url?: string; thumburl?: string }[];
}

interface Reply {
  error?: { info?: string };
  continue?: Record<string, string>;
  query?: {
    pages?: Page[];
    normalized?: { from: string; to: string }[];
    redirects?: { from: string; to: string }[];
  };
}

/** Consulta varias páginas (de 50 en 50) y las devuelve con el título que se pidió. */
async function pages(titles: string[], params: Record<string, string>): Promise<Map<string, Page>> {
  const out = new Map<string, Page>();
  const unique = [...new Set(titles)];

  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const found = new Map<string, Page>();
    const renamed = new Map<string, string>();
    let next: Record<string, string> = {};

    for (let turn = 0; turn < 12; turn++) {
      const search = new URLSearchParams({
        action: 'query', format: 'json', formatversion: '2', origin: '*', titles: batch.join('|'),
        ...params, ...next,
      });
      const response = await fetch(`${API}?${search}`);
      if (!response.ok) throw new Error(`Wikipedia respondió ${response.status}`);
      const reply = (await response.json()) as Reply;
      if (reply.error) throw new Error(reply.error.info ?? 'Error de Wikipedia');

      for (const r of [...(reply.query?.normalized ?? []), ...(reply.query?.redirects ?? [])]) renamed.set(r.from, r.to);
      for (const page of reply.query?.pages ?? []) found.set(page.title, { ...found.get(page.title), ...page });

      if (!reply.continue) break;
      next = reply.continue;
    }

    for (const asked of batch) {
      let title = asked;
      for (let hop = 0; hop < 3 && renamed.has(title); hop++) title = renamed.get(title)!;
      const page = found.get(title);
      if (page) out.set(asked, page);
    }
  }
  return out;
}

export async function pageTexts(titles: string[]): Promise<Record<string, string>> {
  const found = await pages(titles, { prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1' });
  const out: Record<string, string> = {};
  for (const [title, page] of found) out[title] = page.revisions?.[0]?.slots.main.content ?? '';
  return out;
}

/** Dirección de cada archivo de imagen; los que no existan no aparecen. */
export async function imageUrls(files: string[], width?: number): Promise<Record<string, string>> {
  const found = await pages(files.map((f) => `File:${f}`), {
    prop: 'imageinfo', iiprop: 'url', ...(width ? { iiurlwidth: String(width) } : {}),
  });
  const out: Record<string, string> = {};
  for (const [title, page] of found) {
    const info = page.imageinfo?.[0];
    const url = info?.thumburl ?? info?.url;
    if (url) out[title.slice('File:'.length)] = url;
  }
  return out;
}
