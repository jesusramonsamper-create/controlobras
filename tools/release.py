#!/usr/bin/env python3
"""Prepara una versión nueva de ControlObras.

Uso:  python3 tools/release.py v29 [--publicar]

1. Pone la versión en js/00-version.js, sw.js y package.json.
2. Rehace la lista de archivos que el service worker guarda para funcionar sin conexión,
   y la lista de <script> de index.html (todos los js/NN-*.js, en orden).
3. Pasa las pruebas (npm test). Si alguna falla, se para.
4. Crea dist/ControlObras-vNN.zip solo con los archivos de la app.
5. Con --publicar, lo sube a Netlify (sitio de tools/netlify.json; token en NETLIFY_AUTH_TOKEN).
"""
import json, os, re, subprocess, sys, urllib.request, zipfile

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
APP = ['index.html', 'ver.html', 'manifest.webmanifest', 'sw.js', 'cuadros.html']
DIRS = ['css', 'js', 'icons']

def leer(p): return open(os.path.join(R, p), encoding='utf-8').read()
def escribir(p, s): open(os.path.join(R, p), 'w', encoding='utf-8').write(s)
def sub1(pat, rep, s, p):
    s2, n = re.subn(pat, rep, s, count=1, flags=re.S)
    if n != 1: sys.exit(f'No encuentro el marcador en {p}: {pat}')
    return s2

def archivos():
    out = []
    for d in DIRS:
        for raiz, carpetas, fs in os.walk(os.path.join(R, d)):
            carpetas.sort()
            for f in sorted(fs):
                if not f.startswith('.'): out.append(os.path.relpath(os.path.join(raiz, f), R).replace(os.sep, '/'))
    return APP + out

def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    if len(a) != 1 or not re.fullmatch(r'v\d+', a[0]): sys.exit(__doc__)
    v = a[0]
    escribir('js/00-version.js', f"// Versión de la app. No la cambies a mano: usa  python3 tools/release.py vNN\nconst APP_VERSION='{v}';\n")
    js = sorted(f for f in os.listdir(os.path.join(R, 'js')) if re.fullmatch(r'\d\d-[\w-]+\.js', f))
    h = sub1(r'<!-- JS: lo genera tools/release.py -->\n.*?<!-- /JS -->\n',
             '<!-- JS: lo genera tools/release.py -->\n' + ''.join(f'<script src="js/{f}"></script>\n' for f in js) + '<!-- /JS -->\n',
             leer('index.html'), 'index.html')
    escribir('index.html', h)
    shell = ['./'] + ['./' + f for f in archivos() if f != 'sw.js']
    sw = sub1(r"const VERSION = '[^']*';", f"const VERSION = '{v}';", leer('sw.js'), 'sw.js')
    sw = sub1(r'/\*SHELL\*/.*?/\*/SHELL\*/', '/*SHELL*/' + json.dumps(shell, ensure_ascii=False) + '/*/SHELL*/', sw, 'sw.js')
    escribir('sw.js', sw)
    pk = json.loads(leer('package.json')); pk['version'] = v[1:] + '.0.0'; escribir('package.json', json.dumps(pk, indent=2, ensure_ascii=False) + '\n')
    print(f'Versión {v}: pasando pruebas…')
    if subprocess.run(['npm', 'test', '--silent'], cwd=R).returncode != 0: sys.exit('❌ Hay pruebas que fallan: no se genera la versión.')
    os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
    zp = os.path.join(R, 'dist', f'ControlObras-{v}.zip')
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        for f in archivos(): z.write(os.path.join(R, f), f)
    print('✅ Creado', os.path.relpath(zp, R))
    if '--publicar' in sys.argv:
        cfg = json.loads(leer('tools/netlify.json'))
        tok = os.environ.get('NETLIFY_AUTH_TOKEN', 'proxy-injected')
        req = urllib.request.Request(f"https://api.netlify.com/api/v1/sites/{cfg['site_id']}/deploys", data=open(zp, 'rb').read(), method='POST',
                                     headers={'Content-Type': 'application/zip', 'Authorization': 'Bearer ' + tok})
        d = json.load(urllib.request.urlopen(req))
        print('✅ Publicado en Netlify:', d.get('ssl_url'), '· despliegue', d.get('id'), d.get('state'))

if __name__ == '__main__': main()
