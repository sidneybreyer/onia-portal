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

## Sinal de trilha

A parte 4 do formulário pergunta qual trilha o participante prefere e o que ele já fez. A gestão mostra um sinal (Founder, Developer, Híbrido ou A definir) com as evidências que o compõem. A regra está em `trackSignal`, em `src/form.js`. O sinal apoia a conversa; a trilha decidida pela equipe fica no campo Encaminhamento da ficha.

## Dados dos participantes

Nenhum dado de participante fica no repositório. Para importar a planilha de inscrição, use **Gestão > Participantes > Importar planilha**, ou rode `npm run import -- caminho/planilha.xlsx`. Quem já está no portal não é alterado. Participantes sem data de nascimento na planilha não conseguem criar a senha; o painel lista esses casos, e a correção é feita na ficha, em Editar cadastro.

## Desafio de dezembro

Abertura, encerramento e link do enunciado ficam em **Gestão > Configurações**. Em **Gestão > Desafio**, a gestão marca quem está liberado: só essas pessoas veem a aba Desafio, entram na lista para o script e podem receber repositório. Cada participante informa o usuário do GitHub na página **Desafio**. Os repositórios são privados, ficam numa organização do GitHub e recebem um código (`dez-2026-001`), nunca o nome do aluno. Eles são criados a partir de um repositório-modelo por `scripts/desafio-github.js`, rodado num computador da equipe com o GitHub CLI autenticado (`gh auth login`) ou com `GITHUB_TOKEN`. O portal não guarda chave do GitHub.

```
node scripts/desafio-github.js criar ORGANIZACAO ORGANIZACAO/MODELO desafio-github.tsv > repos.txt
node scripts/desafio-github.js travar ORGANIZACAO desafio-github.tsv
```

A lista `desafio-github.tsv` sai de **Gestão > Desafio**, e o `repos.txt` é colado em "Cadastrar repositórios". `--simular` mostra o que seria feito sem alterar nada. `travar` arquiva os repositórios no encerramento; o botão Enviar entrega do portal trava sozinho na hora definida.

## Railway

Um serviço deste repositório e um Postgres. No serviço, defina `DATABASE_URL=${{Postgres.DATABASE_URL}}`, as variáveis do gestor e `NODE_ENV=production`, e gere um domínio. O `railway.json` define o início e a checagem de saúde em `/saude`.
