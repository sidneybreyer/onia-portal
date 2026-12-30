'use strict';

const MAX_FILE_BYTES = 5 * 1024 * 1024;    // 5 MB por arquivo
const MAX_TOTAL_BYTES = 15 * 1024 * 1024;  // 15 MB no total por participante
const MAX_FILES = 100;                     // até 100 arquivos por entrega

const IGNORED_DIRS = new Set(['.git', 'node_modules', '__macosx', '.venv', 'venv', '__pycache__']);
const IGNORED_FILES = new Set(['.ds_store', 'thumbs.db', 'desktop.ini']);
const SECRET_OR_BIN_RE = /^(?:\.env(?:\..+)?|.*\.(?:pem|key|p12|pfx|exe|dll|dmg|pkg|msi))$/i;

// Normaliza e valida o caminho de um arquivo da entrega.
// Aceita apenas PROBLEM_BRIEF.md, DECISION_LOG.md e arquivos dentro de app/.
function cleanFilePath(rawPath) {
  let s = String(rawPath || '').replace(/\\/g, '/').trim();
  s = s.replace(/^\.\//, '').replace(/^\/+|\/+$/g, '');
  if (!s || s.length > 240 || /[\x00-\x1f\x7f]/.test(s)) {
    return { error: 'Nome de arquivo inválido.' };
  }
  const parts = s.split('/');
  if (parts.length > 8) return { error: `Pasta muito profunda: ${s}` };
  for (const part of parts) {
    if (!part || part === '.' || part === '..') return { error: `Caminho inválido: ${s}` };
  }

  for (let i = 0; i < parts.length - 1; i++) {
    if (IGNORED_DIRS.has(parts[i].toLowerCase())) {
      return { ignored: true, reason: 'pasta temporária ou de dependências' };
    }
  }
  const base = parts[parts.length - 1];
  const baseLower = base.toLowerCase();
  if (IGNORED_FILES.has(baseLower) || base.startsWith('~$') || baseLower.endsWith('.swp')) {
    return { ignored: true, reason: 'arquivo temporário do sistema' };
  }
  if (SECRET_OR_BIN_RE.test(base)) {
    return { ignored: true, reason: 'arquivo bloqueado por segurança (.env, chave ou executável)' };
  }

  if (parts.length === 1) {
    if (baseLower === 'problem_brief.md') return { path: 'PROBLEM_BRIEF.md' };
    if (baseLower === 'decision_log.md') return { path: 'DECISION_LOG.md' };
    return { error: `Na raiz só são aceitos PROBLEM_BRIEF.md e DECISION_LOG.md (recebido: ${base}).` };
  }

  if (parts[0].toLowerCase() !== 'app') {
    return { error: `Arquivos do aplicativo devem ficar dentro da pasta app/ (recebido: ${s}).` };
  }
  parts[0] = 'app';
  return { path: parts.join('/') };
}

// Normaliza e valida o caminho de arquivos da pasta inicial (starter) enviada pela gestão.
function cleanMaterialPath(rawPath) {
  let s = String(rawPath || '').replace(/\\/g, '/').trim();
  s = s.replace(/^\.\//, '').replace(/^\/+|\/+$/g, '');
  if (!s || s.length > 240 || /[\x00-\x1f\x7f]/.test(s)) {
    return { error: 'Nome de arquivo inválido.' };
  }
  const parts = s.split('/');
  if (parts.length > 8) return { error: `Pasta muito profunda: ${s}` };
  for (const part of parts) {
    if (!part || part === '.' || part === '..') return { error: `Caminho inválido: ${s}` };
  }
  for (let i = 0; i < parts.length - 1; i++) {
    if (IGNORED_DIRS.has(parts[i].toLowerCase())) {
      return { ignored: true, reason: 'pasta temporária' };
    }
  }
  const base = parts[parts.length - 1];
  const baseLower = base.toLowerCase();
  if (IGNORED_FILES.has(baseLower) || base.startsWith('~$') || baseLower.endsWith('.swp')) {
    return { ignored: true, reason: 'arquivo temporário do sistema' };
  }
  if (SECRET_OR_BIN_RE.test(base)) {
    return { ignored: true, reason: 'arquivo bloqueado por segurança' };
  }
  return { path: parts.join('/') };
}

function submissionSummary(files) {
  const list = files || [];
  const hasProblemBrief = list.some(f => f.path === 'PROBLEM_BRIEF.md' && Number(f.size_bytes) > 0);
  const hasDecisionLog = list.some(f => f.path === 'DECISION_LOG.md' && Number(f.size_bytes) > 0);
  const appFiles = list.filter(f => f.path.startsWith('app/'));
  const hasAppIndex = appFiles.some(f => f.path === 'app/index.html' && Number(f.size_bytes) > 0);
  const totalBytes = list.reduce((sum, f) => sum + Number(f.size_bytes || 0), 0);

  function missing(hasLiveUrl) {
    const out = [];
    if (!hasProblemBrief) out.push('PROBLEM_BRIEF.md');
    if (!hasDecisionLog) out.push('DECISION_LOG.md');
    if (!hasAppIndex && !(appFiles.length > 0 && hasLiveUrl)) out.push('app/index.html');
    return out;
  }

  return {
    count: list.length,
    totalBytes,
    hasProblemBrief,
    hasDecisionLog,
    hasAppIndex,
    appCount: appFiles.length,
    missing,
  };
}

function formatBytes(n) {
  const bytes = Number(n) || 0;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

module.exports = {
  MAX_FILE_BYTES,
  MAX_TOTAL_BYTES,
  MAX_FILES,
  cleanFilePath,
  cleanMaterialPath,
  submissionSummary,
  formatBytes,
};
