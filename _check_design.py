"""Check the generated Jekyll site with Python 3, without extra dependencies."""
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree
import sys

site = Path(sys.argv[1] if len(sys.argv) > 1 else '_site')


class Listing(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.controls = set()
        self.headlines = []
        self.images = []
        self.cover_images = []
        self.links = []
        self.feature_url = None
        self.covers = []
        self.scripts = set()
        self.css = []
        self.wordmarks = []
        file = site / path if path.endswith('.html') else site / path / 'index.html'
        self.mark_count = 0
        self.feed(file.read_text(encoding='utf-8'))
        if self.mark_count != 1:
            sys.exit(f'{file} missing or duplicate sunrise')
        if not {'/design.css', '/assets/fonts/font.css'} <= set(self.css):
            sys.exit(f'{path} missing common stylesheets or fonts')
        for script in self.scripts:
            if script.startswith('/') and not (site / script.lstrip('/')).is_file():
                sys.exit(f'{path} missing {script}')

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if 'id' in a:
            self.controls.add(a['id'])
        if tag == 'a' and a.get('href') in ('#diagrams', '/#diagrams', '/en/#diagrams'):
            sys.exit('Remove the obsolete lab gallery link')
        if tag == 'a' and a.get('class') == 'headline':
            self.headlines.append(a['href'])
        if tag == 'a' and a.get('id') == 'featureLink':
            self.feature_url = a.get('href')
        if tag == 'span' and 'cover' in a.get('class', '').split():
            self.covers.append(a['class'])
        if tag == 'script' and 'src' in a:
            self.scripts.add(a['src'].partition('?')[0])
        if tag == 'link':
            self.css.append(a.get('href').partition('?')[0])
        if tag == 'a' and a.get('class') == 'label':
            self.wordmarks.append(a.get('href'))
        if tag == 'span' and a.get('class') == 'mark' and a.get('aria-hidden') == 'true':
            self.mark_count += 1
        if tag == 'img' and 'cover-image' in a.get('class', '').split():
            self.cover_images.append(a['src'])
        if tag == 'img' and 'lab-preview' in a.get('class', '').split():
            self.images.append(a['src'])
        # The series root in the header is navigation, not an episode.
        href = a.get('href', '')
        if (tag == 'a' and a.get('id') != 'language' and href not in ('/cka/', '/en/cka/')
                and href.startswith(('/cka/', '/en/cka/'))):
            self.links.append(a['href'])


def check_preview(url):
    svg = ElementTree.parse(site / url.lstrip('/')).getroot()
    if svg.get('viewBox') != '0 0 480 288' or not svg.findtext('{*}title', '').strip():
        sys.exit(f'Check viewBox and title in {url}')

    href = '{http://www.w3.org/1999/xlink}href'
    defs = svg.find('{*}defs')
    sheet = svg.find('.//{*}image[@id="models"]')
    if defs is None or sheet is None or not sheet.get(href, '').startswith('data:image/webp;base64,UklGR'):
        sys.exit(f'Check embedded 3D icons in {url}')

    ids = {node.get('id') for node in svg.iter() if node.get('id')}
    for use in svg.iterfind('.//{*}use'):
        ref = use.get(href, '')
        if not ref.startswith('#') or ref[1:] not in ids:
            sys.exit(f'Unknown diagram element {ref} in {url}')

    # Every file contains the whole sheet in <defs>. Count only instances in the scene.
    models = {'#' + group.get('id') for group in defs.findall('{*}g[@id]')
              if any(use.get(href) == '#models' for use in group.iterfind('.//{*}use'))}
    svg.remove(defs)
    instances = {use.get(href) for use in svg.iterfind('.//{*}use')}
    if not instances.intersection(models):
        sys.exit(f'No 3D node placed in {url}')

    has_fault = any('fault' in path.get('class', '').split() for path in svg.iterfind('.//{*}path'))
    has_error = any('err' in text.get('class', '').split() and ''.join(text.itertext()).strip()
                    for text in svg.iterfind('.//{*}text'))
    if has_fault and ('#fail' not in instances or not has_error):
        sys.exit(f'Add a failure marker and error label to the failed path in {url}')


for asset in ('design.css', 'assets/cka/series.css', 'assets/covers/network.avif', 'assets/sun.svg',
              'assets/fonts/font.css', 'assets/fonts/OFL.txt'):
    if not (site / asset).is_file():
        sys.exit(f'Missing {asset}')
for weight in ('Regular', 'Medium', 'SemiBold', 'Bold'):
    if not (site / 'assets/fonts' / f'Pretendard-{weight}.subset.woff2').is_file():
        sys.exit(f'Missing Pretendard {weight}')
for prefix in ('', 'en/'):
    listing = Listing(prefix + 'cka')
    home = Listing(prefix)
    articles = [Listing(url.strip('/')) for url in listing.links]
    for page in [home, listing, Listing(prefix + 'about.html'), *articles]:
        if not {'find', 'directory', 'query', 'results', 'order', 'menuToggle'} <= page.controls:
            sys.exit(f'Missing navigation or search controls on /{prefix}')
        if not {'/language.js', '/assets/search.js'} <= page.scripts:
            sys.exit(f'Missing shared navigation scripts on /{prefix}')
        if page.wordmarks != ['/' + prefix]:
            sys.exit(f'Check shared wordmark for /{prefix}')
    if not home.headlines or home.feature_url != home.headlines[0]:
        sys.exit(f'Check featured article on /{prefix}')
    featured = [c for c in home.covers if 'cover-feature' in c.split()]
    if len(featured) != 1 or not all(len(article.covers) == 1 for article in articles):
        sys.exit(f'Check featured and article covers on /{prefix}')
    if '/assets/home.js' not in home.scripts or '/assets/cka/topics.js' not in listing.scripts:
        sys.exit(f'Check home and topic scripts on /{prefix}')
    if not all('/assets/cka/contents.js' in article.scripts for article in articles):
        sys.exit(f'Check table of contents scripts on /{prefix}cka/')
    if {'diagrams', 'artView'} & home.controls or home.images:
        sys.exit(f'Unexpected lab gallery on /{prefix}')
    if not {'archive', 'projects', 'archiveRows'} <= home.controls:
        sys.exit(f'Missing archive controls on /{prefix}')
    if not set(listing.links) <= set(home.headlines):
        sys.exit(f'Missing published CKA headline links on /{prefix}')
    if len(set(home.headlines)) != len(home.headlines):
        sys.exit(f'Duplicate articles on /{prefix}')
    expected = ['/assets/cka/preview-' + Path(url).name + '.svg' for url in listing.links]
    if not expected or expected != listing.images:
        sys.exit(f'Check {prefix}cka previews. Expected {expected}, got {listing.images}')
    ordered = ['/assets/cka/preview-' + Path(url).name + '.svg'
               for url in home.headlines if url in listing.links]
    if home.cover_images != ordered:
        sys.exit(f'Check the order of CKA thumbnails on /{prefix}')
    for article, url in zip(articles, expected):
        if article.cover_images != [url]:
            sys.exit(f'Check the cover on the article using {url}')
        check_preview(url)
    print(f'Checked {len(expected)} 3D thumbnails on /{prefix} and /{prefix}cka/')

if Listing('drafts.html').wordmarks != ['/']:
    sys.exit('Check the draft manager wordmark')
print('Checked featured links, covers, search, fonts, scripts and shared wordmarks')

css = (site / 'design.css').read_text()
if any(x not in css for x in ('--paper:#fff', 'var(--brand-size)', 'header .label', 'header .label .mark', 'var(--list-title)')):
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
