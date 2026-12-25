"""Pack the exact web game into one network-independent HTML document."""
from base64 import b64encode
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / 'dist'


def embed(path, mime):
    return 'data:' + mime + ';base64,' + b64encode((WEB / path).read_bytes()).decode()


def bundle():
    html = (WEB / 'index.html').read_text(encoding='utf-8')
    css = (WEB / 'style.css').read_text(encoding='utf-8')
    css = re.sub(r'url\((fonts/[^)]+)\)', lambda m: 'url(' + embed(m[1], 'font/woff') + ')', css)
    html = re.sub(r'<link rel="(?:manifest|apple-touch-icon)"[^>]+>\n?', '', html)
    html = html.replace('logo.svg', embed('logo.svg', 'image/svg+xml'))
    html = html.replace('<link rel="stylesheet" href="style.css">', '<style>' + css + '</style>')
    html = html.replace('<script src="install.js"></script>', '')
    html = re.sub(r'<script src="([a-z]+\.js)"></script>',
                  lambda m: '<script>' + (WEB / m[1]).read_text(encoding='utf-8') + '</script>', html)
    license_text = (WEB / 'fonts/OFL.txt').read_text(encoding='utf-8')
    html = html.replace('</body>', '<template id="font-license">' + license_text + '</template></body>')
    assert not re.search(r'(src|href)="(?!data:)', html)
    return html


if __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'build/MindGlitch.html'
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(bundle(), encoding='utf-8')
    print(out)
