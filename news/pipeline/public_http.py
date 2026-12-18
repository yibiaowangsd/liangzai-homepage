"""Bounded, credential-free reads of public HTTPS resources for Actions."""
import http.client
import ipaddress
import socket
import ssl
import time
from dataclasses import dataclass
from urllib.parse import quote, urljoin, urlsplit, urlunsplit

TLS = ssl.create_default_context()
MIB = 1024 * 1024


class Unavailable(Exception):
    """The message is a short, safe reason code, never remote response text."""


@dataclass
class Resource:
    url: str
    mime: str
    data: bytes
    charset: str = 'utf-8'

    def text(self):
        try:
            return self.data.decode(self.charset, 'replace')
        except (LookupError, UnicodeError):
            return self.data.decode('utf-8', 'replace')


def clean_url(url):
    if not isinstance(url, str) or len(url) > 2048 or any(c in url for c in '\r\n\t\\'):
        raise Unavailable('invalid_url')
    try:
        p = urlsplit(url)
        if p.scheme != 'https' or not p.hostname or p.username is not None or p.port not in (443, None):
            raise Unavailable('restricted_url')
        host = p.hostname.encode('idna').decode('ascii')
        if ':' in host:
            host = '[' + host + ']'
        path = quote(p.path or '/', safe="/:@!$&'()*+,;=-._~%")
        query = quote(p.query, safe="/?@!$&'()*+,;=:-._~%")
        result = urlunsplit(('https', host, path, query, ''))
        if len(result) > 2048:
            raise Unavailable('invalid_url')
        return result
    except ValueError:
        raise Unavailable('invalid_url') from None


def public_ips(host):
    addrs = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    ips = list(dict.fromkeys(a[4][0] for a in addrs))
    for value in ips:
        ip = ipaddress.ip_address(value)
        ip = getattr(ip, 'ipv4_mapped', None) or ip
        if not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_loopback:
            raise Unavailable('restricted_address')
    if not ips:
        raise Unavailable('dns')
    return sorted(ips, key=lambda ip: ':' in ip)


def remaining(deadline):
    seconds = deadline - time.monotonic()
    if seconds <= 0:
        raise Unavailable('timeout')
    return min(7, seconds)


class PublicHTTPS(http.client.HTTPSConnection):
    # Connect to the checked address, keeping hostname verification and SNI.
    def connect(self):
        ip = public_ips(self.host)[0]
        sock = socket.create_connection((ip, 443), self.timeout)
        self.sock = TLS.wrap_socket(sock, server_hostname=self.host)


def get(url, *, limit=2*MIB, seconds=14, hosts=None, prefix=False, accept='*/*'):
    deadline = time.monotonic() + seconds
    retry = True
    for _ in range(6):
        url = clean_url(url)
        p = urlsplit(url)
        if hosts and not any(p.hostname == h or p.hostname.endswith('.' + h) for h in hosts):
            raise Unavailable('off_site')
        connection = PublicHTTPS(p.hostname, timeout=remaining(deadline), context=TLS)
        try:
            connection.request('GET', p.path + ('?' + p.query if p.query else ''), headers={
                'User-Agent': 'LiangzaiNews/2.0 (+https://wangyibiao.com/news)',
                'Accept': accept, 'Accept-Encoding': 'identity', 'Connection': 'close',
            })
            response = connection.getresponse()
            if response.status in (301, 302, 303, 307, 308):
                location = response.getheader('Location')
                if not location:
                    raise Unavailable('bad_redirect')
                url = urljoin(url, location)
                continue
            if response.status in (502, 503, 504) and retry:
                retry = False
                time.sleep(0.6)
                continue
            if response.status != 200:
                raise Unavailable(f'http_{response.status}')
            if response.getheader('Content-Encoding', 'identity').lower() != 'identity':
                raise Unavailable('encoding')
            if not prefix and response.length and response.length > limit:
                raise Unavailable('too_large')
            data = bytearray()
            while len(data) <= limit:
                remaining(deadline)
                chunk = response.read1(min(65536, limit+1-len(data)))
                if not chunk:
                    break
                data.extend(chunk)
            if len(data) > limit and not prefix:
                raise Unavailable('too_large')
            if not data:
                raise Unavailable('empty')
            return Resource(url, response.headers.get_content_type(), bytes(data[:limit]),
                            response.headers.get_content_charset() or 'utf-8')
        except socket.gaierror:
            raise Unavailable('dns') from None
        except ssl.SSLError:
            raise Unavailable('tls') from None
        except (TimeoutError, ConnectionError, http.client.RemoteDisconnected):
            if not retry:
                raise Unavailable('timeout_or_disconnect') from None
            retry = False
        except (OSError, http.client.HTTPException, ValueError):
            raise Unavailable('transport') from None
        finally:
            connection.close()
    raise Unavailable('redirect_limit')
