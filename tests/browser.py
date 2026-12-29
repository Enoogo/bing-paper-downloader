"""Headless, isolated extension integration test. No user's tabs or browser profile are used."""
import base64
import hashlib
import io
import json
import os
from pathlib import Path
import re
import tempfile
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / '.work'
WORK.mkdir(exist_ok=True)
EXT = Path(os.environ.get('BPD_TEST_EXTENSION', ROOT)).resolve()
CHANNEL = os.environ.get('BPD_BROWSER', 'msedge')
ORIGIN = json.loads((ROOT / 'windows/host.json').read_text())['allowed_origins'][0]
TITLE = 'View from Pico de la Zarza, Fuerteventura, Spain'
ID = 'OBTQ.BTD455BC060F6947DC0AF4D8F781676B8BD1B19030EFE274D38EB598D91128EBA3'
FOLDER = r'D:\Files(D)\Pictures(D)\必应壁纸'
SAMPLE = WORK / 'reference.jpg'
if SAMPLE.exists():
    data = SAMPLE.read_bytes()
else:
    buffer = io.BytesIO()
    Image.new('RGB', (3840, 2160), '#6741a5').save(buffer, 'JPEG')
    data = buffer.getvalue()


def fixture():
    if (WORK / 'spotlight.html').exists():
        # Test saved markup with scripts disabled. The repository never bundles Bing HTML.
        return re.sub(r'<script\b.*?</script>', '', (WORK / 'spotlight.html').read_text(encoding='utf8'),
                      flags=re.I | re.S)
    return f'''<meta charset="utf-8"><div id="bcg-img-url" style="background-image:url(/th?id={ID}&amp;rs=2&amp;c=1)"></div>
      <img src="/th?id=OBTQ.OTHER" width="160" height="80">
      <a href="/search?q={TITLE}&amp;form=SLVEXB"><div id="heading-url">{TITLE}</div></a>'''


def handle(route):
    url = route.request.url
    if url.startswith('https://www.bing.com/spotlight'):
        route.fulfill(content_type='text/html', body=fixture())
    elif url.startswith('https://www.bing.com/th?id=' + ID):
        route.fulfill(content_type='image/jpeg', body=data)
    elif url == 'https://www.bing.com/':
        route.fulfill(content_type='text/html', body='''<div class="musCardCont"><a class="title">Bohol, Philippines</a></div>
            <a class="downloadLink" href="/th?id=OHR.BoholHills_EN-US7945485029_1920x1200.jpg"></a>''')
    elif url.startswith('chrome-extension:'):
        route.continue_()
    else:
        route.abort()


def screenshot(page, name):
    page.evaluate('document.fonts.ready')
    page.locator('body').screenshot(path=WORK / (name + '.png'), animations='disabled')


def panel():
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    target.bring_to_front()
    page.goto(ORIGIN + 'popup.html')
    page.wait_for_selector('#download:not([disabled])')
    return page


