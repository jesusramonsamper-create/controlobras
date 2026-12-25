#!/usr/bin/env python3
"""Prepara la entrega de una versión, en un solo paso.

Uso:  python3 tools/entregar.py v55 [carpeta]

1. Llama a tools/release.py (pasa las pruebas y crea dist/ControlObras-vNN.zip). No publica nada.
2. Crea ControlObras-vNN.html: la app entera en un solo archivo, que se abre sin internet.
3. Crea ControlObras-proyecto-vNN.zip para guardar en Drive: el código, el HTML y la app de cuadros.
Todo queda en la carpeta indicada (por defecto ../entrega/vNN).
"""
import json, os, re, subprocess, sys, zipfile

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
leer = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
safe = lambda s: s.replace('</script', '<\\/script')


def html_unico():
    h = leer('index.html')
    h = h.replace('<link rel="stylesheet" href="css/app.css">', '<style>\n' + leer('css/app.css') + '\n</style>')
    h = re.sub(r'<link rel="manifest"[^>]*>', '', h)
    h = re.sub(r'<link rel="(icon|apple-touch-icon)"[^>]*>', '', h)
    pre = ('<script>\n// Versión de un solo archivo: la app de cuadros va dentro y se abre desde un blob\n'
           'const CUADROS_HTML=' + safe(json.dumps(leer('cuadros.html'), ensure_ascii=False)) + ';\n'
           'let CUADROS_URL=null;const cuadSrc=()=>CUADROS_URL||(CUADROS_URL=URL.createObjectURL(new Blob([CUADROS_HTML],{type:"text/html"})));\n</script>\n')
    pdf = ('<script>\n// Lector de PDF (pdf.js, Apache 2.0): se descarga solo al leer una factura\n'
           'window.__PDFJS_CDN="https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";\n</script>\n')

    def inl(m):
        f = m.group(1); s = leer('js/' + f); antes = ''
        if f == '33-cuadros.js':
            a = '<iframe title="Instalación eléctrica" src="cuadros.html?embed=1">'
            assert a in s, 'no encuentro el iframe de cuadros'
            s = s.replace(a, '<iframe title="Instalación eléctrica" name="cuadros-embed" src="${cuadSrc()}">'); antes = pre
        if f == '34-compras.js': antes = pdf
        return antes + '<script>\n' + safe(s) + '\n</script>'

    h, n = re.subn(r'<script src="js/([\w.-]+)"></script>', inl, h)
    assert 'src="js/' not in h, 'queda algún script sin meter'
    return h, n


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if not a or not re.fullmatch(r'v\d+', a[0]): sys.exit(__doc__)
    v = a[0]; out = os.path.abspath(a[1] if len(a) > 1 else os.path.join(R, '..', 'entrega', v))
    if subprocess.run([sys.executable, os.path.join(R, 'tools', 'release.py'), v]).returncode: sys.exit(1)
    os.makedirs(out, exist_ok=True)
    h, n = html_unico(); hn = f'ControlObras-{v}.html'
    open(os.path.join(out, hn), 'w', encoding='utf-8').write(h)
    fs = subprocess.run(['git', 'ls-files', '-co', '--exclude-standard'], cwd=R, capture_output=True, text=True, check=True).stdout.split()
    zp = os.path.join(out, f'ControlObras-proyecto-{v}.zip')
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted(fs):
            if os.path.isfile(os.path.join(R, f)): z.write(os.path.join(R, f), 'ControlObras-pwa/' + f)
        z.writestr('ControlObras-pwa/' + hn, h)
        z.write(os.path.join(R, 'cuadros.html'), 'ControlObras-pwa/cuadros-electricos.html')
    print(f'✅ {n} scripts · {os.path.join(out, hn)}\n✅ {zp}')


if __name__ == '__main__': main()
