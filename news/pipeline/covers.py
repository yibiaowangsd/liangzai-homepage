"""Resolve edition art in the checkout only. No publishing credentials required."""
import argparse
import base64
import io
import json
import os
import re
import time
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from documents import convert
from public_http import get, clean_url, MIB, Unavailable

ROOT = Path(__file__).resolve().parents[1]
POLICY = json.loads((ROOT / 'edition-policy.json').read_text())
DEFAULT = {k: 'https://wangyibiao.com' + v['cover'] for k, v in POLICY['categories'].items()}
GENERIC = re.compile(r'(?i)(?:^|[/_.-])(?:logo(?:mark|type)?|favicon|avatar|tracking|pixel|spacer|share-icon|sprite|placeholder|default[-_]og)(?:[./_?%-]|$)|arxiv[-_/]?logo|iacrlogo')
ORDER = ('og', 'twitter', 'json_ld', 'image_src', 'article')
MAX_JPEG = 65536


def urls(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, list):
        for entry in value[:8]:
            yield from urls(entry)
    elif isinstance(value, dict):
        yield from urls(value.get('contentUrl') or value.get('url'))


class Artwork(HTMLParser):
    def __init__(self, html, base):
        super().__init__()
        self.base = base
        self.groups = {key: [] for key in ORDER}
        self.pdf = []
        self.body = 0
        self.ld = None
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = {k: (v or '').strip() for k, v in attrs}
        field = (a.get('property') or a.get('name') or a.get('itemprop', '')).lower()
        if tag in ('article', 'main', 'figure'):
            self.body += 1
        if tag == 'meta':
            content = a.get('content')
            if field in ('og:image', 'og:image:secure_url', 'og:image:url'):
                self.groups['og'].append(content)
            if field in ('twitter:image', 'twitter:image:src'):
                self.groups['twitter'].append(content)
            if field in ('image', 'thumbnailurl'):
                self.groups['image_src'].append(content)
            if field == 'citation_pdf_url':
                self.pdf.append(content)
        elif tag == 'link' and 'image_src' in a.get('rel', '').lower().split():
            self.groups['image_src'].append(a.get('href'))
        elif tag == 'link' and a.get('type', '').lower() == 'application/pdf':
            self.pdf.append(a.get('href'))
        elif tag == 'script' and a.get('type', '').lower().split(';')[0] == 'application/ld+json':
            self.ld = []
        elif self.body and tag == 'img':
            if any(a.get(k, '').isdigit() and len(a[k]) < 5 and int(a[k]) < 110 for k in ('width','height')):
                return
            if GENERIC.search(' '.join(a.get(k, '') for k in ('alt', 'class', 'id'))):
                return
            for option in reversed((a.get('data-srcset') or a.get('srcset', '')).split(',')[:8]):
                if option.strip():
                    self.groups['article'].append(option.strip().split()[0])
            for attr in ('data-src', 'data-original', 'data-lazy-src', 'src'):
                if a.get(attr):
                    self.groups['article'].append(a[attr])

    def handle_data(self, data):
        if self.ld is not None:
            self.ld.append(data)

    def handle_endtag(self, tag):
        if tag in ('article', 'main', 'figure'):
            self.body = max(0, self.body-1)
        if tag == 'script' and self.ld is not None:
            try:
                self.structured(json.loads(''.join(self.ld)))
            except (ValueError, RecursionError):
                pass
            self.ld = None

    def structured(self, obj):
        if isinstance(obj, list):
            for entry in obj[:60]:
                self.structured(entry)
        elif isinstance(obj, dict):
            if '@graph' in obj:
                self.structured(obj['@graph'])
            kind = str(obj.get('@type', '')).lower()
            if re.search('article|posting|report|webpage|creativework|news|techarticle', kind) or not kind:
                for key in ('image', 'thumbnailUrl', 'primaryImageOfPage'):
                    self.groups['json_ld'].extend(urls(obj.get(key)))

    def candidates(self):
        seen = set()
        for kind in ORDER:
            for src in self.groups[kind]:
                if not src or len(src) > 2048:
                    continue
                try:
                    link = clean_url(urljoin(self.base, src))
                except (Unavailable, ValueError):
                    continue
                if link in seen or GENERIC.search(link) or urlsplit(link).path.lower().endswith('.svg'):
                    continue
                seen.add(link)
                yield kind, link


