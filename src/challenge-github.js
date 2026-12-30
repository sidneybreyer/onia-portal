'use strict';

// Sincroniza a entrega de um participante como um commit atômico dentro da pasta
// <codigo>/ (ex.: dez-2026-001/) de um único repositório privado do GitHub da equipe.
//
// Variáveis de ambiente:
//   GITHUB_TOKEN             Fine-grained PAT com permissão Contents: Read and write só nesse repositório.
//   GITHUB_SUBMISSIONS_REPO  Repositório alvo no formato DONO/REPOSITORIO (ex.: forja-onia/dez-2026).
//   GITHUB_SUBMISSIONS_BRANCH Branch alvo (padrão: main).
//   GITHUB_API               Opcional, padrão https://api.github.com (útil em testes).

function getConfig() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const repo = (process.env.GITHUB_SUBMISSIONS_REPO || '').trim().replace(/^https?:\/\/github\.com\//i, '').replace(/\.git$/i, '').replace(/^\/+|\/+$/g, '');
  const branch = (process.env.GITHUB_SUBMISSIONS_BRANCH || 'main').trim() || 'main';
  const api = (process.env.GITHUB_API || 'https://api.github.com').replace(/\/+$/, '');
  const validRepo = /^[\w.-]+\/[\w.-]+$/.test(repo);
  return {
    configured: !!(token && validRepo),
    token,
    repo: validRepo ? repo : '',
    branch,
    api,
  };
}

function folderUrl(code, cfg = getConfig()) {
  if (!cfg.repo) return null;
  return `https://github.com/${cfg.repo}/tree/${encodeURIComponent(cfg.branch)}/${encodeURIComponent(code)}`;
}

// Fila em memória para serializar commits no mesmo repositório e evitar disputa de HEAD.
let queue = Promise.resolve();
function serialize(fn) {
  const next = queue.then(fn, fn);
  queue = next.catch(() => {});
  return next;
}

async function ghRequest(cfg, method, endpoint, body) {
  const res = await fetch(cfg.api + endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'forja-onia-portal',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 200) }; }
  return { ok: res.ok, status: res.status, data };
}

async function runPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;
  async function next() {
    while (idx < items.length) {
      const i = idx++;
      results[i] = await worker(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, next));
  return results;
}

async function commitOnce(cfg, code, files, liveUrl) {
  const base = `/repos/${cfg.repo}`;

  // 1. Lê o HEAD atual do branch.
  const ref = await ghRequest(cfg, 'GET', `${base}/git/ref/heads/${encodeURIComponent(cfg.branch)}`);
  if (!ref.ok) {
    if (ref.status === 404 || ref.status === 409) {
      throw new Error(`Branch "${cfg.branch}" não encontrado em ${cfg.repo}. Inicialize o repositório com um README antes de sincronizar.`);
    }
    throw new Error(`GitHub (${ref.status}): ${(ref.data && ref.data.message) || 'falha ao ler branch'}`);
  }
  const headSha = ref.data.object.sha;

  const commit = await ghRequest(cfg, 'GET', `${base}/git/commits/${headSha}`);
  if (!commit.ok) throw new Error(`GitHub (${commit.status}): falha ao ler commit base`);
  const baseTreeSha = commit.data.tree.sha;

  // 2. Lista os arquivos existentes na pasta do participante para remover os que foram excluídos.
  const tree = await ghRequest(cfg, 'GET', `${base}/git/trees/${baseTreeSha}?recursive=1`);
  if (!tree.ok) throw new Error(`GitHub (${tree.status}): falha ao listar árvore`);
  const prefix = `${code}/`;
  const oldPaths = (tree.data.tree || [])
    .filter(item => item.type === 'blob' && item.path.startsWith(prefix))
    .map(item => item.path);

  // 3. Cria blobs para os arquivos enviados (em lotes paralelos de 5).
  const uploaded = await runPool(files, 5, async f => {
    const buf = Buffer.isBuffer(f.content) ? f.content : Buffer.from(f.content || '');
    const blob = await ghRequest(cfg, 'POST', `${base}/git/blobs`, {
      content: buf.toString('base64'),
      encoding: 'base64',
    });
    if (!blob.ok) throw new Error(`GitHub (${blob.status}): falha ao enviar ${f.path}`);
    return { path: `${prefix}${f.path}`, sha: blob.data.sha };
  });

  const newPathSet = new Set(uploaded.map(u => u.path));
  const treeEntries = [
    ...uploaded.map(u => ({ path: u.path, mode: '100644', type: 'blob', sha: u.sha })),
    ...oldPaths.filter(p => !newPathSet.has(p)).map(p => ({ path: p, mode: '100644', type: 'blob', sha: null })),
  ];

  // 4. Cria a nova árvore e o commit atômico (sem dados pessoais na mensagem).
  const newTree = await ghRequest(cfg, 'POST', `${base}/git/trees`, {
    base_tree: baseTreeSha,
    tree: treeEntries,
  });
  if (!newTree.ok) throw new Error(`GitHub (${newTree.status}): ${(newTree.data && newTree.data.message) || 'falha ao criar árvore'}`);

  const msgLines = [`Entrega ${code} (${files.length} ${files.length === 1 ? 'arquivo' : 'arquivos'})`];
  if (liveUrl) msgLines.push('', `App no ar: ${liveUrl}`);

  const newCommit = await ghRequest(cfg, 'POST', `${base}/git/commits`, {
    message: msgLines.join('\n'),
    tree: newTree.data.sha,
    parents: [headSha],
  });
  if (!newCommit.ok) throw new Error(`GitHub (${newCommit.status}): falha ao criar commit`);

  // 5. Atualiza o ref do branch (fast-forward).
  const update = await ghRequest(cfg, 'PATCH', `${base}/git/refs/heads/${encodeURIComponent(cfg.branch)}`, {
    sha: newCommit.data.sha,
    force: false,
  });
  if (!update.ok) {
    const err = new Error(`GitHub (${update.status}): ${(update.data && update.data.message) || 'falha ao atualizar branch'}`);
    err.retryable = update.status === 409 || update.status === 422;
    throw err;
  }

  return {
    sha: newCommit.data.sha,
    url: folderUrl(code, cfg),
  };
}

// Publica os arquivos do participante na pasta <code/> do repositório da equipe.
async function syncSubmission({ code, files, liveUrl }) {
  const cfg = getConfig();
  if (!cfg.configured) return { skipped: true };
  if (!files || !files.length) throw new Error('Nenhum arquivo para sincronizar.');

  return serialize(async () => {
    try {
      return await commitOnce(cfg, code, files, liveUrl);
    } catch (e) {
      // Uma tentativa extra caso outra instância ou ação externa tenha avançado o HEAD.
      if (e && e.retryable) return await commitOnce(cfg, code, files, liveUrl);
      throw e;
    }
  });
}

module.exports = { getConfig, folderUrl, syncSubmission };
