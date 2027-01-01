(function () {
  'use strict';

  var root = document.getElementById('materials-admin');
  if (!root) return;

  var IGNORED_DIRS = { '.git': 1, 'node_modules': 1, '__macosx': 1, '.venv': 1, 'venv': 1, '__pycache__': 1 };
  var IGNORED_FILES = { '.ds_store': 1, 'thumbs.db': 1, 'desktop.ini': 1 };

  var statusEl = document.getElementById('materials-status');
  var pdfInput = document.getElementById('mat-pdf-input');
  var pdfInfo = document.getElementById('mat-pdf-info');
  var pdfRemoveBtn = document.getElementById('mat-pdf-remove');
  var pdfOpenLink = document.getElementById('mat-pdf-open');
  var starterFolderInput = document.getElementById('mat-starter-folder');
  var starterFilesInput = document.getElementById('mat-starter-files');
  var starterListEl = document.getElementById('mat-starter-list');
  var starterZipLink = document.getElementById('mat-starter-zip');
  var starterClearBtn = document.getElementById('mat-starter-clear');
  var toastEl = document.getElementById('toast');

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2600);
  }

  function setStatus(type, msg) {
    if (!statusEl) return;
    if (!msg) { statusEl.innerHTML = ''; return; }
    statusEl.innerHTML = '<div class="notice ' + esc(type) + '" role="status"><p>' + esc(msg) + '</p></div>';
  }

  function bytesToBase64(uint8) {
    var chunks = [];
    for (var i = 0; i < uint8.length; i += 0x8000) {
      chunks.push(String.fromCharCode.apply(null, uint8.subarray(i, i + 0x8000)));
    }
    return btoa(chunks.join(''));
  }

  function shouldIgnore(relPath) {
    var parts = String(relPath || '').replace(/\\/g, '/').split('/').filter(Boolean);
    if (!parts.length) return true;
    for (var i = 0; i < parts.length - 1; i++) {
      if (IGNORED_DIRS[parts[i].toLowerCase()]) return true;
    }
    var base = parts[parts.length - 1];
    var low = base.toLowerCase();
    if (IGNORED_FILES[low] || base.indexOf('~$') === 0 || /\.swp$/i.test(low)) return true;
    if (/^(?:\.env(?:\..+)?|.*\.(?:pem|key|p12|pfx|exe|dll|dmg|pkg|msi))$/i.test(base)) return true;
    return false;
  }

  function renderStarter(list) {
    if (starterZipLink) starterZipLink.hidden = !list.length;
    if (starterClearBtn) starterClearBtn.hidden = !list.length;
    if (!starterListEl) return;
    if (!list.length) {
      starterListEl.innerHTML = '<p class="muted small" style="margin:.5rem 0 0">Nenhum arquivo da pasta inicial enviado ainda.</p>';
      return;
    }
    starterListEl.innerHTML = '<ul class="file-list">' + list.map(function (f) {
      return '<li><span><code>' + esc(f.path) + '</code></span>' +
        '<span class="file-meta"><span class="muted small num">' + esc(f.size_fmt) + '</span>' +
        '<button type="button" class="btn quiet small" data-remove-starter="' + esc(f.path) + '">Remover</button></span></li>';
    }).join('') + '</ul>';
  }

  if (pdfInput) {
    pdfInput.addEventListener('change', function () {
      var f = pdfInput.files && pdfInput.files[0];
      pdfInput.value = '';
      if (!f) return;
      if (f.size > 15 * 1024 * 1024) {
        setStatus('error', 'O PDF passa do limite de 15 MB.');
        return;
      }
      setStatus('', 'Enviando PDF…');
      f.arrayBuffer().then(function (buf) {
        return fetch('/gestao/desafio/materiais/pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/pdf', 'X-File-Name': f.name },
          credentials: 'same-origin',
          body: buf,
        });
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (res) {
          if (!res.ok || res.j.error) { setStatus('error', res.j.error || 'Falha ao enviar PDF.'); return; }
          var p = res.j.pdf;
          if (pdfInfo) pdfInfo.innerHTML = '<span class="pill ok">PDF no portal</span> <code>' + esc(p.path) + '</code> <span class="muted small">(' + esc(p.size_fmt) + ')</span>';
          if (pdfOpenLink) pdfOpenLink.hidden = false;
          if (pdfRemoveBtn) pdfRemoveBtn.hidden = false;
          setStatus('ok', 'PDF do enunciado salvo no portal.');
          toast('PDF salvo');
        })
        .catch(function () { setStatus('error', 'Falha de conexão ao enviar o PDF.'); });
    });
  }

  if (pdfRemoveBtn) {
    pdfRemoveBtn.addEventListener('click', function () {
      if (!window.confirm('Remover o PDF enviado ao portal?')) return;
      fetch('/gestao/desafio/materiais/pdf/remover', { method: 'POST', credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function () {
          if (pdfInfo) pdfInfo.innerHTML = '<span class="muted small">Nenhum PDF enviado ao portal.</span>';
          if (pdfOpenLink) pdfOpenLink.hidden = true;
          if (pdfRemoveBtn) pdfRemoveBtn.hidden = true;
          setStatus('ok', 'PDF removido.');
          toast('PDF removido');
        });
    });
  }

  function uploadStarter(fileList, replaceAll) {
    var raw = Array.prototype.slice.call(fileList || []).map(function (f) {
      return { rel: String(f.webkitRelativePath || f.name).replace(/\\/g, '/').replace(/^\/+/, ''), file: f };
    }).filter(function (item) { return !shouldIgnore(item.rel); });

    if (!raw.length) {
      setStatus('warn', 'Nenhum arquivo válido encontrado.');
      return;
    }
    if (replaceAll) {
      var firstRoot = raw[0].rel.split('/')[0];
      var allSame = raw.every(function (c) { return c.rel.indexOf(firstRoot + '/') === 0; });
      if (allSame) raw.forEach(function (c) { c.rel = c.rel.slice(firstRoot.length + 1); });
    }

    setStatus('', 'Enviando ' + raw.length + (raw.length === 1 ? ' arquivo…' : ' arquivos…'));
    Promise.all(raw.map(function (item) {
      return item.file.arrayBuffer().then(function (buf) {
        return { path: item.rel, dataBase64: bytesToBase64(new Uint8Array(buf)) };
      });
    }))
      .then(function (files) {
        return fetch('/gestao/desafio/materiais/starter', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ files: files, replaceAll: replaceAll }),
        });
      })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || res.j.error) { setStatus('error', res.j.error || 'Falha ao enviar pasta inicial.'); return; }
        renderStarter(res.j.starter || []);
        setStatus('ok', 'Pasta inicial salva (' + (res.j.starter || []).length + ' arquivos).');
        toast('Pasta inicial salva');
      })
      .catch(function () { setStatus('error', 'Falha de conexão ao enviar a pasta inicial.'); });
  }

  if (starterFolderInput) {
    starterFolderInput.addEventListener('change', function () {
      uploadStarter(starterFolderInput.files, true);
      starterFolderInput.value = '';
    });
  }

  if (starterFilesInput) {
    starterFilesInput.addEventListener('change', function () {
      uploadStarter(starterFilesInput.files, false);
      starterFilesInput.value = '';
    });
  }

  function removeStarter(body) {
    fetch('/gestao/desafio/materiais/starter/remover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.error) { setStatus('error', j.error); return; }
        renderStarter(j.starter || []);
        toast('Removido');
      });
  }

  if (starterListEl) {
    starterListEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-remove-starter]');
      if (!btn) return;
      removeStarter({ path: btn.getAttribute('data-remove-starter') });
    });
  }

  if (starterClearBtn) {
    starterClearBtn.addEventListener('click', function () {
      if (!window.confirm('Remover todos os arquivos da pasta inicial?')) return;
      removeStarter({ clearAll: true });
    });
  }
})();
