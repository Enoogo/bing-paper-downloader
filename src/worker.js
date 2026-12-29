import { cleanName, normalizeFolder } from './names.js';
import { recall, writeToFolder } from './folders.js';
import { fetchWallpaper, sourcesFor } from './wallpaper.js';

const HOST = 'com.enoogo.bing_paper_downloader';
const sendNative = body => chrome.runtime.sendNativeMessage(HOST, body);

async function chooseFolder(job) {
  const id = crypto.randomUUID();
  const key = 'job:' + id;
  await chrome.storage.session.set({ [key]: { ...job, created: Date.now() } });
  try {
    await chrome.windows.create({
      url: chrome.runtime.getURL('folder.html#' + id),
      type: 'popup', width: 484, height: 366, focused: true
    });
    return { choosing: true };
  } catch (error) {
    await chrome.storage.session.remove(key);
    throw error;
  }
}

async function writeNative(folder, name, blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunks = [];
  for (let start = 0; start < bytes.length; start += 32768) {
    chunks.push(String.fromCharCode(...bytes.subarray(start, start + 32768)));
  }
  const result = await sendNative({ op: 'write', folder, name, data: btoa(chunks.join('')) });
  if (!result?.saved) throw new Error('无法写入指定文件夹，请检查路径和写入权限。');
  return result.saved;
}

async function save(job, authorized = false) {
  const name = cleanName(job.name);
  const folder = normalizeFolder(job.folder);
  if (!name) throw new Error('请输入文件名。');
  sourcesFor(job.url);

  // Only probe on an explicit download. No native service needs to stay running.
  const native = !authorized && await sendNative({ op: 'ping' }).catch(() => null);
  const handle = native?.ready ? null : await recall(folder);
  const permission = handle && await handle.queryPermission({ mode: 'readwrite' }).catch(() => 'denied');
  if (!native?.ready && permission !== 'granted') {
    if (authorized) throw new Error('文件夹未授权，请重新选择。');
    return chooseFolder({ name, folder, url: job.url });
  }

  const blob = await fetchWallpaper(job.url);
  const saved = await navigator.locks.request('save-wallpaper', () => native?.ready
    ? writeNative(folder, name, blob)
    : writeToFolder(handle, name, blob));
  return { saved, bytes: blob.size };
}

async function dispatch(message, sender) {
  if (sender.id !== chrome.runtime.id) throw new Error('来源无效。');
  if (message.type === 'save' && sender.url === chrome.runtime.getURL('popup.html')) {
    return save(message);
  }
  if (message.type === 'resume' && sender.url === chrome.runtime.getURL('folder.html#' + message.id)) {
    const key = 'job:' + message.id;
    const job = (await chrome.storage.session.get(key))[key];
    if (!job || Date.now() - job.created > 30 * 60 * 1000) throw new Error('下载已过期，请重新打开扩展。');
    const result = await save(job, true);
    await chrome.storage.session.remove(key);
    return result;
  }
  throw new Error('请求无效。');
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  dispatch(message, sender).then(reply).catch(error => {
    const detail = error.name === 'Error' ? error.message : '写入失败，请检查文件夹授权与可用空间。';
    reply({ error: detail });
  });
  return true;
});
