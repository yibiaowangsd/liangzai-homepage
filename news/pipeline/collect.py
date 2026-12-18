"""Before the editorial run, produce public leads only. No publishing credentials."""
import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from documents import extract
from public_http import get, MIB, Unavailable

FORUM = 'https://list.niccs.org.cn/archives/list/pkcforum@list.niccs.org.cn/'
CR = 'https://portal.3gpp.org/ChangeRequests.aspx?q=1&workitem=1120089'
TOPIC = re.compile(r'\b(?:TLS|IKEv2|IPsec|PQC|ML-KEM|ML-DSA|SLH-DSA|X25519|ECDHE|Ed25519|FN-DSA|HQC)\b', re.I)


class Index(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.href, self.label, self.row = None, [], None
        self.rows, self.links = [], []
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        if tag == 'a':
            self.href, self.label = dict(attrs).get('href'), []
        if tag == 'tr':
            self.row = []

    def handle_data(self, text):
        if self.href:
            self.label.append(text)
        if self.row is not None:
            self.row.append(text)

    def handle_endtag(self, tag):
        if tag == 'a' and self.href:
            self.links.append((self.href, ' '.join(' '.join(self.label).split())))
            self.href = None
        if tag == 'tr' and self.row:
            self.rows.append(' '.join(' '.join(self.row).split()))
            self.row = None


def forum():
    page = get(FORUM, hosts=['list.niccs.org.cn'])
    threads = {}
    for href, title in Index(page.text()).links:
        link = urlsplit(urljoin(page.url, href))
        if (link.hostname == 'list.niccs.org.cn' and '/thread/' in link.path
                and re.fullmatch(r'/archives/list/pkcforum(?:@|%40)list\.niccs\.org\.cn/thread/[A-Za-z0-9_-]+/', link.path)):
            # Only link IDs and candidate labels. No message content or author data.
            label = re.sub(r'[^A-Za-z0-9+_.: \u4e00-\u9fff-]', '', title)[:96]
            if label and len(label) > len(threads.get(link.path, '')):
                threads[link.path] = label
    return {'status': 'index' if threads else 'no_threads', 'url': FORUM,
            'count': len(threads), 'threads': list(threads.items())[:40]}


def document(identifier):
    url = 'https://portal.3gpp.org/ngppapp/DownloadTDoc.aspx?contributionUid=' + identifier
    data = get(url, hosts=['3gpp.org'], seconds=22, limit=20*MIB)
    docs, status = [], 'text_extracted'
    try:
        for name, text in extract(data.data, identifier):
            if not text.strip():
                status = 'partial'
            docs.append({'name': name, 'characters': len(text.strip()),
                         'mentions': sorted({m.group().upper() for m in TOPIC.finditer(text)})})
    except Exception as e:
        status = str(e) if isinstance(e, Unavailable) else 'parse_failed'
    return {'url': url, 'status': status if docs or status != 'text_extracted' else 'empty',
            'documents': docs[:25], 'count': len(docs)}


def changes():
    page = get(CR, hosts=['3gpp.org'], limit=5*MIB)
    index = Index(page.text())
    identifiers = list(dict.fromkeys(t for _, t in index.links if re.fullmatch(r'SP-\d{6,8}', t)))
    records = []
    for row in index.rows:
        number = re.search(r'\b(\d{2}\.\d{3})\s+(\d{4})\s+(\d+|-)\b', row)
        tdoc = re.search(r'\bSP-\d{6,8}\b', row)
        if number and tdoc and tdoc.group() in identifiers:
            records.append([*number.groups(), tdoc.group(), bool(re.search(r'\bapproved\b', row, re.I))])
    # A known pending package is still useful when the ASP.NET index is empty.
    selected = list(dict.fromkeys(['SP-261123', *sorted(identifiers, reverse=True)]))[:3]
    result = {'url': CR, 'status': 'index' if records else 'no_rows', 'records': records[:50]}
    return result, selected


def emit(name, read):
    try:
        out = read()
    except Exception as e:
        out = {'status': str(e) if isinstance(e, Unavailable) else 'parse_failed'}
    print('SOURCE_CHECK', json.dumps({'source': name, **out}, ensure_ascii=True), flush=True)
    return out


def main():
    print('SOURCE_TIME', datetime.now(timezone.utc).isoformat())
    emit('niccs', forum)
    try:
        overview, ids = changes()
    except Exception as e:
        overview = {'status': str(e) if isinstance(e, Unavailable) else 'parse_failed', 'url': CR}
        ids = ['SP-261123']
    emit('3gpp', lambda: overview)
    for identifier in ids:
        emit(identifier, lambda: document(identifier))


if __name__ == '__main__':
    main()
