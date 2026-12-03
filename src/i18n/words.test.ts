import { parseAst } from 'rolldown/parseAst';
import { describe, expect, it } from 'vitest';
import { WORDS } from './words';

const sources = import.meta.glob(['../**/*.{ts,tsx}', '!../**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

type Node = { type?: string; [key: string]: unknown };

/** Los textos que puede recibir `t`, `m` o `rich`, también dentro de un `?:` o un `??`. */
function literals(node: Node | undefined): string[] {
  if (!node) return [];
  if (node.type === 'Literal') return typeof node.value === 'string' ? [node.value] : [];
  if (node.type === 'ConditionalExpression') return [...literals(node.consequent as Node), ...literals(node.alternate as Node)];
  if (node.type === 'LogicalExpression') return [...literals(node.left as Node), ...literals(node.right as Node)];
  return [];
}

function collect(node: unknown, into: Set<string>) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) return node.forEach((child) => collect(child, into));
  const n = node as Node;
  if (n.type === 'CallExpression') {
    const name = (n.callee as Node).name;
    if (name === 't' || name === 'm' || name === 'rich') literals((n.arguments as Node[])[0]).forEach((text) => into.add(text));
  }
  Object.values(n).forEach((child) => collect(child, into));
}

const used = new Set<string>();
for (const [file, code] of Object.entries(sources)) {
  // En teams.ts `t` es otra cosa: la función que crea cada club
  if (!file.endsWith('data/teams.ts') && !file.endsWith('.d.ts')) collect(parseAst(code, { lang: file.endsWith('x') ? 'tsx' : 'ts' }), used);
}

const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join();

describe('traducciones', () => {
  it('encuentra los textos de la app', () => {
    expect(used.size).toBeGreaterThan(300);
  });

  it('cada texto está en los cinco idiomas', () => {
    expect([...used].filter((text) => !WORDS[text] || WORDS[text].length !== 5 || WORDS[text].some((w) => !w.trim()))).toEqual([]);
  });

  it('las traducciones conservan los huecos', () => {
    expect(Object.entries(WORDS).filter(([text, all]) => all.some((w) => holes(w) !== holes(text))).map(([text]) => text)).toEqual([]);
  });

  it('no sobran traducciones', () => {
    expect(Object.keys(WORDS).filter((text) => !used.has(text))).toEqual([]);
  });
});
