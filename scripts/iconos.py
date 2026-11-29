"""Genera los PNG del icono a partir de public/icon.svg. Uso: py -3 scripts/iconos.py (necesita Edge y Pillow)."""
import pathlib
import subprocess
import tempfile

from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUBLIC = ROOT / 'public'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'


def render(svg: str, tmp: pathlib.Path, name: str) -> Image.Image:
    source = tmp / f'{name}.svg'
    out = tmp / f'{name}.png'
    source.write_text(svg, encoding='utf-8')
    subprocess.run(
        [EDGE, '--headless', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={tmp / "perfil"}',
         '--force-device-scale-factor=1', '--default-background-color=00000000',
         '--window-size=512,512', f'--screenshot={out}', source.as_uri()],
        check=True, capture_output=True, timeout=90,
    )
    return Image.open(out).convert('RGBA')


def full_bleed(svg: str, scale: float) -> str:
    """Fondo cuadrado hasta el borde y el dibujo encogido: iOS y Android recortan a su manera."""
    margin = 512 * (1 - scale) / 2
    svg = svg.replace('rx="112"', 'rx="0"')
    return svg.replace('<g id="mark">', f'<g id="mark" transform="translate({margin} {margin}) scale({scale})">')


def main() -> None:
    svg = (PUBLIC / 'icon.svg').read_text(encoding='utf-8')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as folder:
        tmp = pathlib.Path(folder)
        normal = render(svg, tmp, 'normal')
        normal.save(PUBLIC / 'icon-512.png')
        normal.resize((192, 192), Image.LANCZOS).save(PUBLIC / 'icon-192.png')
        render(full_bleed(svg, 0.8), tmp, 'maskable').save(PUBLIC / 'icon-maskable-512.png')
        apple = render(full_bleed(svg, 0.92), tmp, 'apple')
        apple.resize((180, 180), Image.LANCZOS).convert('RGB').save(PUBLIC / 'apple-touch-icon.png')


if __name__ == '__main__':
    main()
