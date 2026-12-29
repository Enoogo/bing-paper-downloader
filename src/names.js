export const DEFAULTS = {
  folder: String.raw`D:\Files(D)\Pictures(D)\必应壁纸`,
  pattern: '{title}'
};

const DEVICE = /^(?:con|prn|aux|nul|conin\$|conout\$|com[1-9¹²³]|lpt[1-9¹²³])(?:\s*\.|$)/i;
const INVALID = /[<>:"/\\|?*\x00-\x1f]/;

// Keep spaces, punctuation and accents in the displayed title. Never let a page
// supply a directory, drive, device name or alternate data stream.
export function cleanName(value) {
  let name = String(value || '').normalize('NFC').replace(/\s+/g, ' ')
    .replace(/[<>:"/\\|?*\x00-\x1f\u202a-\u202e\u2066-\u2069]/g, '_')
    .trim().replace(/[ .]+$/, '').replace(/\.jpe?g$/i, '');
  name = name.slice(0, 180).replace(/[\uD800-\uDBFF]$/, '').replace(/[ .]+$/, '');
  return DEVICE.test(name) ? '_' + name : name;
}

export function formatName(pattern, title, now = new Date()) {
  const pad = number => String(number).padStart(2, '0');
  const date = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())].join('-');
  return cleanName(pattern.replace(/\{title\}|\{date\}/g, token => token === '{title}' ? title : date));
}

export function normalizeFolder(input) {
  const path = input.trim().replaceAll('/', '\\').replace(/\\+$/, '');
  const parts = path.slice(3).split('\\');
  if (!/^[a-z]:\\./i.test(path) || parts.some(part =>
    !part || INVALID.test(part) || /[. ]$/.test(part) || DEVICE.test(part))) {
    throw new Error('请输入有效的本地文件夹路径。');
  }
  return path[0].toUpperCase() + path.slice(1);
}

export function numbered(name, index) {
  return name + (index ? ' (' + index + ')' : '') + '.jpg';
}