def verify(link, seconds):
    from PIL import Image
    resource = get(link, limit=5*MIB, seconds=seconds, accept='image/jpeg,image/png,image/webp,image/gif')
    if not resource.mime.startswith('image/') or GENERIC.search(resource.url):
        raise Unavailable('invalid_image')
    try:
        with Image.open(io.BytesIO(resource.data), formats=('JPEG', 'PNG', 'WEBP', 'GIF')) as image:
            w, h = image.size
            if w < 320 or h < 150 or w*h > 20_000_000 or not 0.65 <= w/h <= 3.6:
                raise Unavailable('image_dimensions')
            image.verify()
    except (OSError, ValueError, Image.DecompressionBombError):
        raise Unavailable('invalid_image') from None
    # Keep the stable publisher URL, not a temporary CDN redirect target.
    return link


def thumbnail(data):
    from PIL import Image, ImageChops
    if not data.startswith(b'%PDF'):
        raise Unavailable('not_pdf')
    png = convert(['pdftoppm', '-png', '-f', '1', '-l', '1', '-singlefile', '-scale-to', '1100'],
                  data, '.pdf')
    with Image.open(io.BytesIO(png), formats=('PNG',)) as src:
        page = src.convert('RGB')
    # Crop the first page to a low-resolution title preview, not a full-text replica.
    bounds = ImageChops.difference(page, Image.new('RGB', page.size, 'white')).convert('L').point(
        lambda p: 255 if p > 60 else 0).getbbox()
    if not bounds or bounds[2]-bounds[0] < 100:
        raise Unavailable('blank_pdf')
    left = max(0, bounds[0]-25)
    right = min(page.width, bounds[2]+25)
    top = max(0, bounds[1]-24)
    crop = page.crop((left, top, right, min(page.height, top+round((right-left)*0.6))))
    crop.thumbnail((720, 432), Image.Resampling.LANCZOS)
    for q in (82, 65, 48):
        file = io.BytesIO()
        crop.save(file, 'JPEG', quality=q, optimize=True)
        if file.tell() <= MAX_JPEG:
            return base64.b64encode(file.getvalue()).decode('ascii')
    raise Unavailable('preview_limit')


def pdf_link(parser):
    # Only linked PDFs of the same paper on a supported research archive.
    host = urlsplit(parser.base).hostname
    for src in parser.pdf:
        if not src:
            continue
        link = clean_url(urljoin(parser.base, src))
        p = urlsplit(link)
        if host == p.hostname and host in ('arxiv.org','eprint.iacr.org','opencryptology.org'):
            if p.path.endswith('.pdf') or p.path.startswith('/pdf/'):
                return link
    return None


def report_link(item):
    # Only a public technical report explicitly cited as such in this story.
    # No inferred URLs, different-site mirrors or arbitrary hyperlinks.
    publisher = urlsplit(item['source_url']).hostname or ''
    publisher = publisher.removeprefix('www.')
    for href in re.findall(r'\[(?:技术报告|论文原文|研究报告|原始论文)\]\((https://[^\s)]+)\)', item.get('content','')):
        p = urlsplit(clean_url(href))
        if (p.path.lower().endswith('.pdf') and not p.query and p.hostname
                and (p.hostname == publisher or p.hostname.endswith('.' + publisher))):
            return href
    return None


