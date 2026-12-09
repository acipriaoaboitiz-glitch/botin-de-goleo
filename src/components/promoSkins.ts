/*
 * Cómo se ve cada promo en todas partes: su carta, su pestaña del álbum, el dibujo de su sobre y su
 * salida a escena. Una promo nueva no compila hasta que está aquí entera.
 */
import type { CSSProperties } from 'react';
import { m } from '../i18n';
import type { Promo } from '../data/promo';
import type { PromoMetal } from './CardShell';

export interface WalkLook { bg: string; beams: string[]; rays: string; glow: string; title: string; confetti: string[] }

export const PROMO_SKINS: Record<Promo, { metal: PromoMetal; album: string; cheer: string; pack: CSSProperties; walk: WalkLook }> = {
  once: {
    metal: 'once', album: m('Once del Año'), cheer: m('¡Once del Año!'),
    pack: { backgroundImage: 'repeating-radial-gradient(circle at 50% 115%, transparent 0 9px, #ffd35a 9px 10.5px)', opacity: 0.65 },
    walk: { bg: '#020618', beams: ['rgb(60 110 255 / 0.6)', 'rgb(255 211 90 / 0.45)', 'rgb(255 245 200 / 0.3)'], rays: 'rgb(255 215 100 / 0.5)', glow: '#ffd35a', title: 'linear-gradient(90deg,#e8a914,#fff6cc,#e8a914)', confetti: ['#ffd35a', '#fff6cc', '#3a66e0', '#ffffff'] },
  },
  xmas: {
    metal: 'xmas', album: m('Navidad'), cheer: m('¡Navidad!'),
    pack: { backgroundImage: 'radial-gradient(circle at 20% 30%, #fff 0 1.5px, transparent 2px), radial-gradient(circle at 75% 22%, #fff 0 2px, transparent 2.5px), radial-gradient(circle at 15% 72%, #fff 0 2px, transparent 2.5px), radial-gradient(circle at 82% 64%, #fff 0 1.5px, transparent 2px), radial-gradient(circle at 55% 86%, #fff 0 2.5px, transparent 3px)', opacity: 0.8 },
    walk: { bg: '#03101f', beams: ['rgb(120 205 255 / 0.55)', 'rgb(255 255 255 / 0.35)', 'rgb(245 183 59 / 0.35)'], rays: 'rgb(200 240 255 / 0.5)', glow: '#bfeaff', title: 'linear-gradient(90deg,#bfeaff,#ffffff,#f5c65b)', confetti: ['#ffffff', '#bfeaff', '#f5b73b', '#4fb8e8'] },
  },
  goleadores: {
    metal: 'scorer', album: m('Goleadores'), cheer: m('¡Goleador!'),
    pack: { backgroundImage: 'repeating-linear-gradient(122deg, transparent 0 13px, #ff4fb8 13px 23px, transparent 23px 27px, #fff 27px 28px)', opacity: 0.55 },
    walk: { bg: '#12030c', beams: ['rgb(255 45 143 / 0.55)', 'rgb(255 255 255 / 0.3)', 'rgb(255 154 216 / 0.35)'], rays: 'rgb(255 154 216 / 0.5)', glow: '#ff9ad8', title: 'linear-gradient(90deg,#ff2d8f,#ffffff,#ff9ad8)', confetti: ['#ff2d8f', '#ff9ad8', '#ffffff', '#c81a70'] },
  },
  halloween: {
    metal: 'spooky', album: m('Halloween'), cheer: m('¡Halloween!'),
    pack: { backgroundImage: 'radial-gradient(circle at 70% 28%, #ffb45a 0 16%, transparent 17%), repeating-conic-gradient(from 0deg at 0% 0%, transparent 0 7deg, rgb(233 213 255 / 0.5) 7deg 7.6deg)', opacity: 0.7 },
    walk: { bg: '#0a0210', beams: ['rgb(255 106 0 / 0.55)', 'rgb(181 107 255 / 0.45)', 'rgb(255 208 138 / 0.3)'], rays: 'rgb(255 138 31 / 0.5)', glow: '#ff8a1f', title: 'linear-gradient(90deg,#ff6a00,#ffd08a,#b56bff)', confetti: ['#ff8a1f', '#b56bff', '#ffd08a', '#1a0526'] },
  },
  promesas: {
    metal: 'young', album: m('Promesas'), cheer: m('¡Promesa!'),
    pack: { backgroundImage: 'conic-gradient(from 200deg at 50% 105%, #ff4fd8, #ff9a4d, #ffe34d, #4de8ff, #5a8bff, #a56bff, #ff4fd8)', opacity: 0.75 },
    walk: { bg: '#07060f', beams: ['rgb(255 79 216 / 0.5)', 'rgb(77 232 255 / 0.45)', 'rgb(255 227 77 / 0.35)'], rays: 'rgb(180 220 255 / 0.45)', glow: '#9fe9ff', title: 'linear-gradient(90deg,#ff6ad5,#ffe66b,#4de8ff)', confetti: ['#ff4fd8', '#ffe34d', '#4de8ff', '#a56bff'] },
  },
};
