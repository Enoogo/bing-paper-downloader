import { DEFAULTS, cleanName, formatName, normalizeFolder } from './names.js';
import { inspectPage, sourcesFor } from './wallpaper.js';
import { forget, recall } from './folders.js';
import { $, detail, status, switchTo } from './ui.js';

const main = $('#main');
const preferences = $('#preferences');
const name = $('#name');
const path = $('#path');
const pattern = $('#pattern');
const destination = $('#destination');
const download = $('#download');
let picture;
let config = await chrome.storage.local.get(DEFAULTS);
let resetTimer;
let restoreName = false;

function idle() {
  clearTimeout(resetTimer);
  status(download, 'ready', 'download', '下载壁纸');
}

function fail(message, input) {
  detail(message);
  if (input) {
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    if (input.form === preferences) return;
  }
  status(download, 'error', 'refresh', '重试');
}

async function readPage() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!/^https:\/\/(?:[\w-]+\.)*bing\.com\//i.test(tab?.url)) return null;
  const [frame] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: inspectPage });
  const result = frame?.result;
  if (!result || !cleanName(result.title)) return null;
  sourcesFor(result.url);
  return result;
}

async function scan() {
  detail();
  picture = await readPage().catch(() => null);
  if (!picture) {
    fail('未识别到当前壁纸。请在 Bing Spotlight 或必应首页打开图片后重试。');
    return;
  }
  if (!name.value) name.value = formatName(config.pattern, picture.title);
  idle();
}

for (const input of document.querySelectorAll('input')) {
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    if (picture) detail();
    if (input.form === main && picture && !download.disabled) idle();
  });
}

main.addEventListener('submit', async event => {
  event.preventDefault();
  if (download.disabled) return;
  if (!picture) return scan();
  clearTimeout(resetTimer);
  const base = cleanName(name.value);
  if (!base) return fail('请输入文件名。', name);
  try {
    path.value = normalizeFolder(path.value);
  } catch (error) {
    return fail(error.message, path);
  }
  name.value = base;
  detail();
  status(download, 'busy', 'refresh', '下载中');
  name.readOnly = path.readOnly = $('#settings').disabled = true;
  try {
    if (config.folder !== path.value) {
      await chrome.storage.local.set({ folder: path.value });
      config.folder = path.value;
    }
    const result = await chrome.runtime.sendMessage({
      type: 'save', name: base, folder: path.value, url: picture.url
    });
    if (result.error) return fail(result.error);
    if (result.choosing) return window.close();
    status(download, 'ok', 'check', '已保存');
    resetTimer = setTimeout(idle, 2400);
  } catch {
    fail('下载未完成，请重新打开扩展后重试。');
  } finally {
    name.readOnly = path.readOnly = $('#settings').disabled = false;
  }
});

$('#settings').addEventListener('click', async () => {
  restoreName = false;
  pattern.value = config.pattern;
  destination.value = path.value;
  pattern.removeAttribute('aria-invalid');
  destination.removeAttribute('aria-invalid');
  switchTo(preferences, $('#preferences .back'));
  $('#forget').hidden = !await recall(config.folder).catch(() => null);
});
$('#preferences .back').addEventListener('click', () => {
  if (picture && download.dataset.state !== 'error') detail();
  switchTo(main, $('#settings'));
});
$('#reset').addEventListener('click', () => {
  restoreName = true;
  pattern.value = DEFAULTS.pattern;
  destination.value = DEFAULTS.folder;
  for (const input of [pattern, destination]) input.removeAttribute('aria-invalid');
  detail();
});
$('#forget').addEventListener('click', async () => {
  await forget();
  $('#forget').hidden = true;
});

preferences.addEventListener('submit', async event => {
  event.preventDefault();
  const next = { pattern: pattern.value.trim() || DEFAULTS.pattern };
  try {
    next.folder = normalizeFolder(destination.value);
  } catch (error) {
    return fail(error.message, destination);
  }
  const formatted = formatName(next.pattern, picture?.title || 'Bing');
  if (!formatted) return fail('请输入文件名或使用 {title}。', pattern);
  await chrome.storage.local.set(next);
  if (picture && (restoreName || next.pattern !== config.pattern || !name.value)) name.value = formatted;
  config = next;
  path.value = config.folder;
  for (const input of [name, path]) input.removeAttribute('aria-invalid');
  if (picture) { detail(); idle(); }
  switchTo(main, $('#settings'));
});

path.value = config.folder;
await scan();
