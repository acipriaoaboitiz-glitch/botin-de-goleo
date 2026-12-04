"""
Fabrica los sonidos de la app (src/assets/sonidos) sin grabaciones de nadie:
la grada que anima (cánticos, palmas y bombo), el rugido del gol, el «uyyy»
de la ocasión fallada y los toques de la interfaz.

Cada voz de la grada es una onda de sierra con su tono, su desafinación y su
retraso, que pasa por los formantes de una vocal; cientos de ellas juntas, con
el eco de un estadio, suenan a afición cantando.

Uso: python3 scripts/sonidos.py   (necesita numpy, scipy y ffmpeg)
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, lfilter, sosfilt

SR = 44100
OUT = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'sonidos'
rng = np.random.default_rng(7)

# Formantes (Hz) y anchura de cada vocal, de voz gritada
VOWELS = {
    'a': [(780, 130), (1250, 150), (2550, 220)],
    'o': [(520, 110), (880, 130), (2500, 220)],
    'e': [(480, 100), (1850, 160), (2550, 220)],
    'u': [(360, 90), (780, 120), (2350, 220)],
    'i': [(330, 90), (2150, 180), (2950, 250)],
}
GAINS = [1.0, 0.55, 0.22]


def bandpass(x, center, width, order=2):
    lo = max(20, center - width / 2) / (SR / 2)
    hi = min(SR / 2 - 100, center + width / 2) / (SR / 2)
    return sosfilt(butter(order, [lo, hi], 'bandpass', output='sos'), x)


def lowpass(x, freq, order=2):
    return sosfilt(butter(order, freq / (SR / 2), 'lowpass', output='sos'), x)


def highpass(x, freq, order=2):
    return sosfilt(butter(order, freq / (SR / 2), 'highpass', output='sos'), x)


def smooth(x, seconds):
    """Filtro de un polo: suaviza escalones (portamento, ataques)."""
    a = 1 - np.exp(-1 / (seconds * SR))
    return lfilter([a], [1, -(1 - a)], x)


def pink(n, periodic=True):
    """Ruido rosa por FFT: con `periodic` el final enlaza con el principio."""
    spectrum = rng.normal(size=n // 2 + 1) + 1j * rng.normal(size=n // 2 + 1)
    f = np.fft.rfftfreq(n, 1 / SR)
    f[0] = f[1]
    spectrum /= np.sqrt(f)
    x = np.fft.irfft(spectrum, n)
    return x / np.max(np.abs(x))


def formants(source, vowel):
    return sum(g * bandpass(source, c, w * 1.6) for g, (c, w) in zip(GAINS, VOWELS[vowel]))


def stadium_ir(seconds=2.6):
    """Eco de estadio: primeras reflexiones claras y una cola que se oscurece."""
    n = int(seconds * SR)
    t = np.arange(n) / SR
    out = []
    for _ in range(2):
        bright = rng.normal(size=n) * np.exp(-t / 0.12)
        dark = lowpass(rng.normal(size=n), 2200) * np.exp(-t / 0.75)
        ir = 0.6 * bright + 1.4 * dark
        ir[: int(0.025 * SR)] = 0
        # Ecos sueltos de las gradas de enfrente
        for delay, g in [(0.09, 0.5), (0.17, 0.35), (0.31, 0.25)]:
            i = int((delay + rng.uniform(-0.01, 0.01)) * SR)
            ir[i : i + 400] += g * rng.normal(size=400) * np.exp(-np.arange(400) / 80)
        out.append(ir / np.sqrt(np.sum(ir**2)))
    return out


IR = stadium_ir()


def reverb(stereo, wet=1.0, dry=0.35):
    return [dry * ch + wet * fftconvolve(ch, ir)[: len(ch)] for ch, ir in zip(stereo, IR)]


def wrap(stereo, length):
    """Un bucle: lo que sobra por el final (los ecos) se suma al principio."""
    out = []
    for ch in stereo:
        loop = ch[:length].copy()
        tail = ch[length:]
        while len(tail):
            k = min(len(tail), length)
            loop[:k] += tail[:k]
            tail = tail[k:]
        out.append(loop)
    return out


class Crowd:
    """Cientos de voces que cantan las mismas notas, cada una a su manera."""

    def __init__(self, n):
        self.n = n
        self.src = {}

    def sing(self, notes, voices=180, cents=28, lag=0.045, shout=0.35, up=0.3, vibrato=0.25):
        """notes: lista de (inicio s, duración s, frecuencia Hz, vocal); `glide` en Hz por nota opcional."""
        n = self.n
        for v in range(voices):
            pan = rng.uniform(0.05, 0.95)
            octave = 2.0 if rng.random() < up else 1.0
            detune = 2 ** (rng.normal(0, cents) / 1200)
            f0 = np.zeros(n)
            env = np.zeros(n)
            masks = {}
            for note in notes:
                start, dur, freq = note[0], note[1], note[2]
                vowel = note[3]
                end_freq = note[4] if len(note) > 4 else freq
                s = int(max(0, start + rng.normal(0, lag)) * SR)
                e = int(min(n / SR, start + dur * rng.uniform(0.85, 1.0) + rng.normal(0, lag * 0.5)) * SR)
                if e <= s:
                    continue
                f0[s:e] = np.geomspace(freq, end_freq, e - s) * octave * detune
                env[s:e] = rng.uniform(0.6, 1.0)
                masks.setdefault(vowel, np.zeros(n))[s:e] = 1
            if not masks:
                continue
            # El tono se arrastra de nota a nota, y se sostiene en los silencios
            held = f0.copy()
            idx = np.where(held > 0, np.arange(n), 0)
            np.maximum.accumulate(idx, out=idx)
            held = held[idx]
            first = np.argmax(held > 0)
            held[:first] = held[first]
            t = np.arange(n) / SR
            wobble = 1 + 0.012 * vibrato * np.sin(2 * np.pi * rng.uniform(4.5, 6.5) * t + rng.uniform(0, 6.3))
            drift = 1 + 0.008 * smooth(rng.normal(size=n), 0.15) * 30
            freq = smooth(held, 0.03) * wobble * drift
            phase = np.cumsum(freq / SR)
            saw = 2 * (phase % 1) - 1
            env = smooth(env, 0.045)
            gain_l, gain_r = np.cos(pan * np.pi / 2), np.sin(pan * np.pi / 2)
            for vowel, mask in masks.items():
                part = saw * env * smooth(mask, 0.03)
                for side, g in (('l', gain_l), ('r', gain_r)):
                    key = (vowel, side)
                    if key not in self.src:
                        self.src[key] = np.zeros(n)
                    self.src[key] += g * part
                    # Aliento del grito
                    self.src[key] += g * shout * part * rng.normal(size=n) * 0.6

    def render(self):
        left = np.zeros(self.n)
        right = np.zeros(self.n)
        for (vowel, side), source in self.src.items():
            voiced = formants(lowpass(source, 3800), vowel)
            if side == 'l':
                left += voiced
            else:
                right += voiced
        return [left, right]


def claps(n, times, people=160, spread=0.018, gain=1.0):
    """Palmas de toda la grada: cada una un golpecito de ruido con su retraso."""
    out = [np.zeros(n), np.zeros(n)]
    length = int(0.012 * SR)
    shape = np.exp(-np.arange(length) / (0.0025 * SR))
    for t0 in times:
        for _ in range(people):
            s = int((t0 + rng.normal(0, spread)) * SR) % n
            burst = rng.normal(size=length) * shape * rng.uniform(0.4, 1)
            side = rng.integers(0, 2)
            e = min(n, s + length)
            out[side][s:e] += burst[: e - s] * gain
    return [bandpass(ch, 1700, 2200) for ch in out]


def drum(n, times, gain=1.0):
    """El bombo de la peña."""
    out = np.zeros(n)
    length = int(0.45 * SR)
    t = np.arange(length) / SR
    f = 52 + 70 * np.exp(-t / 0.035)
    hit = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.16)
    hit += 0.25 * lowpass(rng.normal(size=length), 900) * np.exp(-t / 0.02)
    for t0 in times:
        s = int(t0 * SR) % n
        e = min(n, s + length)
        out[s:e] += hit[: e - s] * gain
    return [out * 0.95, out * 1.05]


def roar(n, level, periodic=True):
    """El rumor de fondo de la grada: ruido rosa con forma de voces."""
    out = []
    for _ in range(2):
        x = pink(n, periodic)
        x = 0.6 * bandpass(x, 650, 700) + 0.35 * bandpass(x, 1300, 900) + 0.15 * bandpass(x, 2600, 1400)
        out.append(x / np.sqrt(np.mean(x**2)) * level)
    return out


def mix(*parts):
    n = max(len(p[0]) for p in parts)
    out = [np.zeros(n), np.zeros(n)]
    for p in parts:
        for c in range(2):
            out[c][: len(p[c])] += p[c]
    return out


def normalize(stereo, peak=0.89):
    m = max(np.max(np.abs(ch)) for ch in stereo)
    return [ch * peak / m for ch in stereo]


def save_mp3(name, stereo, bitrate='96k'):
    data = np.stack(stereo, axis=1)
    with tempfile.NamedTemporaryFile(suffix='.wav') as tmp:
        wavfile.write(tmp.name, SR, (data * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', tmp.name, '-c:a', 'libmp3lame', '-b:a', bitrate, str(OUT / name)], check=True)


def save_wav(name, mono, rate=SR):
    wavfile.write(OUT / name, rate, (np.clip(mono, -1, 1) * 32767).astype(np.int16))


def fade(x, start=0.004, end=0.02):
    x = x.copy()
    a, b = int(start * SR), int(end * SR)
    if a:
        x[:a] *= np.linspace(0, 1, a)
    if b:
        x[-b:] *= np.linspace(1, 0, b)
    return x


# Notas
A3, B3, CS4, D4, E4, FS4, G4, A4 = 220.0, 246.9, 277.2, 293.7, 329.6, 370.0, 392.0, 440.0


def ambiente():
    """Medio minuto de grada que anima, en bucle: cántico, palmas, otro cántico y el «¡vamos!»."""
    bpm = 128
    beat = 60 / bpm
    beats = 64
    n = int(beats * beat * SR)
    crowd = Crowd(n + int(3 * SR))
    b = lambda k: k * beat

    # Cántico A (dos veces): «o-é, o-é, o-é-o-é», subiendo y bajando
    phrase_a = [(0, 1, A3, 'o'), (1, 1, D4, 'e'), (2, 1, A3, 'o'), (3, 1, D4, 'e'),
                (4, 0.5, A3, 'o'), (4.5, 0.5, D4, 'e'), (5, 0.5, E4, 'o'), (5.5, 2, D4, 'e')]
    notes = []
    for rep in (0, 8):
        notes += [(b(rep + s), b(d), f, v) for s, d, f, v in phrase_a]
    # Cántico B (dos veces): frase larga, «a-le-o» sostenida
    phrase_b = [(0, 1.5, D4, 'a'), (1.5, 0.5, E4, 'e'), (2, 1, FS4, 'o'), (3, 1, E4, 'o'),
                (4, 1.5, D4, 'a'), (5.5, 0.5, CS4, 'e'), (6, 1.5, D4, 'o')]
    for rep in (32, 40):
        notes += [(b(rep + s), b(d), f, v) for s, d, f, v in phrase_b]
    # Remate: «¡va-mos, va-mos!»
    for k in (56, 58, 60, 62):
        notes += [(b(k), b(0.5), E4, 'a'), (b(k + 0.5), b(1.2), D4, 'o')]
    crowd.sing(notes, voices=200)
    voices = crowd.render()
    voices = [ch[:n] + np.pad(ch[n:], (0, max(0, 2 * n - len(ch))))[:n] for ch in voices]

    # Palmas: con el cántico A en cada tiempo; luego «palmas de tres» (1, 2, 1-2-3)
    clap_times = [b(k) for k in range(0, 16)]
    for bar in range(16, 32, 4):
        clap_times += [b(bar), b(bar + 1), b(bar + 2), b(bar + 2.5), b(bar + 3)]
    clap_times += [b(k) for k in range(48, 56)]
    hands = claps(n, clap_times)
    # El bombo marca todo el bucle, más fuerte en el arranque de cada frase
    bass = drum(n, [b(k) for k in range(0, beats, 2)] + [b(k + 1.5) for k in range(16, 32, 4)])
    t = np.arange(n) / SR
    # El rumor sube y baja dos veces por bucle (periódico: no hay salto)
    swell = 0.75 + 0.25 * np.sin(2 * np.pi * 2 * t / (n / SR))
    bed = roar(n, 0.5)
    bed = [ch * swell for ch in bed]
    dry = mix([v * 0.9 for v in voices], [c * 4.5 for c in hands], [d * 2.2 for d in bass], bed)
    wet = reverb([np.concatenate([ch, np.zeros(int(3 * SR))]) for ch in dry], wet=1.0, dry=0.3)
    loop = wrap(wet, n)
    loop = [lowpass(ch, 7000) for ch in loop]
    save_mp3('ambiente.mp3', normalize(loop, 0.8), '80k')


def gol():
    """El gol: un rugido que estalla, la grada cantando «¡gol!», bocinas y palmas."""
    secs = 6.5
    n = int(secs * SR)
    crowd = Crowd(n)
    # El estallido: «¡GOOOOL!» que sube de golpe
    notes = [(0.0, 2.6, 260, 'o', 420)]
    crowd.sing(notes, voices=220, cents=120, lag=0.08, shout=0.9, up=0.45, vibrato=1.2)
    # Luego, un cántico corto «¡gol, gol, gol!»
    chant = Crowd(n)
    chant.sing([(2.9, 0.4, E4, 'o'), (3.4, 0.4, E4, 'o'), (3.9, 0.9, A4, 'o', G4), (4.9, 0.4, E4, 'o'), (5.4, 0.9, A4, 'o', G4)],
               voices=160, shout=0.5)
    burst = crowd.render()
    sing = chant.render()
    t = np.arange(n) / SR
    # El rugido: ataque inmediato y una cola larga
    rush = np.minimum(1, t / 0.07) * (0.35 + 0.65 * np.exp(-t / 2.4))
    bed = [ch * rush for ch in roar(n, 1.4, periodic=False)]
    hands = claps(n, list(np.arange(1.6, secs, 0.25)), people=120, spread=0.06, gain=0.6)
    bass = drum(n, [1.2, 1.6, 2.0, 2.4, 2.9, 3.4, 3.9, 4.9, 5.4], gain=0.8)
    # Bocinas de la grada
    horn = np.zeros(n)
    for start, dur in [(0.55, 0.7), (1.45, 0.45), (2.05, 0.9)]:
        s, e = int(start * SR), int((start + dur) * SR)
        tt = np.arange(e - s) / SR
        sound = sum(np.sign(np.sin(2 * np.pi * f * tt)) for f in (349.2 * rng.uniform(0.995, 1.005), 440 * rng.uniform(0.995, 1.005)))
        horn[s:e] += lowpass(sound, 2500) * np.minimum(1, tt / 0.03) * np.minimum(1, (dur - tt) / 0.08) * 0.12
    dry = mix([c * 1.0 for c in burst], [c * 0.7 for c in sing], bed, [c * 3.5 for c in hands], [c * 2.0 for c in bass], [horn * 5, horn * 4])
    wet = reverb(dry, wet=0.9, dry=0.4)
    end = np.ones(n)
    end[-int(1.2 * SR):] = np.linspace(1, 0, int(1.2 * SR)) ** 2
    out = [lowpass(ch, 8000) * end for ch in wet]
    save_mp3('gol.mp3', normalize(out, 0.9))


def uy():
    """La ocasión que se va: el «¡uyyy!» de la grada, sin abucheos."""
    secs = 2.4
    n = int(secs * SR)
    crowd = Crowd(n)
    crowd.sing([(0.05, 0.5, 300, 'u', 400), (0.5, 1.4, 400, 'i', 250)], voices=200, cents=90, lag=0.06, shout=0.6, up=0.4, vibrato=0.6)
    voices = crowd.render()
    t = np.arange(n) / SR
    shape = np.minimum(1, t / 0.25) * np.exp(-np.maximum(0, t - 0.6) / 0.6)
    bed = [ch * shape for ch in roar(n, 0.8, periodic=False)]
    dry = mix(voices, bed)
    wet = reverb(dry, wet=0.9, dry=0.4)
    end = np.ones(n)
    end[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR)) ** 2
    save_mp3('uy.mp3', normalize([lowpass(ch, 7000) * end for ch in wet], 0.85))


def marimba(freq, length, gain=1.0):
    t = np.arange(int(length * SR)) / SR
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t / (length * 0.32))
    x += 0.22 * np.sin(2 * np.pi * freq * 3.93 * t) * np.exp(-t / (length * 0.07))
    x += 0.06 * np.sin(2 * np.pi * freq * 9.2 * t) * np.exp(-t / (length * 0.03))
    return fade(x * gain, 0.0015, 0.01)


def ui():
    """Toques de la interfaz: suaves, cortos y que no cansen."""
    # Botón: un «toc» de madera pequeño, con cuerpo y sin chasquido
    t = np.arange(int(0.06 * SR)) / SR
    f = 1050 * np.exp(-t / 0.05) + 650
    tap = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.011)
    tap += 0.3 * np.sin(2 * np.pi * 2 * np.cumsum(f) / SR) * np.exp(-t / 0.005)
    tap += 0.12 * highpass(rng.normal(size=len(t)), 3000) * np.exp(-t / 0.0015)
    save_wav('boton.wav', fade(tap, 0.0008, 0.01) * 0.55)

    # Carta que se mueve: un roce de cartón que sube y un golpecito al asentarse
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    swish = bandpass(rng.normal(size=n), 3200, 3000) * np.sin(np.pi * np.minimum(1, t / 0.11)) ** 2
    thud = np.zeros(n)
    s = int(0.1 * SR)
    tt = np.arange(n - s) / SR
    thud[s:] = np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.018)
    save_wav('carta.wav', fade(0.35 * swish + 0.4 * thud, 0.002, 0.02) * 0.8)

    # Fichaje: dos notas de marimba que suben
    out = np.zeros(int(0.5 * SR))
    for at, freq in [(0, 784), (0.075, 1175)]:
        note = marimba(freq, 0.42, 0.5)
        s = int(at * SR)
        out[s : s + len(note)] += note[: len(out) - s]
    save_wav('fichaje.wav', out * 0.8)

    # Sobre: el papel que se rasga, un barrido que sube y un brillo
    n = int(0.95 * SR)
    t = np.arange(n) / SR
    tear = highpass(rng.normal(size=n), 1500) * (rng.random(n) < 0.35) * np.exp(-((t - 0.12) / 0.09) ** 2)
    sweep_src = rng.normal(size=n)
    centers = 600 * (8 ** np.minimum(1, t / 0.6))
    sweep = np.zeros(n)
    for k in range(0, n, 2048):
        sweep[k : k + 2048] = bandpass(sweep_src[k : k + 2048 + 512], centers[k], centers[k] * 0.8)[:2048][: n - k]
    sweep *= np.sin(np.pi * np.minimum(1, t / 0.7)) ** 2 * 0.25
    shine = np.zeros(n)
    for i, freq in enumerate([1318.5, 1568, 1975.5, 2637]):
        note = marimba(freq, 0.4, 0.22)
        s = int((0.45 + i * 0.05) * SR)
        e = min(n, s + len(note))
        shine[s:e] += note[: e - s]
    boom = np.zeros(n)
    s = int(0.5 * SR)
    tt = np.arange(n - s) / SR
    boom[s:] = np.sin(2 * np.pi * (60 + 40 * np.exp(-tt / 0.05)) * tt) * np.exp(-tt / 0.18) * 0.5
    save_wav('sobre.wav', fade(0.35 * tear + sweep + shine + boom, 0.002, 0.08) * 0.75)


if __name__ == '__main__':
    which = sys.argv[1:] or ['ui', 'uy', 'gol', 'ambiente']
    for name in which:
        globals()[name]()
        print('hecho', name)
