import base64
import io
import unittest
from unittest.mock import patch

from PIL import Image
import covers
from public_http import Resource, Unavailable


def story(**extra):
    return {'slug': 'news-1', 'category': 'pqc', 'source_url': 'https://press.test/news/1', **extra}


def page(html):
    return Resource('https://press.test/news/1', 'text/html', html.encode())


def picture(w=800, h=450):
    buf = io.BytesIO()
    Image.new('RGB', (w,h), 'navy').save(buf, 'PNG')
    return Resource('https://images.test/art.png', 'image/png', buf.getvalue())


def resolve(data):
    return covers.resolve(data, covers.time.monotonic()+20)


class Covers(unittest.TestCase):
    def test_metadata_priority(self):
        parser = covers.Artwork('''<article><img data-src="/figure.webp"></article>
        <meta content="img.png?x=1&amp;y=2" property="og:image">
        <meta name="twitter:image:src" content="//images.test/t.jpg">
        <script type="application/ld+json">{"@graph":[{"@type":"Organization","image":"no.jpg"},
        {"@type":"NewsArticle","image":[{"url":"/cover.jpeg"}]}]}</script>
        <link rel="image_src" href="old.jpg">''', 'https://press.test/news/1')
        actual = list(parser.candidates())
        self.assertEqual([k for k,_ in actual], list(covers.ORDER))
        self.assertEqual(actual[0][1], 'https://press.test/news/img.png?x=1&y=2')
        self.assertEqual(actual[1][1], 'https://images.test/t.jpg')

    def test_metadata_malformed_and_resize(self):
        html = '''<img src="/unrelated.png"><script type="application/ld+json">{broken}</script>
        <main><img src="logo.png"><figure><img srcset="/tiny.png 200w, /wide.png 1200w"></figure></main>'''
        with patch.object(covers, 'get', side_effect=[page(html), picture()]):
            self.assertEqual(resolve(story())[:2], ('https://press.test/wide.png','article'))

    def test_bad_image_then_second_candidate(self):
        html = '''<meta property="og:image" content="/small.png">
        <script type="application/ld+json">{"@type":"TechArticle","image":"/feature.jpg"}</script>'''
        with patch.object(covers, 'get', side_effect=[page(html), picture(1,1), picture()]):
            url, method, errors, _ = resolve(story())
            self.assertEqual((url,method), ('https://press.test/feature.jpg', 'json_ld'))
            self.assertIn('image_dimensions', errors)

    def test_non_fatal(self):
        for fault in ('http_403', 'http_429', 'timeout'):
            with patch.object(covers, 'get', side_effect=Unavailable(fault)):
                self.assertEqual(resolve(story()), (covers.DEFAULT['pqc'], 'fallback', [fault], None))
        with patch.object(covers, 'get', return_value=page('<img src="/side.png">')):
            self.assertEqual(resolve(story())[2], ['no_usable_tag'])

    def test_pdf_and_explicit_and_flash(self):
        with patch.object(covers, 'get', return_value=Resource('', 'application/pdf', b'%PDF-mock')), \
             patch.object(covers, 'thumbnail', return_value='example'):
            self.assertEqual(resolve(story())[1:], ('pdf', [], 'example'))
        with patch.object(covers, 'get') as read:
            self.assertEqual(resolve(story(cover_image='https://images.test/a.jpg'))[1], 'provided')
            self.assertEqual(resolve(story(category='flash'))[1], 'flash')
            read.assert_not_called()

    def test_explicit_related_pdf_only(self):
        report = 'https://cdn.press.test/research/title.pdf'
        item = story(content=f'[技术报告]({report})')
        self.assertEqual(covers.report_link(item), report)
        self.assertIsNone(covers.report_link(story(content='[技术报告](https://other.test/title.pdf)')))
        self.assertIsNone(covers.report_link(story(content=f'[相关文章]({report})')))
        with patch.object(covers, 'get', side_effect=[Unavailable('http_403'), Resource(report, 'application/pdf', b'%PDF-')]), \
             patch.object(covers, 'thumbnail', return_value='abc'):
            self.assertEqual(resolve(item)[1:], ('cited_pdf', ['http_403'], 'abc'))

    def test_pdf_crop_and_size(self):
        image = Image.new('RGB', (750,1100), 'white')
        image.paste('black', (100,100,650,140))
        img = io.BytesIO()
        image.save(img, 'PNG')
        with patch.object(covers, 'convert', return_value=img.getvalue()):
            raw = base64.b64decode(covers.thumbnail(b'%PDF-test'))
        self.assertLessEqual(len(raw), covers.MAX_JPEG)
        self.assertEqual(Image.open(io.BytesIO(raw)).format, 'JPEG')

    def test_pdf_link(self):
        parser = covers.Artwork('<meta name="citation_pdf_url" content="https://arxiv.org/pdf/1234.56789">',
                                'https://arxiv.org/abs/1234.56789')
        self.assertEqual(covers.pdf_link(parser), 'https://arxiv.org/pdf/1234.56789')
        parser.base = 'https://unrelated.test/'
        self.assertIsNone(covers.pdf_link(parser))

    def test_only_cover_fields_change(self):
        data = {'date': '2026-12-18', 'items': [story(), story(slug='news-2',category='flash')]}
        with patch.object(covers, 'get', side_effect=Unavailable('http_403')):
            stats = covers.enrich(data)
        self.assertEqual((stats['illustrated'], stats['fallback'], stats['flash']), (1,1,1))
        data['items'][0].pop('cover_image')
        self.assertEqual(data['items'][0], story())


if __name__ == '__main__':
    unittest.main()