with tempfile.TemporaryDirectory(dir=WORK) as profile, sync_playwright() as pw:
    context = pw.chromium.launch_persistent_context(
        profile, headless=True, channel=CHANNEL, viewport={'width': 1050, 'height': 780},
        device_scale_factor=3, color_scheme='light',
        args=['--disable-extensions-except=' + str(EXT), '--load-extension=' + str(EXT),
              '--no-first-run', '--disable-background-networking', '--disable-lcd-text'])
    try:
        errors = []
        context.set_default_timeout(9000)
        context.route('**/*', handle)
        target = context.pages[0]
        target.goto('https://www.bing.com/spotlight?spotlightid=DS_PicoDeLaZarza&carindeximg=0')
        if not context.service_workers:
            context.wait_for_event('serviceworker')
        worker = next(sw for sw in context.service_workers if sw.url.startswith(ORIGIN))
        print('Extension loaded in', CHANNEL, worker.url, flush=True)
        # Keep the tests away from any system-wide or per-user native host.
        worker.evaluate("""() => { chrome.runtime.sendNativeMessage = async () => null; }""")
        if not os.environ.get('BPD_LIVE'):
            # Extension worker requests are independent of page routing.
            worker.evaluate("""([url, b64]) => {
              self.fetch = async input => {
                if (input !== url) throw new Error('Unexpected image ' + input);
                const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
                return new Response(bytes, { headers: {'content-type': 'image/jpeg'} });
              };
            }""", ['https://www.bing.com/th?id=' + ID, base64.b64encode(data).decode()])
        popup = panel()
        assert popup.input_value('#name') == TITLE, (popup.locator('body').inner_text(),
                                                      popup.text_content('.detail'), errors)
        assert popup.input_value('#path') == FOLDER
        assert popup.locator('#main input:visible').count() == 2
        assert popup.locator('#name').evaluate('el => el.scrollWidth <= el.clientWidth')
        screenshot(popup, 'popup')
        popup.emulate_media(color_scheme='dark')
        screenshot(popup, 'dark')
        popup.emulate_media(color_scheme='light')
        popup.locator('#settings').click()
        screenshot(popup, 'settings')
        popup.locator('#preferences .info').click()
        screenshot(popup, 'about')
        popup.locator('#about .back').click()
        popup.fill('#destination', 'not a path')
        popup.locator('#preferences .primary').click()
        assert popup.get_attribute('#destination', 'aria-invalid') == 'true'
        popup.fill('#pattern', 'Trip - {title}')
        popup.fill('#destination', r'E:\Pictures\Test')
        popup.locator('#preferences .primary').click()
        assert popup.input_value('#name') == 'Trip - ' + TITLE
        assert popup.input_value('#path') == r'E:\Pictures\Test'
        popup.locator('#settings').click()
        popup.locator('#reset').click()
        popup.locator('#preferences .primary').click()
        assert popup.input_value('#path') == FOLDER
        # Exercise the picker and the real worker with an origin-private directory
        # in the disposable profile. No OS picker or Windows registration is needed.
        with context.expect_page() as choosing:
            popup.locator('#download').click()
        grant = choosing.value
        grant.on('pageerror', lambda error: errors.append(str(error)))
        grant.set_viewport_size({'width': 454, 'height': 365})
        grant.wait_for_selector('#choose:enabled')
        screenshot(grant, 'folder')
        grant.evaluate("""() => {
            window.showDirectoryPicker = async () => (await navigator.storage.getDirectory())
                .getDirectoryHandle('必应壁纸', {create:true});
        }""")
        grant.locator('#choose').click()
        grant.wait_for_selector('#choose[data-state=ok], #choose[data-state=error]')
        assert grant.get_attribute('#choose', 'data-state') == 'ok', grant.text_content('.detail')
        popup = panel()
        popup.locator('#download').click()
        popup.wait_for_selector('#download[data-state=ok], #download[data-state=error]')
        assert popup.get_attribute('#download', 'data-state') == 'ok', popup.text_content('.detail')
        files = popup.evaluate("""async () => {
          const folder = await (await navigator.storage.getDirectory()).getDirectoryHandle('必应壁纸');
          const result = {};
          for await (const [name, handle] of folder) {
            const bytes = await (await handle.getFile()).arrayBuffer();
            result[name] = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
          }
          return result;
        }""")
        assert set(files) == {TITLE + '.jpg', TITLE + ' (1).jpg'}, files.keys()
        assert all(bytes(digest) == hashlib.sha256(data).digest() for digest in files.values())
        popup.fill('#name', '自定义名称')
        popup.locator('#settings').click()
        popup.locator('#reset').click()
        popup.locator('#preferences .primary').click()
        assert popup.input_value('#name') == TITLE
        target.set_content("""<a href="/search?q=Port%20de%20S%C3%B3ller&amp;form=SLVEXB">Search with Bing</a>
            <div id="bcg-img-url" style="background-image:url(/th?id=OBTQ.DIFFERENT)"></div>""")
        assert panel().input_value('#name') == 'Port de Sóller'
        target.goto('https://www.bing.com/')
        assert panel().input_value('#name') == 'Bohol, Philippines'
        assert not errors, errors
        print('Passed: Spotlight, popup, settings, authorization, exact JPEG bytes, duplicate, home.')
    finally:
        context.close()
