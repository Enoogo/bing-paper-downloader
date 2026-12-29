"""Test native messaging on Windows without installing the host or touching the registry."""
import base64
import io
import json
import os
from pathlib import Path
import struct
import subprocess
import tempfile
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = json.loads((ROOT / 'windows/host.json').read_text())['allowed_origins'][0]
TITLE = 'View from Pico de la Zarza, Fuerteventura, Spain'


def invoke(body, origin=ORIGIN):
    raw = json.dumps(body, ensure_ascii=False).encode()
    response = subprocess.run([exe, origin], input=struct.pack('<I', len(raw)) + raw, capture_output=True)
    if origin != ORIGIN:
        assert response.returncode and not response.stdout
        return
    length, = struct.unpack('<I', response.stdout[:4])
    assert length == len(response.stdout) - 4
    return json.loads(response.stdout[4:])


def jpeg(size):
    data = io.BytesIO()
    Image.new('RGB', size, '#6941a5').save(data, 'JPEG')
    return data.getvalue()


(ROOT / '.work').mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=ROOT / '.work') as temp:
    exe = Path(temp) / 'BingPaperHost.exe'
    csc = Path(os.environ['SystemRoot']) / 'Microsoft.NET/Framework/v4.0.30319/csc.exe'
    subprocess.run([csc, '/nologo', '/optimize+', '/codepage:65001', '/reference:System.Drawing.dll',
                    '/reference:System.Web.Extensions.dll', '/out:' + str(exe), ROOT / 'windows/Host.cs'], check=True)
    assert invoke({'op': 'ping'}) == {'ready': True}
    invoke({'op': 'ping'}, 'chrome-extension://other/')
    folder = Path(temp) / '必应壁纸'
    sample = ROOT / '.work/reference.jpg'
    data = sample.read_bytes() if sample.exists() else jpeg((3840, 2160))
    job = dict(op='write', name=TITLE, folder=str(folder), data=base64.b64encode(data).decode())
    for suffix in ('', ' (1)'):
        name = TITLE + suffix + '.jpg'
        assert invoke(job) == {'saved': name}
        assert (folder / name).read_bytes() == data
    assert 'error' in invoke(dict(job, data=base64.b64encode(jpeg((100, 100))).decode()))
    for bad in ('NUL', 'a:stream', '../escape', 'a\\b', 'test.'):
        assert 'error' in invoke(dict(job, name=bad))
    assert 'error' in invoke(dict(job, folder=str(folder / '..')))
    assert len(list(folder.iterdir())) == 2
    print('Native host OK: exact bytes, 4K, duplicate, Unicode, validation, origin.')
