// chrome.scripting.executeScript serializes this function by itself.
export function inspectPage() {
  const page = new URL(location.href);
  const query = (url, key) => {
    try { return new URL(url, page).searchParams.get(key); } catch { return null; }
  };
  const heading = document.querySelector('#heading-url, #btsl-heading-text .heading-url');
  const link = heading?.closest('a[href]') || document.querySelector('a[href*="form=SLVEXB" i]');
  const spotlight = !!link || !!heading || /\/spotlight\/?$/i.test(page.pathname);
  const hero = document.querySelector('#bcg-img-url');
  const home = document.querySelector('#bgImgProgLoad, #bgImg, .img_cont .img');
  if (!spotlight && !hero && !home && page.pathname !== '/') return null;

  const text = element => element?.textContent?.trim();
  const caption = document.querySelector('.musCardCont .title, #vs_cont a.title, #sh_cp, .img_credits');
  let title = spotlight
    ? text(heading) || (link && query(link.href, 'q')) || page.searchParams.get('q')
    : (text(caption) || caption?.title || document.querySelector('meta[property="og:title"]')?.content)
      ?.replace(/\s*[(（]©.*$/u, '').trim();
  if (!title && spotlight) title = document.title.replace(/ - (Search|搜索|Bing).*$/i, '');
  if (!title) return null;

  // Prefer the current foreground selection. The other slides can already
  // be in the HTTP cache and often have the exact same dimensions.
  const candidates = [];
  function add(raw, score) {
    if (!raw) return;
    try {
      const url = new URL(raw, page);
      const id = url.searchParams.get('id');
      if (/(^|\.)bing\.com$/i.test(url.hostname) && /^\/th\/?$/i.test(url.pathname)
          && /^(OBTQ|OHR)\./i.test(id)) {
        candidates.push({ url: url.href, id, score });
      }
    } catch { /* Ignore malformed source attributes. */ }
  }
  function scan(element, score) {
    if (!element) return;
    const background = getComputedStyle(element).backgroundImage;
    for (const match of background.matchAll(/url\(["']?([^"')]+)["']?\)/g)) add(match[1], score);
    add(element.currentSrc || element.src, score);
    for (const attr of ['data-src', 'data-url', 'data-ultra-definition-src', 'data-imgurl']) {
      add(element.getAttribute(attr), score - 1);
    }
  }
  scan(hero, 100);
  if (!spotlight) {
    scan(home, 95);
    add(document.querySelector('a.downloadLink[href*="OHR."]')?.href, 85);
  }
  if (!candidates.length) {
    for (const element of document.querySelectorAll('img, [style*="background" i], .media-container, .img, body')) {
      const rect = element.getBoundingClientRect();
      const width = Math.min(innerWidth, rect.right) - Math.max(0, rect.left);
      const height = Math.min(innerHeight, rect.bottom) - Math.max(0, rect.top);
      if (width < innerWidth * 0.5 || height < innerHeight * 0.4) continue;
      const style = getComputedStyle(element);
      if (style.visibility !== 'hidden' && style.opacity !== '0') {
        scan(element, 50 + 20 * width * height / (innerWidth * innerHeight));
      }
    }
  }
  if (!candidates.length && !spotlight) add(document.querySelector('meta[property="og:image"]')?.content, 40);
  if (!candidates.length && spotlight) {
    const index = Number(page.searchParams.get('carindeximg') || 0);
    for (const script of document.scripts) {
      const array = script.textContent.match(/"FullScreenUrls"\s*:\s*(\[[^\]]+\])/);
      if (array) {
        try { add(JSON.parse(array[1])[index], 30); } catch { /* No executable page code. */ }
      }
    }
  }
  if (!candidates.length) {
    for (const resource of performance.getEntriesByType('resource')) {
      if (['img', 'css', 'link'].includes(resource.initiatorType)) add(resource.name, 10);
    }
    // Never guess between different pictures from the network log.
    if (new Set(candidates.map(c => c.id)).size !== 1) return null;
  }
  const selected = candidates.sort((a, b) => b.score - a.score)[0];
  return { title, url: selected.url };
}

export function sourcesFor(raw) {
  const url = new URL(raw);
  const id = url.searchParams.get('id') || '';
  if (url.protocol !== 'https:' || url.port || url.username || url.password ||
      !/(^|\.)bing\.com$/i.test(url.hostname) || !/^\/th\/?$/i.test(url.pathname) ||
      !/^(?:OBTQ|OHR)\.[\w.-]{3,220}$/i.test(id)) throw new Error('无效的必应图片地址。');

  const root = url.origin + '/th?id=';
  const sources = [];
  if (/^OHR\./i.test(id)) {
    const stem = id.replace(/_(?:UHD|tmb|\d+x\d+)(?:\.(?:jpg|webp))?$/i, '');
    sources.push(root + stem + '_UHD.jpg', root + stem + '_3840x2160.jpg');
  }
  // OBTQ has a full-size JPEG at the bare ID. rs, c, w and h can
  // considerably reduce its quality even when it still says 3840 × 2160.
  sources.push(root + id);
  if (/^OBTQ\./i.test(id)) sources.push(root + id + '&rs=2&c=1');
  return [...new Set(sources)];
}

export async function fetchWallpaper(raw) {
  let wrongSize = false;
  for (const source of sourcesFor(raw)) {
    try {
      const response = await fetch(source, {
        credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12000)
      });
      if (!response.ok || !/^image\/jpeg\b/i.test(response.headers.get('Content-Type'))) continue;
      const blob = await response.blob();
      if (blob.size > 16 * 1024 * 1024) continue;
      const image = await createImageBitmap(blob);
      const valid = image.width === 3840 && image.height === 2160;
      image.close();
      if (valid) return blob;
      wrongSize = true;
    } catch { /* Try only variants of this image. */ }
  }
  throw new Error(wrongSize ? '当前图片没有 3840 × 2160 原图。' : '无法读取必应原图，请检查网络后重试。');
}
