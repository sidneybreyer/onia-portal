# Portal Forja

Portal do programa de formação para participantes da 2ª Olimpíada Nacional de IA: um intensivo com duas trilhas, Founder e Developer.

- **Participantes:** entram com o e-mail da inscrição. No primeiro acesso, a senha é o WhatsApp com DDD (só números). Em seguida, confirmam a data de nascimento e criam uma senha própria. Preenchem o formulário "Vamos conhecer você" em 7 partes, com salvamento automático.
- **Gestão (`/gestao`):** painel, lista com filtros, ficha individual, sinal de trilha, etapas, notas, tags, modelos de e-mail e exportação para Excel.

O portal não envia e-mails. Os botões da ficha abrem o programa de e-mail do gestor ou o WhatsApp.

## Rodar

Node 22 e Postgres.

```
npm install
DATABASE_URL=postgres://... ADMIN_EMAIL=... ADMIN_NAME="..." ADMIN_PASSWORD=... npm start
```

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Conexão com o Postgres. As tabelas são criadas na primeira execução. |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | O primeiro gestor, criado na primeira execução se ainda não houver nenhum. A senha precisa ter 12 ou mais caracteres. |
| `NODE_ENV=production` | Ativa cookies seguros e HSTS. |
| `PGSSL=1` | Só se o banco exigir SSL. |
| `PROGRAM_NAME` | Nome do programa nas telas, nos e-mails e na exportação. Sem ela, vale "Forja". |
| `ASSET_VERSION` | Opcional. A versão dos arquivos estáticos é calculada sozinha a cada deploy; defina só se quiser forçar um valor. |
| `GITHUB_TOKEN` | Opcional. Fine-grained PAT da equipe com permissão `Contents: Read and write` restrita ao repositório de entregas do desafio. |
| `GITHUB_SUBMISSIONS_REPO` | Opcional. Repositório privado da equipe que recebe as entregas automaticamente, no formato `DONO/REPOSITORIO` (ex.: `forja-onia/dez-2026`). |
| `GITHUB_SUBMISSIONS_BRANCH` | Opcional. Branch usado na sincronização das entregas (padrão: `main`). |

## Sinal de trilha

A parte 4 do formulário pergunta qual trilha o participante prefere e o que ele já fez. A gestão mostra um sinal (Founder, Developer, Híbrido ou A definir) com as evidências que o compõem. A regra está em `trackSignal`, em `src/form.js`. O sinal apoia a conversa; a trilha decidida pela equipe fica no campo Encaminhamento da ficha.

## Dados dos participantes

Nenhum dado de participante fica no repositório. Para importar a planilha de inscrição, use **Gestão > Participantes > Importar planilha**, ou rode `npm run import -- caminho/planilha.xlsx`. Quem já está no portal não é alterado. Participantes sem data de nascimento na planilha não conseguem criar a senha; o painel lista esses casos, e a correção é feita na ficha, em Editar cadastro.

## Desafio de dezembro

Abertura e encerramento ficam em **Gestão > Configurações**. Em **Gestão > Desafio**, a gestão envia o **PDF do enunciado** e a **pasta inicial (starter)** (que ficam salvos no banco do portal e só liberam para os participantes no horário de abertura) e marca quem está liberado para ver a aba **Desafio**. *(Se preferir, o link externo do enunciado em Configurações continua funcionando como alternativa ao upload de PDF.)*

Os participantes **não precisam criar conta no GitHub nem usar Git**. Na página **Desafio**, cada participante envia diretamente pelo navegador:
- `PROBLEM_BRIEF.md` (por arquivo ou digitando/colando o texto);
- `DECISION_LOG.md` (por arquivo ou digitando/colando o texto);
- a pasta `app/` inteira (arrastando a pasta, escolhendo a pasta no navegador ou adicionando arquivos soltos).

Os arquivos são salvos no banco do portal (limite de 5 MB por arquivo e 15 MB / 100 arquivos por entrega) e ficam travados automaticamente no horário de encerramento definido.

### Sincronização automática no GitHub da equipe

Quando `GITHUB_TOKEN` e `GITHUB_SUBMISSIONS_REPO` estão configurados, cada clique em **Enviar entrega** cria um commit atômico na pasta anônima do participante (`dez-2026-001/`, sem nome nem e-mail) dentro de um único repositório privado da equipe:

1. Crie um repositório privado na organização da Forja (ex.: `forja-onia/dez-2026`) inicializado com um `README.md` no branch `main`.
2. Crie um **Fine-grained Personal Access Token** com acesso restrito a esse repositório e permissão `Contents: Read and write`.
3. Defina `GITHUB_TOKEN` e `GITHUB_SUBMISSIONS_REPO=forja-onia/dez-2026` nas variáveis de ambiente do portal (ex.: no Railway).

A equipe pode acompanhar tudo em **Gestão > Desafio**, abrir direto a pasta de cada entrega no GitHub, baixar qualquer entrega (ou todas de uma vez) em `.zip`, e reenviar ao GitHub com 1 clique caso ocorra alguma falha temporária de rede.

## Railway

Um serviço deste repositório e um Postgres. No serviço, defina `DATABASE_URL=${{Postgres.DATABASE_URL}}`, as variáveis do gestor e `NODE_ENV=production`, e gere um domínio. O `railway.json` define o início e a checagem de saúde em `/saude`.
