/*
 * La dirección antigua manda a la nueva. La excepción es quien ya tiene su cuenta
 * guardada en la antigua: cada dirección guarda lo suyo y la perdería.
 */
const OLD_HOST = 'botin-de-goleo.vercel.app';
const NEW_ORIGIN = 'https://botindegoleo.vercel.app';

export function redirectTarget(
  where: { hostname: string; pathname: string; search: string; hash: string },
  session: string | null,
): string | null {
  if (where.hostname !== OLD_HOST || (session !== null && session !== 'null')) return null;
  return `${NEW_ORIGIN}${where.pathname}${where.search}${where.hash}`;
}
