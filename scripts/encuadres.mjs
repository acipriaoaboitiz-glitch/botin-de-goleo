/*
 * Mide dónde está la cabeza en cada retrato y lo apunta en src/data/faces-frame.json.
 * Las fotos no se guardan: se leen, se miden y se olvidan. `npm run encuadres` (con --todo se
 * vuelve a medir todo). Las de la UEFA se miden al enseñarlas y las WEBP se quedan como estaban.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { measureHead, photoKey } from '../src/logic/head.ts';

const OUT = new URL('../src/data/faces-frame.json', import.meta.url);

/** Encuadres puestos a mano, donde la medida se equivoca: no se vuelven a medir ni con --todo */
const HAND = {
  // Weah: sin medir salía demasiado cerca y la barbilla quedaba bajo el nombre
  'cutout/0pfcow1640301905.png': [0.5, 0.1, 0.36, 1],
  // Rijkaard: el pelo tan ancho confundía la medida y en la carta solo se le veían los ojos
  'cutout/ukigv81711199892.png': [0.49, 0.136, 0.5, 1],
  // Diego Moreira: las trenzas llegan a los hombros y la foto salía de cintura para arriba
  'cutout/p5zb8c1795643163.png': [0.488, 0.04, 0.25, 1],
  // Gift Orban y Elye Wahi: el pelo suelto confundía la medida y salían de cuerpo entero
  'cutout/32thdm1759246131.png': [0.483, 0.006, 0.27, 1],
  'cutout/uuqh371762287642.png': [0.51, 0.015, 0.25, 1],
};
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));

/** Un PNG de 8 bits sin entrelazar (color con transparencia o paleta) a píxeles RGBA. */
function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) return undefined;
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  const [depth, color, , , interlace] = buffer.subarray(24, 29);
  const channels = color === 6 ? 4 : color === 4 ? 2 : color === 3 ? 1 : 0;
  if (depth !== 8 || interlace || !channels) return undefined;
  const parts = [];
  let alpha;
  for (let at = 8; at < buffer.length;) {
    const size = buffer.readUInt32BE(at);
    const type = buffer.toString('ascii', at + 4, at + 8);
    const body = buffer.subarray(at + 8, at + 8 + size);
    if (type === 'IDAT') parts.push(body);
    if (type === 'tRNS') alpha = body;
    at += size + 12;
  }
  if (color === 3 && !alpha) return undefined;
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const left = x >= channels ? pixels[i - channels] : 0;
      const up = y ? pixels[i - stride] : 0;
      const corner = y && x >= channels ? pixels[i - stride - channels] : 0;
      let add = 0;
      if (filter === 1) add = left;
      else if (filter === 2) add = up;
      else if (filter === 3) add = (left + up) >> 1;
      else if (filter === 4) {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        add = a <= b && a <= c ? left : b <= c ? up : corner;
      }
      pixels[i] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4 + 3] = color === 6 ? pixels[i * 4 + 3] : color === 4 ? pixels[i * 2 + 1] : alpha[pixels[i]] ?? 255;
  }
  return { rgba, width, height };
}

/** Todas las fotos de la app que se pueden medir desde aquí. */
function sources() {
  const portraits = Object.values(read('../src/data/portraits.json').players).filter(Boolean);
  const club = Object.values(read('../src/data/faces-club.json'));
  const premier = Object.values(read('../src/data/faces-eng.json')).map((code) => `https://resources.premierleague.com/premierleague25/photos/players/110x140/${code}.png`);
  return [...new Set([...portraits, ...club, ...premier])].filter((url) => !url.includes('img.uefa.com') && !url.includes('wikimedia') && !/\.(jpe?g|webp)(\?|$)/i.test(url));
}

let known = {};
try {
  if (!process.argv.includes('--todo')) known = read('../src/data/faces-frame.json');
} catch {
  /* primera vez */
}

Object.assign(known, HAND);

const pending = sources().filter((url) => !(photoKey(url) in known));
console.log(`Fotos por medir: ${pending.length}`);
const tally = { medidas: 0, sinBusto: 0, formato: 0, fallo: 0 };
let done = 0;

async function measure(url) {
  try {
    // De TheSportsDB basta el tamaño pequeño
    const address = url.includes('thesportsdb') ? `${url}/small` : url;
    const response = await fetch(address, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) return void tally.fallo++;
    const image = decodePng(Buffer.from(await response.arrayBuffer()));
    if (!image) return void tally.formato++;
    const box = measureHead(image.rgba, image.width, image.height);
    if (!box) return void tally.sinBusto++;
    known[photoKey(url)] = box;
    tally.medidas++;
  } catch {
    tally.fallo++;
  } finally {
    if (++done % 200 === 0) console.log(`${done}/${pending.length}`, JSON.stringify(tally));
  }
}

const save = () => writeFileSync(OUT, `{\n${Object.keys(known).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(known[k])}`).join(',\n')}\n}\n`);
const queue = [...pending];
await Promise.all(Array.from({ length: 5 }, async () => {
  while (queue.length) {
    await measure(queue.shift());
    if (done % 100 === 0) save();
  }
}));
save();
console.log('Terminado', JSON.stringify(tally), 'en la tabla:', Object.keys(known).length);
