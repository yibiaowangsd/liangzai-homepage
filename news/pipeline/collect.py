"""Before the editorial run, produce public leads only. No publishing credentials."""
import hashlib
import json
import re
from datetime import datetime, timezone
from html.parser import HTMLParser
from urllib.parse import urljoin, urlsplit

from documents import extract
from render import render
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


def forum_links(page_url, html):
    threads = {}
    for href, title in Index(html).links:
        link = urlsplit(urljoin(page_url, href))
        if (link.hostname == 'list.niccs.org.cn' and '/thread/' in link.path
                and re.fullmatch(r'/archives/list/pkcforum(?:@|%40)list\.niccs\.org\.cn/thread/[A-Za-z0-9_-]+/', link.path)):
            # Only link IDs and candidate labels. No message content or author data.
            label = re.sub(r'[^A-Za-z0-9+_.: \u4e00-\u9fff-]', '', title)[:96]
            if label and len(label) > len(threads.get(link.path, '')):
                threads[link.path] = label
    return threads


def forum():
    page = get(FORUM, hosts=['list.niccs.org.cn'])
    threads = forum_links(page.url, page.text())
    method = 'html'
    if not threads:
        method = 'rendered'
        threads = forum_links(page.url, render(page.url))
    return {'status': 'index' if threads else 'no_threads', 'method': method, 'url': FORUM,
            'count': len(threads), 'threads': list(threads.items())[:240]}


def archive_link(page, identifier):
    # Portal sometimes returns an HTML download interstitial instead of the ZIP.
    pattern = r'(?i)(?:https://(?:www\.)?3gpp\.org)?/ftp/[^"<>\s\047]+/' + re.escape(identifier) + r'\.zip\b'
    match = re.search(pattern, page.text().replace(r'\/', '/'))
    if match:
        return urljoin('https://www.3gpp.org/', match.group())
    return None


def meeting_link(number, identifier):
    base = 'https://www.3gpp.org/ftp/tsg_sa/TSG_SA/'
    listing = get(base, hosts=['3gpp.org'], limit=5*MIB)
    pattern = r'(?i)\bTSGS_' + str(number) + r'(?:_[a-zA-Z0-9_.%-]+)?\b'
    match = re.search(pattern, listing.text())
    if match:
        return base + match.group() + '/Docs/' + identifier + '.zip'
    return None


def document(identifier, meeting=None):
    url = 'https://portal.3gpp.org/ngppapp/DownloadTDoc.aspx?contributionUid=' + identifier
    data = get(url, hosts=['3gpp.org'], seconds=22, limit=20*MIB)
    if data.mime in ('text/html', 'application/xhtml+xml') and not data.data.startswith(b'PK'):
        url = archive_link(data, identifier)
        if not url and meeting:
            url = meeting_link(meeting, identifier)
        if not url:
            raise Unavailable('no_download_link')
        data = get(url, hosts=['3gpp.org'], seconds=22, limit=20*MIB)
    docs, status = [], 'text_extracted'
    try:
        for name, text in extract(data.data, identifier):
            if not text.strip():
                status = 'partial'
            docs.append({'name': name, 'characters': len(text.strip()),
                         'sha256': hashlib.sha256(text.encode()).hexdigest(),
                         'mentions': sorted({m.group().upper() for m in TOPIC.finditer(text)})})
    except Exception as e:
        status = str(e) if isinstance(e, Unavailable) else 'parse_failed'
    return {'url': url, 'mime': data.mime, 'status': status if docs or status != 'text_extracted' else 'empty',
            'documents': docs[:25], 'count': len(docs)}


def changes():
    page = get(CR, hosts=['3gpp.org'], limit=5*MIB)
    index = Index(page.text())
    if not any(re.fullmatch(r'SP-\d{6,8}', title) for _, title in index.links):
        index = Index(render(page.url))
    identifiers = list(dict.fromkeys(t for _, t in index.links if re.fullmatch(r'SP-\d{6,8}', t)))
    records = []
    for row in index.rows:
        number = re.search(r'\b(\d{2}\.\d{3})\s+(\d{4})\s+(\d+|-)\b', row)
        tdoc = re.search(r'\bSP-\d{6,8}\b', row)
        if number and tdoc and tdoc.group() in identifiers:
            records.append([*number.groups(), tdoc.group(), bool(re.search(r'\bapproved\b', row, re.I))])
    meetings = {}
    for row in index.rows:
        pair = re.search(r'\b(SP-\d{6,8})\b.*?\bSA\s*#(\d{2,4})\b', row)
        if pair:
            meetings[pair[1]] = int(pair[2])
    selected = sorted(set(identifiers), reverse=True)[:3] or ['SP-261123']
    result = {'url': CR, 'status': 'index' if records else 'no_rows', 'records': records[:50], 'meetings': {key: meetings.get(key) for key in selected}}
    return result, selected


def emit(name, read):
    try:
        out = read()
    except Exception as e:
        out = {'status': str(e) if isinstance(e, Unavailable) else 'parse_failed'}
    threads = out.pop('threads', [])
    for start in range(0, len(threads), 12):
        print('SOURCE_THREADS', json.dumps(threads[start:start+12], ensure_ascii=True), flush=True)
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
        meeting = overview.get('meetings', {}).get(identifier)
        emit(identifier, lambda: document(identifier, meeting or (114 if identifier == 'SP-261123' else None)))


if __name__ == '__main__':
    main()