def resolve(item, deadline):
    """Return URL, selection method, reason codes and optional JPEG."""
    fallback = DEFAULT.get(item['category'], DEFAULT['pqc'])
    current = item.get('cover_image')
    if item['category'] == 'flash':
        return fallback, 'flash', [], None
    if isinstance(current, str) and current and current not in DEFAULT.values():
        if current.startswith(('/news-covers/', '/assets/')) and '..' not in current:
            return current, 'provided', [], None
        try:
            return clean_url(current), 'provided', [], None
        except Unavailable:
            pass
    errors = []
    try:
        end = min(deadline, time.monotonic() + 30)

        def left():
            remaining = end - time.monotonic()
            if remaining <= 0:
                raise Unavailable('budget')
            return min(remaining, 12)

        source = get(item['source_url'], limit=12*MIB, seconds=left(),
                     accept='text/html,application/xhtml+xml,application/pdf')
        if source.data.startswith(b'%PDF'):
            return fallback, 'pdf', errors, thumbnail(source.data)
        if source.mime not in ('text/html', 'application/xhtml+xml'):
            raise Unavailable('unsupported_type')
        parser = Artwork(source.text()[:2*MIB], source.url)
        for index, (kind, url) in enumerate(parser.candidates()):
            if index == 4:
                break
            try:
                return verify(url, left()), kind, errors, None
            except Unavailable as e:
                errors.append(str(e) if str(e).startswith('image_') else 'image_'+str(e))
        link = pdf_link(parser)
        if link:
            pdf = get(link, limit=12*MIB, seconds=left(), accept='application/pdf')
            return fallback, 'pdf', errors, thumbnail(pdf.data)
        if not errors:
            errors.append('no_usable_tag')
    except Unavailable as e:
        errors.append(str(e))
    except Exception as e:
        errors.append('unexpected_'+type(e).__name__)
    try:
        linked = report_link(item)
        if linked:
            pdf = get(linked, limit=12*MIB, seconds=left(), accept='application/pdf')
            return fallback, 'cited_pdf', errors, thumbnail(pdf.data)
    except Unavailable as e:
        errors.append('report_'+str(e))
    except Exception as e:
        errors.append('report_'+type(e).__name__)
    return fallback, 'fallback', errors, None


def enrich(data):
    deadline = time.monotonic() + 195
    previews, counts = {}, Counter()
    data.pop('cover_previews', None)
    with ThreadPoolExecutor(max_workers=5) as pool:
        for item, (url, method, reasons, preview) in zip(data['items'], pool.map(
                lambda item: resolve(item, deadline), data['items'])):
            item['cover_image'] = url
            if preview:
                previews[item['slug']] = preview
            counts[method] += 1
            print('COVER_ITEM', json.dumps({'slug': item['slug'], 'method': method,
                                            'reasons': reasons}, sort_keys=True))
    if previews:
        data['cover_previews'] = previews
    total = len(data['items']) - counts['flash']
    pdf_ready = counts['pdf'] + counts['cited_pdf']
    summary = {'date': data['date'], 'illustrated': total, 'verified': sum(counts[k] for k in ORDER),
               'pdf_ready': pdf_ready, 'provided': counts['provided'], 'fallback': counts['fallback'],
               'flash': counts['flash'], 'methods': dict(counts)}
    print('COVER_SUMMARY', json.dumps(summary, sort_keys=True))
    if os.getenv('GITHUB_STEP_SUMMARY'):
        with open(os.environ['GITHUB_STEP_SUMMARY'], 'a') as report:
            report.write(f"### {data['date']} · 配图检查\n\n"
                         "|需图|已验证原图|PDF 预览已生成|指定图|栏目兜底|快讯免配图|\n"
                         "|---:|---:|---:|---:|---:|---:|\n"
                         f"|{total}|{summary['verified']}|{pdf_ready}|{counts['provided']}|"
                         f"{counts['fallback']}|{counts['flash']}|\n\n")
    return summary


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('edition', type=Path)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    data = json.loads(args.edition.read_text())
    enrich(data)
    if not args.dry_run:
        out = args.edition.with_suffix('.tmp')
        out.write_text(json.dumps(data, ensure_ascii=False) + '\n')
        out.replace(args.edition)
