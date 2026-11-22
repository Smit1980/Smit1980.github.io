(() => {
  'use strict';
  const root = new URL('./', document.currentScript.src);
  const apiOrigin = 'https://ff-card-access.smitanin.chatgpt.site';
  const frame = document.querySelector('#application');
  const notice = document.querySelector('#portal-status');
  let generation = 0;
  const blobs = new Set();
  const entryURL = root.href;

  async function request(path, options = {}) {
    if (!/^\/api\/[a-zA-Z0-9/_.-]+$/.test(path) || path.includes('..')) throw new Error('Недопустимый маршрут.');
    const result = await fetch(apiOrigin + path, {...options, credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer'});
    if (result.headers.get('Content-Type')?.includes('application/json')) {
      const data = await result.json();
      return new Response(JSON.stringify(data), {status:result.status, headers:{'Content-Type':'application/json'}});
    }
    return result;
  }

  async function json(path) {
    const response = await request(path);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Материал недоступен.');
    return data;
  }

  function documentHTML(html, value, mainView, guideView = true) {
    const csp = `default-src 'none'; script-src 'self' 'nonce-${value}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' ${apiOrigin}; frame-src 'self' about:; base-uri 'self'; form-action 'none'; object-src 'none'`;
    const additions = `<meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="referrer" content="no-referrer"><base href="${root.href}"><script nonce="${value}" src="${new URL('frame-bridge.js',root).href}" data-main="${mainView}" data-protected="${guideView}"></script>`;
    return html.replace('<head>', '<head>' + additions)
      .replaceAll('href="/assets/', 'href="')
      .replaceAll('src="/assets/', 'src="')
      .replace('</head>', `${guideView ? '<link rel="stylesheet" href="theme.css">' : ''}</head>`);
  }

  async function calculator() {
    const data = await json('/api/public/calculator');
    return documentHTML(data.html, data.nonce, false, true);
  }

  async function image(path) {
    if (!/^png\/screens\/(?:0[1-9]|[1-7]\d|80)\.png$/.test(path)) throw new Error('Неверное изображение.');
    const turn = generation;
    const result = await request('/api/public/media/' + path);
    if (!result.ok) throw new Error('Не удалось открыть изображение.');
    const blob = await result.blob();
    if (turn !== generation) throw new Error('Страница закрыта.');
    const objectURL = URL.createObjectURL(blob);
    blobs.add(objectURL);
    return objectURL;
  }

  function clearBlobs() {
    for (const url of blobs) URL.revokeObjectURL(url);
    blobs.clear();
  }

  async function navigate() {
    const turn = ++generation;
    notice.textContent = 'Открываем материалы…';
    notice.hidden = false;
    frame.hidden = true;
    frame.srcdoc = '';
    clearBlobs();
    try {
      const data = await json('/api/public/guide');
      if (turn !== generation) return;
      frame.srcdoc = documentHTML(data.html, data.nonce, true, true);
      frame.hidden = false;
      notice.hidden = true;
      document.title = 'Карта банка Казахстана · инструкция';
    } catch (error) {
      if (turn !== generation) return;
      notice.textContent = error.message + ' Обновите страницу.';
    }
  }

  Object.defineProperty(window, 'FFPortal', {value:Object.freeze({request, navigate, image, calculator, entryURL}), writable:false});
  window.addEventListener('pagehide', clearBlobs);
  void navigate();
})();
