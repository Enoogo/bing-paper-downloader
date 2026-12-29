import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DEFAULTS, cleanName, formatName, normalizeFolder } from '../src/names.js';
import { fetchWallpaper, sourcesFor } from '../src/wallpaper.js';
import { remember, writeToFolder } from '../src/folders.js';

const title = 'View from Pico de la Zarza, Fuerteventura, Spain';
const photo = 'https://www.bing.com/th?id=OBTQ.BTD455BC060F6947DC0AF4D8F781676B8BD1B19030EFE274D38EB598D91128EBA3';

test('the unpacked extension and Windows host agree on the origin', () => {
  const manifest = JSON.parse(readFileSync('manifest.json'));
  const host = JSON.parse(readFileSync('windows/host.json'));
  const id = createHash('sha256').update(Buffer.from(manifest.key, 'base64'))
    .digest('hex').slice(0, 32).replace(/./g, digit => String.fromCharCode(97 + parseInt(digit, 16)));
  assert.deepEqual(host.allowed_origins, ['chrome-extension://' + id + '/']);
  assert.ok(readFileSync('windows/Host.cs', 'utf8').includes(host.allowed_origins[0]));
  for (const [size, icon] of Object.entries(manifest.icons)) {
    const png = readFileSync(icon);
    assert.equal(png.readUInt32BE(16), +size);
    assert.equal(png.readUInt32BE(20), +size);
  }
});

test('preserves complete location names and uses local dates', () => {
  assert.equal(formatName(DEFAULTS.pattern, title), title);
  assert.equal(formatName('{date} - {title}', ' Sóller ', new Date(2026, 1, 3)), '2026-02-03 - Sóller');
  assert.equal(cleanName('A: B?/<C>*.jpeg'), 'A_ B___C__');
  assert.equal(cleanName('CON.jpg'), '_CON');
  assert.equal(cleanName('...'), '');
  assert.equal(cleanName('a'.repeat(179) + '🌊').length, 179);
});

test('Windows folder validation, no UNC, back references, or devices', () => {
  assert.equal(normalizeFolder('d:/Files(D)/Pictures(D)/必应壁纸/'), DEFAULTS.folder);
  for (const path of ['D:', 'E:/', '../x', 'D:/X/../test', '//server/pictures', 'C:/NUL', 'D:/a:.', 'D:/ .']) {
    assert.throws(() => normalizeFolder(path));
  }
  assert.throws(() => remember(DEFAULTS.folder, { name: 'other' }), /不符/);
});

test('original Spotlight JPEG precedes the compressed background, without any unknown parameters', () => {
  assert.deepEqual(sourcesFor(photo + '&rs=2&c=1&w=500&h=250'), [photo, photo + '&rs=2&c=1']);
  assert.equal(sourcesFor('https://cn.bing.com/th?id=OHR.A_CN123_1920x1080.webp')[0],
    'https://cn.bing.com/th?id=OHR.A_CN123_UHD.jpg');
  assert.equal(sourcesFor('https://www.bing.com/th?id=OHR.A_CN123_tmb.jpg')[0],
    'https://www.bing.com/th?id=OHR.A_CN123_UHD.jpg');
  for (const bad of ['https://notbing.com/th?id=OBTQ.test', 'https://www.bing.com/img?id=OHR.abc',
    'http://www.bing.com/th?id=OBTQ.test', 'https://www.bing.com/th?id=OBTQ.test%26w=500']) {
    assert.throws(() => sourcesFor(bad));
  }
});

test('rejects HTML, non-4K and wrong-aspect images without resampling', async t => {
  const old = { fetch: globalThis.fetch, createImageBitmap: globalThis.createImageBitmap };
  t.after(() => Object.assign(globalThis, old));
  let dimensions = [1920, 1080];
  globalThis.fetch = async () => new Response('sample', { headers: { 'content-type': 'image/jpeg' } });
  globalThis.createImageBitmap = async () => ({ width: dimensions[0], height: dimensions[1], close() {} });
  await assert.rejects(fetchWallpaper(photo), /3840/);
  dimensions = [2160, 3840];
  await assert.rejects(fetchWallpaper(photo), /3840/);
  dimensions = [3840, 2160];
  assert.equal(await (await fetchWallpaper(photo)).text(), 'sample');
  globalThis.fetch = async () => new Response('<html>');
  await assert.rejects(fetchWallpaper(photo), /无法读取/);
});

test('a same-named file and a conflicting directory are both preserved', async () => {
  let contents;
  const folder = {
    async getFileHandle(name, options) {
      if (name === title + '.jpg') return {};
      if (name === title + ' (1).jpg') throw new DOMException('directory', 'TypeMismatchError');
      if (!options?.create) throw new DOMException('missing', 'NotFoundError');
      return { async createWritable() { return { async write(b) { contents = b; }, async close() {} }; } };
    }
  };
  assert.equal(await writeToFolder(folder, title, 'jpeg'), title + ' (2).jpg');
  assert.equal(contents, 'jpeg');
});
