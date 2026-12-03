import { teamById } from '../data/teams';
import { t } from '../i18n';
import { specialOf } from '../logic/special';

/** De dónde viene la carta: el nombre del club, o «Leyenda» / «Ídolo», que no llevan ninguno. */
export const originOf = (p: { id: string; team: string; idol?: number }): string => {
  const kind = specialOf(p);
  if (!kind) return teamById(p.team).name;
  return kind === 'legend' ? t('Leyenda') : t('Ídolo');
};
