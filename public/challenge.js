(function () {
  'use strict';

  var app = document.getElementById('challenge-upload');
  if (!app || app.dataset.open !== '1') return;

  var MAX_FILE_BYTES = 5 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 15 * 1024 * 1024;
  var MAX_FILES = 100;
  var IGNORED_DIRS = { '.git': 1, 'node_modules': 1, '__macosx': 1, '.venv': 1, 'venv': 1, '__pycache__': 1 };
  var IGNORED_FILES = { '.ds_store': 1, 'thumbs.db': 1, 'desktop.ini': 1 };

  var statusEl = document.getElementById('upload-status');
  var appListEl = document.getElementById('app-file-list');
  var clearAppBtn = document.getElementById('clear-app');
  var dropzone = document.getElementById('dropzone');
  var folderInput = document.getElementById('file-folder');
  var filesInput = document.getElementById('file-app');
  var problemInput = document.getElementById('file-problem');
  var decisionInput = document.getElementById('file-decision');
  var problemText = document.getElementById('text-problem');
  var decisionText = document.getElementById('text-decision');
  var submitBtn = document.getElementById('submit-btn');
  var missingBox = document.getElementById('missing-files-box');
  var liveInput = document.getElementById('live_url');
  var toastEl = document.getElementById('toast');

  var state = {
    files: [],
    summary: {
      count: 0,
      totalBytes: 0,
      totalFmt: '0 B',
      hasProblemBrief: false,
      hasDecisionLog: false,
      hasAppIndex: false,
      appCount: 0,
    },
  };

  try {
    var initial = JSON.parse(document.getElementById('challenge-files-data').textContent || '[]');
    state.files = initial;
    recomputeLocalSummary();
  } catch (e) {}

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function formatBytes(n) {
    var b = Number(n) || 0;
    if (b < 1024) return b + ' B';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1).replace('.', ',') + ' KB';
    return (b / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
  }

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove('on'); }, 2600);
  }

  function setStatus(type, msg, details) {
    if (!statusEl) return;
    if (!msg) { statusEl.innerHTML = ''; return; }
    var html = '<div class="notice ' + esc(type) + '" role="status"><p>' + esc(msg) + '</p>';
    if (details && details.length) {
      html += '<p class="small" style="margin-top:.35rem">' + esc(details.slice(0, 6).join(' · ')) + (details.length > 6 ? ' …' : '') + '</p>';
    }
    html += '</div>';
    statusEl.innerHTML = html;
  }

  function bytesToBase64(uint8) {
    var chunks = [];
    var step = 0x8000;
    for (var i = 0; i < uint8.length; i += step) {
      chunks.push(String.fromCharCode.apply(null, uint8.subarray(i, i + step)));
    }
    return btoa(chunks.join(''));
  }

  function textToBase64(str) {
    return bytesToBase64(new TextEncoder().encode(str));
  }

  function fileToBase64(file) {
    return file.arrayBuffer().then(function (buf) {
      return bytesToBase64(new Uint8Array(buf));
    });
  }

  function shouldIgnoreClient(relPath) {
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

  function recomputeLocalSummary() {
    var total = 0;
    var hasPB = false;
    var hasDL = false;
    var hasIdx = false;
    var appCount = 0;
    state.files.forEach(function (f) {
      total += Number(f.size_bytes || 0);
      if (f.path === 'PROBLEM_BRIEF.md' && f.size_bytes > 0) hasPB = true;
      if (f.path === 'DECISION_LOG.md' && f.size_bytes > 0) hasDL = true;
      if (f.path.indexOf('app/') === 0) {
        appCount++;
        if (f.path === 'app/index.html' && f.size_bytes > 0) hasIdx = true;
      }
    });
    state.summary = {
      count: state.files.length,
      totalBytes: total,
      totalFmt: formatBytes(total),
      hasProblemBrief: hasPB,
      hasDecisionLog: hasDL,
      hasAppIndex: hasIdx,
      appCount: appCount,
    };
  }

  function updatePill(id, ok, text) {
    var el = document.getElementById(id);
    if (!el) return;
    el.className = 'pill ' + (ok ? 'ok' : 'warn');
    el.textContent = text;
  }

  function renderState() {
    var pb = state.files.find(function (f) { return f.path === 'PROBLEM_BRIEF.md'; });
    var dl = state.files.find(function (f) { return f.path === 'DECISION_LOG.md'; });
    var appFiles = state.files.filter(function (f) { return f.path.indexOf('app/') === 0; });

    updatePill('pill-problem', !!(pb && pb.size_bytes > 0), pb ? 'Enviado · ' + (pb.size_fmt || formatBytes(pb.size_bytes)) : 'Pendente');
    updatePill('pill-decision', !!(dl && dl.size_bytes > 0), dl ? 'Enviado · ' + (dl.size_fmt || formatBytes(dl.size_bytes)) : 'Pendente');
    updatePill('pill-app', state.summary.hasAppIndex, state.summary.hasAppIndex
      ? appFiles.length + (appFiles.length === 1 ? ' arquivo · index.html ok' : ' arquivos · index.html ok')
      : appFiles.length ? appFiles.length + ' arquivo(s) · falta index.html' : 'Pendente');

    var dlProblem = document.getElementById('dl-problem');
    var dlDecision = document.getElementById('dl-decision');
    if (dlProblem) dlProblem.hidden = !pb;
    if (dlDecision) dlDecision.hidden = !dl;

    if (clearAppBtn) clearAppBtn.hidden = appFiles.length === 0;

    if (appListEl) {
      if (!appFiles.length) {
        appListEl.innerHTML = '<p class="muted small" style="margin:.5rem 0 0">Nenhum arquivo em <code>app/</code> ainda.</p>';
      } else {
        appListEl.innerHTML = '<ul class="file-list">' + appFiles.map(function (f) {
          var rel = f.path.slice(4);
          return '<li>' +
            '<a href="/desafio/arquivo?path=' + encodeURIComponent(f.path) + '" class="file-name"><code>app/' + esc(rel) + '</code></a>' +
            '<span class="file-meta"><span class="muted small num">' + esc(f.size_fmt || formatBytes(f.size_bytes)) + '</span>' +
            '<button type="button" class="btn quiet small" data-remove-path="' + esc(f.path) + '">Remover</button></span>' +
            '</li>';
        }).join('') + '</ul>' +
        '<p class="muted small" style="margin:.4rem 0 0">Total na entrega: ' + state.summary.count + (state.summary.count === 1 ? ' arquivo' : ' arquivos') + ' (' + esc(state.summary.totalFmt) + ' de 15 MB).</p>';
      }
    }

    var hasLive = !!(liveInput && liveInput.value.trim());
    var missing = [];
    if (!state.summary.hasProblemBrief) missing.push('PROBLEM_BRIEF.md');
    if (!state.summary.hasDecisionLog) missing.push('DECISION_LOG.md');
    if (!state.summary.hasAppIndex && !(state.summary.appCount > 0 && hasLive)) missing.push('app/index.html');

    if (missingBox) {
      if (missing.length) {
        missingBox.hidden = false;
        missingBox.innerHTML = '<p><strong>Antes de enviar, suba os arquivos que faltam:</strong> ' + missing.map(function (m) { return '<code>' + esc(m) + '</code>'; }).join(', ') + '.</p>';
      } else {
        missingBox.hidden = true;
        missingBox.innerHTML = '';
      }
    }
    if (submitBtn) submitBtn.disabled = missing.length > 0;
  }

  function postFiles(payload, renamed) {
    setStatus('', 'Enviando arquivos…');
    return fetch('/desafio/arquivos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(payload),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || res.j.error) {
          setStatus('error', res.j.error || 'Não consegui enviar os arquivos.');
          return null;
        }
        state.files = res.j.files || [];
        state.summary = res.j.summary || state.summary;
        renderState();
        var n = (res.j.saved || []).length;
        var msg = n === 1 ? 'Arquivo salvo: ' + res.j.saved[0] : n + ' arquivos salvos na entrega.';
        var notes = (renamed || []).slice();
        if (res.j.ignored && res.j.ignored.length) {
          setStatus('warn', msg + ' Alguns arquivos temporários foram ignorados:', notes.concat(res.j.ignored));
        } else if (notes.length) {
          setStatus('ok', msg + ' Nome padronizado automaticamente:', notes);
        } else {
          setStatus('ok', msg);
        }
        toast('Arquivos salvos');
        return res.j;
      })
      .catch(function () {
        setStatus('error', 'Falha de conexão ao enviar os arquivos. Tente de novo.');
        return null;
      });
  }

  function normalizeDocName(rel) {
    var base = String(rel || '');
    if (base.indexOf('/') !== -1) return null;
    if (/^problem_brief(?:[._\s-].+)?\.(?:md|txt)$/i.test(base)) return 'PROBLEM_BRIEF.md';
    if (/^decision_log(?:[._\s-].+)?\.(?:md|txt)$/i.test(base)) return 'DECISION_LOG.md';
    return null;
  }

  function normalizeAppRelPath(rel) {
    var clean = String(rel || '').replace(/^\/+/, '');
    if (clean.indexOf('/') === -1 && /^index(?:\s*\(\d+\)|[-_\s]\d+)?\.html?$/i.test(clean)) {
      return 'index.html';
    }
    return clean;
  }

  function normalizeBatch(entries, fromFolder) {
    // Detecta se o usuário selecionou a pasta do projeto inteiro (contendo PROBLEM_BRIEF.md, DECISION_LOG.md ou subpasta app/).
    var cleaned = [];
    var ignored = [];
    var renamed = [];

    entries.forEach(function (e) {
      var rel = String(e.relPath || e.file.name).replace(/\\/g, '/').replace(/^\/+/, '');
      if (shouldIgnoreClient(rel)) { ignored.push(rel); return; }
      cleaned.push({ rel: rel, file: e.file });
    });

    // Remove o nome da pasta raiz selecionada quando todos os itens compartilham o mesmo prefixo.
    if (fromFolder && cleaned.length) {
      var firstRoot = cleaned[0].rel.split('/')[0];
      var allUnderSameRoot = cleaned.every(function (c) { return c.rel.indexOf(firstRoot + '/') === 0; });
      if (allUnderSameRoot) {
        cleaned.forEach(function (c) { c.rel = c.rel.slice(firstRoot.length + 1); });
      }
    }

    var looksLikeProjectRoot = cleaned.some(function (c) {
      var low = c.rel.toLowerCase();
      return !!normalizeDocName(c.rel) || low.indexOf('app/') === 0;
    });

    var mapped = [];
    var hasAppFiles = false;
    cleaned.forEach(function (c) {
      var low = c.rel.toLowerCase();
      var docTarget = normalizeDocName(c.rel);
      if (docTarget) {
        if (c.rel !== docTarget) renamed.push(c.rel + ' → ' + docTarget);
        mapped.push({ path: docTarget, file: c.file });
      } else if (low.indexOf('app/') === 0) {
        var sub = normalizeAppRelPath(c.rel.slice(4));
        if (sub !== c.rel.slice(4)) renamed.push(c.rel + ' → app/' + sub);
        mapped.push({ path: 'app/' + sub, file: c.file });
        hasAppFiles = true;
      } else if (!looksLikeProjectRoot) {
        var appSub = normalizeAppRelPath(c.rel);
        if (appSub !== c.rel) renamed.push(c.rel + ' → app/' + appSub);
        mapped.push({ path: 'app/' + appSub, file: c.file });
        hasAppFiles = true;
      } else {
        ignored.push(c.rel);
      }
    });

    return { mapped: mapped, ignored: ignored, renamed: renamed, replaceApp: !!(fromFolder && hasAppFiles) };
  }

  function uploadFileEntries(entries, fromFolder) {
    var batch = normalizeBatch(entries, fromFolder);
    if (!batch.mapped.length) {
      setStatus('warn', 'Nenhum arquivo válido encontrado. Envie PROBLEM_BRIEF.md, DECISION_LOG.md ou arquivos do seu app (como index.html).');
      return;
    }
    if (batch.mapped.length > MAX_FILES) {
      setStatus('error', 'Foram encontrados ' + batch.mapped.length + ' arquivos. O limite é de ' + MAX_FILES + ' arquivos por entrega (evite enviar node_modules).');
      return;
    }
    var total = 0;
    for (var i = 0; i < batch.mapped.length; i++) {
      var f = batch.mapped[i].file;
      if (f.size > MAX_FILE_BYTES) {
        setStatus('error', batch.mapped[i].path + ' tem ' + formatBytes(f.size) + '. O limite por arquivo é 5 MB.');
        return;
      }
      total += f.size;
    }
    if (total > MAX_TOTAL_BYTES) {
      setStatus('error', 'O total selecionado (' + formatBytes(total) + ') passa do limite de 15 MB.');
      return;
    }

    setStatus('', 'Lendo ' + batch.mapped.length + (batch.mapped.length === 1 ? ' arquivo…' : ' arquivos…'));
    Promise.all(batch.mapped.map(function (item) {
      return fileToBase64(item.file).then(function (b64) {
        // Atualiza a caixa de texto local se PROBLEM_BRIEF.md ou DECISION_LOG.md vieram na pasta.
        if (item.path === 'PROBLEM_BRIEF.md' && problemText) item.file.text().then(function (t) { problemText.value = t; });
        if (item.path === 'DECISION_LOG.md' && decisionText) item.file.text().then(function (t) { decisionText.value = t; });
        return { path: item.path, dataBase64: b64 };
      });
    })).then(function (files) {
      return postFiles({ files: files, replaceApp: batch.replaceApp }, batch.renamed);
    });
  }

  function handleSingleDoc(input, targetPath, textarea) {
    if (!input) return;
    input.addEventListener('change', function () {
      var f = input.files && input.files[0];
      input.value = '';
      if (!f) return;
      if (f.size > MAX_FILE_BYTES) {
        setStatus('error', targetPath + ' passa do limite de 5 MB.');
        return;
      }
      Promise.all([fileToBase64(f), f.text()]).then(function (res) {
        if (textarea) textarea.value = res[1];
        return postFiles({ files: [{ path: targetPath, dataBase64: res[0] }] });
      });
    });
  }

  handleSingleDoc(problemInput, 'PROBLEM_BRIEF.md', problemText);
  handleSingleDoc(decisionInput, 'DECISION_LOG.md', decisionText);

  document.querySelectorAll('[data-save-doc]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var target = btn.getAttribute('data-save-doc');
      var ta = target === 'PROBLEM_BRIEF.md' ? problemText : decisionText;
      var text = ta ? ta.value : '';
      if (!text.trim()) {
        setStatus('warn', 'Escreva ou cole o conteúdo de ' + target + ' antes de salvar.');
        return;
      }
      postFiles({ files: [{ path: target, dataBase64: textToBase64(text) }] });
    });
  });

  var templates = {};
  try {
    var tplEl = document.getElementById('challenge-templates-data');
    if (tplEl) templates = JSON.parse(tplEl.textContent || '{}');
  } catch (e) {}

  document.querySelectorAll('[data-load-template]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var key = btn.getAttribute('data-load-template');
      var tpl = templates[key] || '';
      var ta = key === 'problemBrief' ? problemText : decisionText;
      if (!ta || !tpl) return;
      if (ta.value.trim() && !window.confirm('Substituir o texto atual pelo modelo em branco?')) return;
      ta.value = tpl;
      ta.focus();
      toast('Modelo carregado');
    });
  });

  if (folderInput) {
    folderInput.addEventListener('change', function () {
      var list = Array.prototype.slice.call(folderInput.files || []);
      folderInput.value = '';
      if (!list.length) return;
      uploadFileEntries(list.map(function (f) { return { relPath: f.webkitRelativePath || f.name, file: f }; }), true);
    });
  }

  if (filesInput) {
    filesInput.addEventListener('change', function () {
      var list = Array.prototype.slice.call(filesInput.files || []);
      filesInput.value = '';
      if (!list.length) return;
      uploadFileEntries(list.map(function (f) { return { relPath: f.name, file: f }; }), false);
    });
  }

  function readDirectoryEntry(entry, prefix) {
    return new Promise(function (resolve) {
      if (entry.isFile) {
        entry.file(function (file) { resolve([{ relPath: prefix + file.name, file: file }]); }, function () { resolve([]); });
        return;
      }
      if (entry.isDirectory) {
        if (IGNORED_DIRS[entry.name.toLowerCase()]) { resolve([]); return; }
        var reader = entry.createReader();
        var all = [];
        function nextBatch() {
          reader.readEntries(function (entries) {
            if (!entries.length) {
              Promise.all(all.map(function (child) { return readDirectoryEntry(child, prefix + entry.name + '/'); }))
                .then(function (nested) { resolve([].concat.apply([], nested)); });
              return;
            }
            all = all.concat(Array.prototype.slice.call(entries));
            nextBatch();
          }, function () { resolve([]); });
        }
        nextBatch();
        return;
      }
      resolve([]);
    });
  }

  if (dropzone) {
    ['dragenter', 'dragover'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.add('over');
      });
    });
    ['dragleave', 'drop'].forEach(function (ev) {
      dropzone.addEventListener(ev, function (e) {
        e.preventDefault();
        dropzone.classList.remove('over');
      });
    });
    dropzone.addEventListener('drop', function (e) {
      var items = e.dataTransfer && e.dataTransfer.items;
      if (items && items.length && items[0].webkitGetAsEntry) {
        var entries = [];
        var hasDir = false;
        for (var i = 0; i < items.length; i++) {
          var ent = items[i].webkitGetAsEntry();
          if (ent) {
            if (ent.isDirectory) hasDir = true;
            entries.push(ent);
          }
        }
        Promise.all(entries.map(function (ent) { return readDirectoryEntry(ent, ''); }))
          .then(function (nested) {
            uploadFileEntries([].concat.apply([], nested), hasDir && entries.length === 1);
          });
      } else if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        var list = Array.prototype.slice.call(e.dataTransfer.files);
        uploadFileEntries(list.map(function (f) { return { relPath: f.name, file: f }; }), false);
      }
    });
  }

  function removeFiles(body) {
    fetch('/desafio/arquivos/remover', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(body),
    })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok || res.j.error) { setStatus('error', res.j.error || 'Não consegui remover.'); return; }
        state.files = res.j.files || [];
        state.summary = res.j.summary || state.summary;
        renderState();
        toast('Arquivo removido');
      });
  }

  if (appListEl) {
    appListEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-remove-path]');
      if (!btn) return;
      removeFiles({ path: btn.getAttribute('data-remove-path') });
    });
  }

  if (clearAppBtn) {
    clearAppBtn.addEventListener('click', function () {
      if (!window.confirm('Remover todos os arquivos da pasta app/?')) return;
      removeFiles({ clearApp: true });
    });
  }

  if (liveInput) liveInput.addEventListener('input', renderState);

  renderState();
})();
