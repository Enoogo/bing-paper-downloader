import { $, detail, status } from './ui.js';
import { recall, remember } from './folders.js';

const choose = $('#choose');
const id = location.hash.slice(1);
const key = 'job:' + id;
const job = (await chrome.storage.session.get(key))[key];
const permission = { mode: 'readwrite' };

$('#cancel').addEventListener('click', () => window.close());
window.addEventListener('pagehide', () => { chrome.storage.session.remove(key); });

if (!job) {
  detail('任务已过期，请重新打开扩展。');
  status(choose, 'error', 'close', '关闭');
  choose.addEventListener('click', () => window.close());
} else {
  $('#name').textContent = job.name + '.jpg';
  $('#path').textContent = job.folder;
  let previous = await recall(job.folder).catch(() => null);
  choose.disabled = false;
  choose.addEventListener('click', async () => {
    detail();
    status(choose, 'busy', 'refresh', '授权中');
    try {
      let handle = previous;
      if (handle && await handle.requestPermission(permission).catch(() => 'denied') !== 'granted') {
        previous = null;
        throw new Error('未获得写入权限，请点击重试并重新选择文件夹。');
      }
      if (!handle) {
        handle = await window.showDirectoryPicker({
          ...permission, id: 'bing-wallpapers', startIn: 'pictures'
        });
      }
      await remember(job.folder, handle);
      previous = handle;
      status(choose, 'busy', 'refresh', '下载中');
      const result = await chrome.runtime.sendMessage({ type: 'resume', id });
      if (result.error) throw new Error(result.error);
      status(choose, 'ok', 'check', '已保存');
      choose.disabled = true;
      setTimeout(() => window.close(), 1200);
    } catch (error) {
      if (error.name === 'AbortError') {
        status(choose, 'ready', 'folder_open', '选择文件夹并下载');
      } else {
        detail(error.name === 'Error' ? error.message : '请重新选择文件夹并允许写入。');
        status(choose, 'error', 'refresh', '重试');
      }
    }
  });
}
