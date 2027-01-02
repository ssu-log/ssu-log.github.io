"""Check the generated Jekyll site with Python 3, without extra dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree
import sys

site = Path(sys.argv[1] if len(sys.argv) > 1 else '_site')


class Listing(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.images = []
        self.links = []
        self.css = []
        self.feed((site / path / 'index.html').read_text(encoding='utf-8'))
        if '/design.css' not in self.css:
            sys.exit(f'{path} missing design.css')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link':
            self.css.append(a.get('href'))
        if tag == 'img' and 'lab-preview' in a.get('class', '').split():
            self.images.append(a['src'])
        if tag == 'a' and a.get('id') != 'language' and a.get('href', '').startswith(('/cka/', '/en/cka/')):
            self.links.append(a['href'])


if not (site / 'design.css').is_file():
    sys.exit('Missing design.css')
for prefix in ('', 'en/'):
    listing = Listing(prefix + 'cka')
    home = Listing(prefix)
    expected = ['/assets/cka/preview-' + Path(url).name + '.svg' for url in listing.links]
    if not expected or expected != listing.images or sorted(expected) != sorted(home.images):
        sys.exit(f'Check {prefix}cka previews. Expected {expected}, got {listing.images}, home {home.images}')
    for url in expected:
        svg = ElementTree.parse(site / url.lstrip('/')).getroot()
        if svg.get('viewBox') != '0 0 480 288' or not svg.findtext('{*}title'):
            sys.exit(f'Check viewBox and title in {url}')
    print(f'Checked {len(expected)} diagrams on /{prefix} and /{prefix}cka/')
