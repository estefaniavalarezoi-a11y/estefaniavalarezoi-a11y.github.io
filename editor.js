/* =========================================================
   MODO EDICIÓN de Estef
   - Dentro del Estudio: lo controla el Estudio (guarda solo).
   - Abierto en tu compu sin el Estudio: botón "Editar página".
   - En la web publicada: no aparece nada.
   ========================================================= */
(() => {
  const qs = new URLSearchParams(location.search);
  const inStudio = qs.has('estudio') && window.parent !== window;
  const local = location.protocol === 'file:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!local || qs.has('ver')) return;

  const TEXT = 'h1,h2,h3,h4,p,li,.track span,.note,.btn,.tag,.stat b,.stat span,.results b,.results span,.folder strong,.folder .hand,.gpa,.logo,nav ul a,footer,.hire span';
  const MOVE = '.star,.phone,.tel,.note,.polaroid img,.proj-head img,.contact .wrap > img,.intro-grid .tools,.key img,.hire,.shot,.gallery img';

  let editing = false, dirty = false, fileHandle = null;
  const notify = () => { if (inStudio) parent.__estudio?.changed(); else markDirty(); };

  const css = document.createElement('style');
  css.dataset.editorUi = '';
  css.textContent = `
    #ed-bar{position:fixed;left:18px;bottom:18px;z-index:9999;display:flex;gap:8px;align-items:center;font:600 14px/1.2 'Lexend',system-ui,sans-serif;background:#fff;color:#740639;border:2px solid #740639;border-radius:16px;padding:8px;box-shadow:0 10px 30px rgba(0,0,0,.2);max-width:calc(100vw - 110px);flex-wrap:wrap}
    #ed-bar button{font:inherit;border:0;border-radius:10px;padding:9px 14px;cursor:pointer;background:#ece4d1;color:#740639}
    #ed-bar button.main{background:#740639;color:#ece4d1}
    #ed-bar .hint{font-weight:500;font-size:12.5px;padding:0 6px;max-width:330px}
    #ed-bar .saved{color:#1d8a4a}
    body.ed [contenteditable]{outline:1.5px dashed rgba(116,6,57,.35);outline-offset:3px;border-radius:4px;cursor:text}
    body.ed [contenteditable]:focus{outline:2px solid #ffd60a;background:rgba(255,255,255,.08)}
    body.ed .ed-move{cursor:grab;outline:2px dashed #2e7cf6;outline-offset:4px}
    body.ed .ed-move:hover{outline-style:solid}
    body.ed .ed-dragging{cursor:grabbing;opacity:.85}
    body.ed .ed-picking{outline:4px solid #ffd60a!important;outline-offset:4px}
    body.ed .reveal{opacity:1!important;transform:none!important}
    body.ed .track{animation-play-state:paused}
    body.ed .wa-float{display:none}
    #ed-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:9999;background:#740639;color:#ece4d1;font:600 14px 'Lexend',sans-serif;padding:12px 20px;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.25);max-width:90vw;text-align:center}
  `;
  document.head.appendChild(css);

  const bar = document.createElement('div');
  bar.id = 'ed-bar'; bar.dataset.editorUi = '';
  if (!inStudio) document.body.appendChild(bar);

  function toast(msg, ms = 3500) {
    document.getElementById('ed-toast')?.remove();
    const t = document.createElement('div');
    t.id = 'ed-toast'; t.dataset.editorUi = ''; t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }

  function render() {
    if (inStudio) return;
    if (!editing) {
      bar.innerHTML = `<button class="main" id="ed-on">✏️ Editar página</button>`;
      bar.querySelector('#ed-on').onclick = start;
      return;
    }
    bar.innerHTML = `
      <button class="main" id="ed-save">💾 Guardar</button>
      <button id="ed-off">Salir</button>
      <span class="hint">Clic en un texto para cambiarlo · Arrastra lo que tiene borde azul para moverlo · Doble clic en una foto para cambiarla</span>
      ${window.showSaveFilePicker ? '' : '<span class="hint" style="color:#c0242c">⚠️ Aquí "Guardar" descarga el archivo. Para editar cómodo, abre el Estudio (doble clic en "Abrir estudio" en tu carpeta portfolio).</span>'}
      <span class="hint ${dirty ? '' : 'saved'}" id="ed-state">${dirty ? '● Cambios sin guardar' : '✓ Todo guardado'}</span>`;
    bar.querySelector('#ed-save').onclick = save;
    bar.querySelector('#ed-off').onclick = stop;
  }

  function markDirty() { if (!dirty) { dirty = true; render(); } }

  function start() {
    editing = true;
    document.body.classList.add('ed');
    document.querySelectorAll('.reveal').forEach(e => e.classList.add('in'));
    document.querySelectorAll(TEXT).forEach(el => { el.contentEditable = 'true'; el.spellcheck = false; });
    document.querySelectorAll(MOVE).forEach(el => el.classList.add('ed-move'));
    render();
  }

  function stop() {
    if (dirty && !confirm('Tienes cambios sin guardar. ¿Salir igual? (Se quedan en pantalla, pero no en el archivo.)')) return;
    editing = false;
    document.body.classList.remove('ed');
    document.querySelectorAll('[contenteditable]').forEach(el => el.removeAttribute('contenteditable'));
    document.querySelectorAll('.ed-move').forEach(el => el.classList.remove('ed-move'));
    render();
  }

  document.addEventListener('click', e => {
    if (editing && e.target.closest('a') && !e.target.closest('[data-editor-ui]')) e.preventDefault();
  }, true);
  document.addEventListener('input', () => { if (editing) notify(); });
  document.addEventListener('paste', e => {
    if (!editing || !e.target.closest('[contenteditable]')) return;
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

  // ---------- Mover ----------
  let drag = null;
  document.addEventListener('pointerdown', e => {
    if (!editing) return;
    const el = e.target.closest('.ed-move');
    if (!el) return;
    const isText = el.hasAttribute('contenteditable');
    const [tx, ty] = (el.style.translate || '0px 0px').split(' ').map(v => parseFloat(v) || 0);
    drag = { el, x0: e.clientX, y0: e.clientY, tx, ty, moved: false, isText };
    if (!isText) e.preventDefault();
  });
  document.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) { drag.moved = true; drag.el.classList.add('ed-dragging'); getSelection().removeAllRanges(); }
    e.preventDefault();
    drag.el.style.translate = `${Math.round(drag.tx + dx)}px ${Math.round(drag.ty + dy)}px`;
  });
  document.addEventListener('pointerup', () => {
    if (!drag) return;
    if (drag.moved) { drag.el.classList.remove('ed-dragging'); notify(); if (drag.isText) drag.el.blur(); }
    drag = null;
  });

  // ---------- Fotos ----------
  document.addEventListener('dblclick', e => {
    if (!editing) return;
    const img = e.target.closest('img');
    if (!img) return;
    if (inStudio) {
      document.querySelectorAll('.ed-picking').forEach(n => n.classList.remove('ed-picking'));
      img.classList.add('ed-picking');
      parent.__estudio?.pickPhoto(img);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = () => {
      const f = input.files[0]; if (!f) return;
      img.src = 'img/' + f.name; notify();
      toast(`Foto cambiada a "${f.name}". Importante: esa foto tiene que estar dentro de la carpeta portfolio/img.`, 6000);
    };
    input.click();
  });

  // ---------- HTML limpio para guardar ----------
  function cleanHTML() {
    const root = document.documentElement.cloneNode(true);
    root.querySelectorAll('[data-editor-ui]').forEach(n => n.remove());
    root.querySelectorAll('[contenteditable]').forEach(n => { n.removeAttribute('contenteditable'); n.removeAttribute('spellcheck'); });
    root.querySelectorAll('.ed-move,.ed-dragging,.ed-picking').forEach(n => n.classList.remove('ed-move', 'ed-dragging', 'ed-picking'));
    root.querySelector('body').classList.remove('ed');
    root.querySelectorAll('.reveal.in').forEach(n => n.classList.remove('in'));
    root.querySelector('#nav')?.classList.remove('solid');
    root.querySelectorAll('[class=""]').forEach(n => n.removeAttribute('class'));
    root.querySelectorAll('[data-count]').forEach(n => {
      const m = n.textContent.trim().match(/^(\D*)([\d.,]+)(.*)$/);
      if (!m) { delete n.dataset.count; return; }
      n.dataset.count = m[2].replace(/[.,]/g, '');
      if (m[1]) n.dataset.prefix = m[1]; else delete n.dataset.prefix;
      if (m[3]) n.dataset.suffix = m[3]; else delete n.dataset.suffix;
    });
    const track = root.querySelector('.track');
    if (track) {
      const spans = [...track.querySelectorAll('span')];
      const n = spans.length / 4;
      if (Number.isInteger(n)) spans.forEach((s, i) => { s.textContent = spans[i % n].textContent; });
    }
    root.querySelectorAll('.js-wa,.js-mail').forEach(a => a.removeAttribute('href'));
    root.querySelectorAll('.js-mail-text').forEach(a => a.textContent = '');
    const y = root.querySelector('#y'); if (y) y.textContent = '';
    return '<!DOCTYPE html>\n' + root.outerHTML + '\n';
  }

  async function save() {
    const html = cleanHTML();
    try {
      if (window.showSaveFilePicker) {
        if (!fileHandle) {
          toast('Elige el archivo index.html de tu carpeta portfolio y dale a Guardar / Reemplazar.', 6000);
          fileHandle = await showSaveFilePicker({ suggestedName: 'index.html', types: [{ description: 'Página web', accept: { 'text/html': ['.html'] } }] });
        }
        const w = await fileHandle.createWritable();
        await w.write(html); await w.close();
        dirty = false; render();
        toast('✓ Guardado. Tus cambios ya están en index.html');
        return;
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.warn(err);
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    a.download = 'index.html';
    a.click();
    dirty = false; render();
    toast('Se descargó un index.html nuevo en Descargas. Muévelo a tu carpeta portfolio y reemplaza el anterior.', 8000);
  }

  window.addEventListener('beforeunload', e => { if (!inStudio && dirty) { e.preventDefault(); e.returnValue = ''; } });

  window.__ed = { cleanHTML, start, toast, notify };
  if (inStudio) start(); else render();
})();
