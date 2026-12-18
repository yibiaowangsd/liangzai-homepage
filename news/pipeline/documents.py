"""Read public meeting documents locally. Never unpack remote paths or run macros."""
import io
import os
import re
import resource
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

from public_http import MIB, Unavailable

WORD = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def convert(args, data, suffix):
    def limits():
        resource.setrlimit(resource.RLIMIT_AS, (512*MIB, 512*MIB))
        resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
        resource.setrlimit(resource.RLIMIT_FSIZE, (8*MIB, 8*MIB))

    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp) / ('source' + suffix)
        path.write_bytes(data)
        try:
            with (Path(tmp)/'result').open('wb') as out:
                subprocess.run([*args, str(path), *(['-'] if args[0] == 'pdftotext' else [])], stdin=subprocess.DEVNULL, stdout=out,
                               stderr=subprocess.DEVNULL, check=True, timeout=12, cwd=tmp,
                               env={'PATH': os.defpath, 'HOME': tmp, 'LANG': 'C.UTF-8'},
                               preexec_fn=limits)
            return (Path(tmp)/'result').read_bytes()
        except FileNotFoundError:
            raise Unavailable('converter_missing') from None
        except (OSError, subprocess.SubprocessError):
            raise Unavailable('conversion_failed') from None


def docx(xml):
    if b'<!DOCTYPE' in xml.upper() or b'<!ENTITY' in xml.upper() or b'\0' in xml:
        raise Unavailable('unsupported_xml')
    root = ET.fromstring(xml)
    # The current text includes insertions, never Word's deleted run text.
    return '\n'.join(''.join(t.text or '' for t in p.iter(WORD+'t'))
                     for p in root.iter(WORD+'p'))


def extract(data, name='document', *, budget=None, depth=0):
    """Yield one record per document. Mark unsupported/partial reads explicitly."""
    if budget is None:
        budget = {'bytes': 48*MIB, 'entries': 100}
    if len(data) > 20*MIB or depth > 3:
        raise Unavailable('document_limit')
    if data.startswith(b'%PDF'):
        result = convert(['pdftotext', '-enc', 'UTF-8', '-layout'], data, '.pdf')
        yield name, result.decode('utf-8', 'replace')
    elif data.startswith(b'\xd0\xcf\x11\xe0'):
        yield name, convert(['antiword', '-m', 'UTF-8.txt'], data, '.doc').decode('utf-8', 'replace')
    elif data.startswith(b'PK'):
        with zipfile.ZipFile(io.BytesIO(data)) as archive:
            infos = archive.infolist()
            if len(infos) > 500:
                raise Unavailable('archive_limit')
            if 'word/document.xml' in archive.namelist():
                infos = [archive.getinfo('word/document.xml')]
            for entry in infos:
                if entry.is_dir():
                    continue
                budget['entries'] -= 1
                budget['bytes'] -= entry.file_size
                if (budget['entries'] < 0 or budget['bytes'] < 0 or entry.file_size > 20*MIB
                        or entry.flag_bits & 1 or entry.file_size > 300 * max(entry.compress_size, 1)):
                    raise Unavailable('archive_limit')
                if entry.filename == 'word/document.xml':
                    yield name, docx(archive.read(entry))
                elif re.search(r'\.(docx?|pdf|zip)$', entry.filename, re.I):
                    label = re.sub(r'[^a-zA-Z0-9_. -]', '_', entry.filename.split('/')[-1])[:120]
                    yield from extract(archive.read(entry), label, budget=budget, depth=depth+1)
                else:
                    yield 'unsupported_member', ''
    else:
        raise Unavailable('unsupported_format')


if __name__ == '__main__':
    for filename in sys.argv[1:]:
        with open(filename, 'rb') as stream:
            for label, text in extract(stream.read(20*MIB+1), Path(filename).name):
                print('---', label, '---')
                print(text or '[no readable text]')
