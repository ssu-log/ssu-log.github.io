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
        self.wordmarks = []
        file = site / path if path.endswith('.html') else site / path / 'index.html'
        self.mark_count = 0
        self.feed(file.read_text(encoding='utf-8'))
        if self.mark_count != 1:
            sys.exit(f'{file} missing or duplicate sunrise')
        if '/design.css' not in self.css:
            sys.exit(f'{path} missing design.css')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'link':
            self.css.append(a.get('href').partition('?')[0])
        if tag == 'a' and a.get('class') == 'label':
            self.wordmarks.append(a.get('href'))
        if tag == 'span' and a.get('class') == 'mark' and a.get('aria-hidden') == 'true':
            self.mark_count += 1
        if tag == 'img' and 'lab-preview' in a.get('class', '').split():
            self.images.append(a['src'])
        if tag == 'a' and a.get('id') != 'language' and a.get('href', '').startswith(('/cka/', '/en/cka/')):
            self.links.append(a['href'])


if not (site / 'design.css').is_file():
    sys.exit('Missing design.css')
for prefix in ('', 'en/'):
    listing = Listing(prefix + 'cka')
    home = Listing(prefix)
    for page in [home, listing, Listing(prefix + "about.html"), *(Listing(url.strip('/')) for url in listing.links)]:
        if page.wordmarks != ['/' + prefix]:
            sys.exit(f'Check shared wordmark for /{prefix}')
    expected = ['/assets/cka/preview-' + Path(url).name + '.svg' for url in listing.links]
    if not expected or expected != listing.images or sorted(expected) != sorted(home.images):
        sys.exit(f'Check {prefix}cka previews. Expected {expected}, got {listing.images}, home {home.images}')
    for url in expected:
        svg = ElementTree.parse(site / url.lstrip('/')).getroot()
        if svg.get('viewBox') != '0 0 480 288' or not svg.findtext('{*}title'):
            sys.exit(f'Check viewBox and title in {url}')
    print(f'Checked {len(expected)} diagrams on /{prefix} and /{prefix}cka/')

if Listing('drafts.html').wordmarks != ['/']:
    sys.exit('Check the draft manager wordmark')
print('Checked shared wordmarks on home, CKA, About and Drafts')

css = (site / 'design.css').read_text()
if any(x not in css for x in ('var(--brand-size)', 'header .label', 'header .label .mark')):
    sys.exit('Check the shared site wordmark')
for name in ('01-service.svg', '02-selector.svg', '03-dns.html'):
    diagram = (site / 'assets/cka' / name).read_text()
    required = ['client', 'svc', 'pod'] + (['dns'] if name.endswith('.html') else ['fail'])
    if any(f'id="{icon}"' not in diagram for icon in required):
        sys.exit(f'Check inline system icons in {name}')

gateway = (site / 'drafts.html').read_text()
if ('https://github.com/sun912/ssu-drafts"' not in gateway
        or 'login?return_to=%2Fsun912%2Fssu-drafts' not in gateway
        or '<section id="recovery" hidden>' not in gateway
        or 'id="editor"' in gateway):
    sys.exit('Check private draft destination and local recovery visibility')
