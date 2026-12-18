"""Optional JS rendering for fixed public source indexes in the read-only job."""
import shutil
import time
from urllib.parse import urlsplit

from public_http import get, Unavailable

ALLOWED = {
    'list.niccs.org.cn': ('/archives/list/', 'a[href*="/thread/"]'),
    'portal.3gpp.org': ('/ChangeRequests.aspx', 'a[href*="SP-"]'),
}


def render(url):
    host = urlsplit(url).hostname
    config = ALLOWED.get(host)
    if not config or not urlsplit(url).path.startswith(config[0]):
        raise Unavailable('not_renderable')
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        raise Unavailable('renderer_missing') from None
    chrome = shutil.which('google-chrome') or shutil.which('chromium')
    if not chrome:
        raise Unavailable('renderer_missing')
    deadline = time.monotonic() + 32
    remaining = 45

    def serve(route):
        nonlocal remaining
        req = route.request
        remaining -= 1
        if (req.method != 'GET' or req.resource_type not in ('document', 'script', 'xhr', 'fetch')
                or urlsplit(req.url).hostname != host or remaining < 0 or time.monotonic() >= deadline):
            return route.abort()
        try:
            result = get(req.url, hosts=[host], seconds=6)
            return route.fulfill(status=200, body=result.data, content_type=result.mime)
        except Exception:
            return route.abort()

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=chrome, headless=True)
            context = browser.new_context(service_workers='block', accept_downloads=False)
            context.route('**/*', serve)
            context.route_web_socket('**/*', lambda ws: ws.close())
            page = context.new_page()
            page.goto(url, wait_until='domcontentloaded', timeout=30000)
            try:
                page.locator(config[1]).first.wait_for(state='attached', timeout=9000)
            except Exception:
                pass
            html = page.content()
            browser.close()
            return html
    except Exception:
        raise Unavailable('render_failed') from None
