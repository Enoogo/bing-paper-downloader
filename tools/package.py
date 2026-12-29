"""Create the unpacked Edge distribution with a small explicit allowlist."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

root = Path(__file__).resolve().parents[1]
out = root / 'dist'
out.mkdir(exist_ok=True)
version = json.loads((root / 'manifest.json').read_text(encoding='utf8'))['version']
package = out / f'bing-paper-downloader-{version}-edge.zip'

paths = ['manifest.json', 'popup.html', 'folder.html', 'INSTALL.txt',
         'windows/Host.cs', 'windows/host.json', 'windows/Install.cmd', 'windows/Uninstall.cmd']
for pattern in ['assets/icon*.png', 'assets/*.ttf', 'assets/*.txt', 'src/*.js', 'src/*.css']:
    paths.extend(p.relative_to(root).as_posix() for p in root.glob(pattern) if p.is_file())

with ZipFile(package, 'w') as archive:
    for path in sorted(paths):
        data = (root / path).read_bytes()
        if path.endswith(('.js', '.json', '.css', '.html', '.txt', '.cs', '.cmd')):
            data = data.replace(b'\r\n', b'\n')
            if path.endswith(('.cmd', 'INSTALL.txt')):
                data = data.replace(b'\n', b'\r\n')
        archive.writestr(ZipInfo(path), data, compress_type=ZIP_DEFLATED, compresslevel=9)

with ZipFile(package) as archive:
    assert archive.testzip() is None
    manifest = json.loads(archive.read('manifest.json'))
    assert manifest['action']['default_popup'] in paths
    assert manifest['background']['service_worker'] in paths
    assert all(icon in paths for icon in manifest['icons'].values())
    assert 'assets/symbols.ttf' in paths
    assert all(not p.startswith(('.', '/')) and '..' not in p for p in archive.namelist())
digest = hashlib.sha256(package.read_bytes()).hexdigest()
print(package.name, package.stat().st_size, 'bytes', len(paths), 'files')
print('SHA-256', digest)
