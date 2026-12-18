import io
import gzip
import socket
import unittest
import zipfile
from unittest.mock import patch

import collect
from documents import extract
from public_http import decode_content, clean_url, get, public_ips, Resource, Unavailable


def archive(name, data):
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, 'w') as z:
        z.writestr(name, data)
    return stream.getvalue()


def page(body):
    return Resource(collect.FORUM, 'text/html', body.encode())


class Acquisition(unittest.TestCase):
    def test_forum(self):
        link = collect.FORUM + 'thread/XYZ123/'
        resource = page(f'<a href="{link}">Round1: <b>Aigis-Sig+</b></a>'
                        f'<a href="{link}">1</a><a href="https://external.test/">None</a>')
        with patch.object(collect, 'get', return_value=resource):
            result = collect.forum()
            self.assertEqual(result['count'], 1)
            self.assertIn('Aigis-Sig+', result['threads'][0][1])
        with patch.object(collect, 'get', return_value=page('<html></html>')), patch.object(collect, 'render', return_value=''):
            self.assertEqual(collect.forum()['status'], 'no_threads')

    def test_dynamic_forum_and_download_bridge(self):
        link = collect.FORUM + 'thread/XYZ/'
        with patch.object(collect, 'get', return_value=page('')), patch.object(collect, 'render', return_value=f'<a href="{link}">Aigis</a>'):
            self.assertEqual(collect.forum()['method'], 'rendered')
        bridge = page('<a href="https://www.3gpp.org/ftp/TSG/Docs/SP-261123.zip">Download</a>')
        self.assertEqual(collect.archive_link(bridge, 'SP-261123'), 'https://www.3gpp.org/ftp/TSG/Docs/SP-261123.zip')
        self.assertIsNone(collect.archive_link(bridge, 'SP-261124'))
        with patch.object(collect, 'get', return_value=page('TSGS_114_Boston_2026-12')):
            self.assertTrue(collect.meeting_link(114, 'SP-261123').endswith('TSGS_114_Boston_2026-12/Docs/SP-261123.zip'))

    def test_change_requests(self):
        html = '<tr><td>33.210</td><td>0105</td><td>1</td><td><a href="a"> SP-261123</a> approved</td></tr>'
        with patch.object(collect, 'get', return_value=page(html*2)):
            overview, ids = collect.changes()
            self.assertTrue(overview['records'][0][-1])
            self.assertEqual(ids, ['SP-261123'])

    def test_nested_word(self):
        xml = ('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
               '<w:p><w:r><w:t>TLS</w:t><w:delText>old</w:delText></w:r></w:p></w:document>')
        package = archive('../../cr.docx', archive('word/document.xml', xml))
        self.assertEqual(list(extract(package)), [('cr.docx', 'TLS')])
        with patch.object(collect, 'get', return_value=Resource('', '', package)):
            self.assertEqual(collect.document('SP-261123')['documents'][0]['mentions'], ['TLS'])
        with self.assertRaises(Unavailable):
            list(extract(package, budget={'bytes': 4, 'entries': 4}))

    def test_static_limits(self):
        self.assertEqual(list(extract(archive('file.exe', b'ignored'))), [('unsupported_member', '')])
        with self.assertRaises(Unavailable):
            list(extract(archive('word/document.xml', b'<!DOCTYPE doc>')))
        with self.assertRaises(Unavailable):
            list(extract(b'<html>not a zip</html>'))

    def test_http_boundaries(self):
        for url in ['file:///abc', 'http://a', 'https://a:8443/', 'https://user@a/']:
            with self.assertRaises(Unavailable):
                clean_url(url)
        with self.assertRaises(Unavailable):
            get('https://other.test/', hosts=['3gpp.org'])
        with patch.object(socket, 'getaddrinfo', return_value=[(0, 0, 0, '', ('127.0.0.1',443))]):
            with self.assertRaises(Unavailable):
                public_ips('example.org')
        self.assertIn('%E4', clean_url('https://example.org/中文'))

    def test_compressed_resources(self):
        payload = gzip.compress(b'abcd'*500)
        self.assertEqual(decode_content(payload, 'gzip', 2048), b'abcd'*500)
        with self.assertRaisesRegex(Unavailable, 'too_large'):
            decode_content(payload, 'gzip', 100)
        with self.assertRaisesRegex(Unavailable, 'bad_encoding'):
            decode_content(payload[:-2], 'gzip', 2048)

    def test_recheck_redirect(self):
        with patch('public_http.PublicHTTPS') as conn:
            reply = conn.return_value.getresponse.return_value
            reply.status = 302
            reply.getheader.return_value = 'https://unrelated.test/'
            with self.assertRaisesRegex(Unavailable, 'off_site'):
                get('https://www.3gpp.org/', hosts=['3gpp.org'])
            self.assertEqual(conn.call_count, 1)


if __name__ == '__main__':
    unittest.main()
