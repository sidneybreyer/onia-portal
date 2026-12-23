#!/usr/bin/env node
'use strict';
// Cria e trava os repositórios do desafio de dezembro numa organização do GitHub.
//
//   node scripts/desafio-github.js criar ORGANIZACAO DONO/MODELO lista.tsv [--simular]
//   node scripts/desafio-github.js travar ORGANIZACAO lista.tsv [--simular]
//
// lista.tsv sai de Gestão > Desafio > "Baixe a lista de usuários do GitHub".
// criar: gera cada repositório privado a partir do modelo e convida o aluno com permissão de escrita.
//   Na saída padrão ficam as linhas "e-mail link" para colar em "Cadastrar repositórios".
//   Pode rodar de novo: repositório que já existe não é recriado, só recebe o convite outra vez.
// travar: arquiva os repositórios, que ficam só para leitura (dá para desarquivar no GitHub).
// O token vem de GITHUB_TOKEN ou do GitHub CLI já autenticado (gh auth login).
const { execFileSync } = require('child_process');
const fs = require('fs');

const API = process.env.GITHUB_API || 'https://api.github.com';
const HEADER = 'email\tgithub\trepositorio';
const args = process.argv.slice(2);
const dry = args.includes('--simular');
const [cmd, org, ...rest] = args.filter(a => a !== '--simular');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.error(...a);

function usage(msg) {
  if (msg) log(msg);
  log('Uso:\n  node scripts/desafio-github.js criar ORGANIZACAO DONO/MODELO lista.tsv [--simular]\n  node scripts/desafio-github.js travar ORGANIZACAO lista.tsv [--simular]');
  process.exit(1);
}

function readList(file) {
  if (!file || !fs.existsSync(file)) usage(`Arquivo não encontrado: ${file || '(nenhum)'}`);
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(l => l.trim());
  if (lines[0] !== HEADER) usage('O arquivo não é a lista baixada da gestão (a primeira linha deveria ser: email, github, repositorio).');
  return lines.slice(1).map((l, i) => {
    const [email, user, repo] = l.split('\t');
    if (!email || !/^[a-z\d-]{1,39}$/i.test(user || '') || !/^dez-2026-\d{3,}$/.test(repo || '')) usage(`Linha ${i + 2} inválida: ${l}`);
    return { email, user, repo };
  });
}

function getToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try { return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; }
}

let TOKEN;
async function gh(method, path, body) {
  const r = await fetch(API + path, {
    method,
    headers: { Authorization: `Bearer ${TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'forja-desafio', 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text.slice(0, 200) }; }
  return { status: r.status, message: (data && data.message) || '' };
}

async function criar(template, file) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(template || '')) usage('Informe o modelo como DONO/REPOSITORIO, por exemplo forja-selecao/modelo-desafio.');
  const rows = readList(file);
  let ok = 0, fail = 0;
  for (const { email, user, repo } of rows) {
    const full = `${org}/${repo}`;
    const exists = (await gh('GET', `/repos/${full}`)).status === 200;
    if (!exists) {
      if (dry) log(`[simulação] criaria ${full} a partir de ${template}`);
      else {
        const r = await gh('POST', `/repos/${template}/generate`, { owner: org, name: repo, private: true, include_all_branches: false });
        if (r.status !== 201) { log(`ERRO ${full}: não criou o repositório (${r.status} ${r.message})`); fail++; continue; }
        log(`criado ${full}`);
      }
    }
    if (dry) { log(`[simulação] convidaria ${user} para ${full}`); ok++; continue; }
    // Logo depois de gerado, o repositório pode levar alguns segundos para aceitar convites.
    let r;
    for (let i = 0; i < 6; i++) {
      r = await gh('PUT', `/repos/${full}/collaborators/${user}`, { permission: 'push' });
      if (r.status !== 404 || exists) break;
      await sleep(2000);
    }
    if (r.status === 201 || r.status === 204) {
      log(`${r.status === 201 ? 'convite enviado' : 'já tinha acesso'}: ${user} em ${full}`);
      console.log(`${email} https://github.com/${full}`);
      ok++;
    } else {
      log(`ERRO ${full}: não convidou ${user} (${r.status} ${r.message})${r.status === 404 ? '. Confira se o usuário do GitHub existe.' : ''}`);
      fail++;
    }
  }
  return { ok, fail };
}

async function travar(file) {
  const rows = readList(file);
  let ok = 0, fail = 0;
  for (const { repo } of rows) {
    const full = `${org}/${repo}`;
    if (dry) { log(`[simulação] arquivaria ${full}`); ok++; continue; }
    const r = await gh('PATCH', `/repos/${full}`, { archived: true });
    if (r.status === 200) { log(`travado ${full}`); ok++; }
    else { log(`ERRO ${full}: não arquivou (${r.status} ${r.message})`); fail++; }
  }
  return { ok, fail };
}

async function main() {
  if (!['criar', 'travar'].includes(cmd) || !/^[\w.-]+$/.test(org || '')) usage();
  TOKEN = getToken();
  if (!TOKEN) usage('Sem acesso ao GitHub: defina GITHUB_TOKEN ou entre com `gh auth login`.');
  const { ok, fail } = cmd === 'criar' ? await criar(rest[0], rest[1]) : await travar(rest[0]);
  log(`\n${ok} ok, ${fail} com erro${dry ? ' (simulação: nada foi alterado)' : ''}.`);
  process.exit(fail ? 1 : 0);
}

main().catch(e => { log(e.message); process.exit(1); });
