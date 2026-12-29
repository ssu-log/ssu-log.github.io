"""Check a Jekyll build for missing or mismatched CKA translations."""
from html import unescape
from pathlib import Path
import re
import sys

site = Path(sys.argv[1] if len(sys.argv) > 1 else "_site")


def read(url):
    return (site / url.lstrip("/") / "index.html").read_text(encoding="utf-8")


def episodes(prefix):
    listing = read(prefix + "/cka/")
    return re.findall(r'<li>\s*<a href="([^"]+)">', listing)


def commands(html):
    # Preserve executable lines. A translated comment or explanatory text may differ.
    for language, body in re.findall(
        r'<div class="language-(bash|yaml|json|nginx)\b[^"]*">.*?<pre[^>]*><code>(.*?)</code>',
        html, re.S
    ):
        text = unescape(re.sub(r"<[^>]+>", "", body))
        yield language, [line for line in text.splitlines() if not line.lstrip().startswith("#")]


def check(condition, message):
    if not condition:
        raise SystemExit(message)


ko = episodes("")
en = episodes("/en")
check(ko and en == ["/en" + path for path in ko], f"Episode links differ: {ko} / {en}")
home = read("/en/")
check(home.count('data-episode="') == len(ko), "Missing or duplicated home entries")
for path in ["/en/cka/", *en]:
    page = read(path)
    check('<html lang="en">' in page, f"Incorrect language on {path}")
    # Only the link back to the Korean version should have Korean copy.
    text = re.sub(r'<a id="language"[^>]*>.*?</a>', "", page)
    check(not re.search("[가-힣]", text), f"Korean text found on {path}")
    if path == "/en/cka/":
        continue
    original = read(path[3:])
    check('<article>' in page and f'data-url="{path}"' in home, f"Unpaired article: {path}")
    check(page.count("<pre") == original.count("<pre"), f"Code block count changed: {path}")
    check(list(commands(page)) == list(commands(original)), f"Commands changed: {path}")
    check('href="/cka/' not in text.split('<body')[-1], f"Korean article link on {path}")
print(f"Verified {len(en)} English CKA articles and the series index.")
