'use strict';
const { html, raw } = require('../html');
const { page, participantShell, notice, MARK } = require('./layout');
const F = require('../form');
const CF = require('../challenge-files');
const { NAME } = require('../brand');
const { UFS, formatPhone, firstName, brDate, brDateTime, ageOn, isoDate } = require('../util');

const MESSAGES = {
  enviado: { type: 'ok', text: 'Formulário enviado. Obrigado por compartilhar sua trajetória e seus interesses! A equipe vai usar suas respostas para organizar as próximas conversas.' },
  senha: { type: 'ok', text: 'Senha alterada.' },
  bemvindo: { type: 'ok', text: 'Senha criada. A partir de agora, entre com o seu e-mail e essa senha.' },
  prazo: { type: 'warn', text: 'O prazo para editar respostas já terminou. Fale com a equipe se precisar corrigir algo.' },
  desafio: { type: 'warn', text: 'O desafio de dezembro está liberado só para os participantes convidados para esta etapa. Se você recebeu o convite e não consegue abrir, fale com a equipe.' },
};

function privacyText(s) {
  return html`<p>Suas respostas serão usadas por ${s.org_name || '[organização responsável]'} para conhecer seu perfil, entrar em contato e organizar sua participação neste programa: a seleção, o intensivo, as trilhas, o estágio nas empresas parceiras e os projetos próprios. O acesso é limitado à equipe responsável e aos serviços usados para operar este portal.</p>
<p>Antes de encaminhar seu perfil a uma empresa parceira, explicaremos quem receberá as informações e com qual finalidade. As respostas não serão publicadas nem usadas para divulgar sua imagem.</p>
<p>Os dados serão mantidos por ${s.retention || '[prazo de retenção]'}, salvo obrigações legais. Para tirar dúvidas ou pedir acesso, correção ou exclusão, fale com ${s.privacy_contact || '[contato de privacidade]'}. Informações sobre equipamentos e apoio servem para planejar condições de participação, não para dar nota ao seu potencial.</p>`;
}

function loginPage({ error, email, settings }) {
  return page({
    title: 'Entrar',
    body: html`<main class="login-wrap"><div class="login-card">
  <div class="brand">${MARK}<span>${NAME}</span></div>
  <h1>Entre no portal</h1>
  <p class="muted">Programa de formação para os melhores finalistas da 2ª Olimpíada Nacional de IA: um intensivo com duas trilhas, Founder e Product Developer.</p>
  ${error ? html`<div class="notice error" role="alert"><p>${error}</p></div>` : ''}
  <form method="post" action="/entrar" novalidate>
    <div class="field">
      <label for="email">E-mail</label>
      <input id="email" name="email" type="email" autocomplete="username" inputmode="email" required value="${email || ''}" autofocus>
    </div>
    <div class="field">
      <label for="senha">Senha</label>
      <span class="help" id="senha-help">No primeiro acesso, use o seu WhatsApp com DDD, só os números. Ex.: 11987654321. Em seguida, você confirma sua data de nascimento e cria uma senha.</span>
      <input id="senha" name="senha" type="password" autocomplete="current-password" required aria-describedby="senha-help">
    </div>
    <button class="btn block" type="submit">Entrar</button>
  </form>
  <p class="small" style="margin-top:1.25rem"><a href="/esqueci">Esqueci minha senha</a></p>
  <p class="small"><a href="/como-funciona">Como funciona o programa e como acessar</a></p>
</div></main>`,
  });
}

const PARTNERS = 'Arcca, Nola ou Aggir Capital';

// Página pública: explica o programa e o passo a passo de acesso. Abre sem login,
// para poder ser enviada por e-mail e lida também pelos responsáveis.
function programPage({ settings, p, portalHost }) {
  const deadline = settings.deadline ? brDate(settings.deadline) : null;
  const header = p
    ? html`<header class="top"><a class="brand" href="/inicio">${MARK}<span>${NAME}</span></a>
  <nav aria-label="Principal"><a href="/inicio">Voltar ao início</a></nav></header>`
    : html`<header class="top"><a class="brand" href="/entrar">${MARK}<span>${NAME}</span></a>
  <nav aria-label="Principal"><a class="btn small" href="/entrar">Entrar no portal</a></nav></header>`;
  const step = (n, title, when, text) => html`<li><span class="dot" aria-hidden="true">${n}</span>
    <span class="step-title">${title}<span class="meta">${when}</span></span><p class="step-text">${text}</p></li>`;
  return page({
    title: 'Como funciona',
    body: html`${header}
<main class="narrow prog">
  <div class="hello"><h1>Como funciona a ${NAME}</h1>
    <p>A ${NAME} é um programa de formação para os melhores finalistas da 2ª Olimpíada Nacional de IA. Em um intensivo de 3 semanas, você aprende a transformar um problema real em um produto com inteligência artificial. A primeira semana é com todos juntos. Nas duas seguintes, cada participante segue uma trilha: Founder ou Product Developer.</p>
    <p>Ao final, os melhores colocados recebem convite para estágio na ${PARTNERS}. Depois, quem quiser também pode desenvolver um projeto próprio, com possibilidade de investimento.</p>
    <p class="muted">Não precisa saber programar, ter currículo nem experiência profissional. As vagas são limitadas, e a seleção avalia empenho e forma de pensar, não o que você já sabe.</p></div>

  <h2>Etapas</h2>
  <ol class="track">
    ${step(1, 'Formulário', deadline ? `Agora, até ${deadline}` : 'Agora', 'Você entra no portal e responde um questionário de 15 a 20 minutos sobre seus interesses e sua experiência.')}
    ${step(2, 'Seleção', 'Dezembro', 'Um desafio individual de 3 dias: ler a entrevista com um cliente, escolher o problema que vale resolver primeiro, construir um app web com ajuda de IA e registrar as decisões. Depois da entrega, uma conversa individual de cerca de 20 minutos.')}
    ${step(3, 'Intensivo', `Janeiro, 3 semanas${settings.intensive_dates ? ` (${settings.intensive_dates})` : ''}`, 'Semana 1 com todos juntos. Semanas 2 e 3 na sua trilha, Founder ou Product Developer.')}
    ${step(4, 'Depois do intensivo', 'Estágio e projeto próprio', `Ao final, os melhores colocados recebem convite para estágio na ${PARTNERS}. Depois, quem quiser também pode desenvolver um projeto próprio, com possibilidade de investimento.`)}
  </ol>

  <section>
    <h2>Semana 1: todos juntos</h2>
    <p>Na primeira semana ninguém escolhe trilha ainda. Todo mundo pratica as duas coisas que o programa inteiro exige:</p>
    <ul>
      <li>Conversar com pessoas de verdade sobre um problema real, sem oferecer solução, para entender o que elas vivem.</li>
      <li>Colocar uma primeira página no ar com ajuda de IA, mesmo sem nunca ter programado.</li>
    </ul>
    <p>No fim da semana, você conversa com a equipe e escolhe a trilha das duas semanas seguintes.</p>
  </section>

  <section>
    <h2>Semanas 2 e 3: trilha Founder</h2>
    <p>Para quem quer descobrir um problema que vale resolver e testar se ele vira um negócio.</p>
    <ul>
      <li>Mais conversas com possíveis usuários e escolha de um problema e de um público.</li>
      <li>Um protótipo nas mãos de pessoas de fora, feito com um colega da trilha Product Developer.</li>
      <li>Um compromisso real de alguém que quer usar, uma conta simples de quanto custa e quanto cobraria, e uma apresentação de 3 minutos.</li>
    </ul>
  </section>

  <section>
    <h2>Semanas 2 e 3: trilha Product Developer</h2>
    <p>Para quem quer construir o produto com apoio de IA e entender como ele funciona por dentro.</p>
    <ul>
      <li>Um aplicativo com login, banco de dados e uma função de IA, no ar.</li>
      <li>O que pedir à IA e como conferir o que ela entrega: passos pequenos, testes e revisão de segurança.</li>
      <li>Uma lista de checagem de segurança e uma demonstração em que você explica cada decisão do seu código.</li>
    </ul>
    <p class="muted">Nas duas trilhas, toda semana tem uma entrega prática, e o que conta é conseguir explicar o que você fez.</p>
  </section>

  <section>
    <h2>Depois do intensivo: estágio e projeto próprio</h2>
    <div class="panel"><h3>Estágio em uma empresa parceira</h3>
      <p>Ao final do intensivo, os melhores colocados recebem convite para estágio na ${PARTNERS}. A classificação considera as entregas das três semanas, e a empresa leva em conta a trilha e o interesse de cada um.</p></div>
    <div class="panel"><h3>Projeto próprio</h3>
      <p>Depois do intensivo, quem quiser também pode desenvolver um projeto próprio. Os projetos com mais potencial podem receber investimento.</p></div>
    <p class="muted small">O estágio segue a Lei do Estágio (Lei nº 11.788/2008): é preciso ter pelo menos 16 anos, estar matriculado na escola e assinar um termo de compromisso com a escola e, para menores de 18 anos, com o responsável. Carga horária e demais condições são combinadas com cada empresa.</p>
  </section>

  <section id="acesso">
    <h2>Como acessar o portal</h2>
    <ol class="steps">
      <li>Abra <a href="/entrar">${portalHost}</a> no celular ou no computador. Os dois funcionam.</li>
      <li>Em <strong>E-mail</strong>, digite o mesmo e-mail que você usou na inscrição da olimpíada.</li>
      <li>Em <strong>Senha</strong>, no primeiro acesso, digite o seu WhatsApp com DDD, só os números. Exemplo: 11987654321.</li>
      <li>Clique em <strong>Entrar</strong>. O portal vai pedir a sua <strong>data de nascimento</strong>, a mesma da inscrição. Isso confirma que é você, porque outras pessoas podem conhecer o seu telefone.</li>
      <li>Crie uma <strong>senha nova</strong>, com pelo menos 8 caracteres, e repita. A partir daí, você entra sempre com o e-mail e essa senha.</li>
      <li>Leia o <strong>aviso de privacidade</strong>, marque a caixa de ciência e clique em <strong>Salvar senha e continuar</strong>.</li>
      <li>Na tela de início, clique em <strong>Começar</strong>.</li>
      <li>O formulário tem <strong>${F.SECTIONS.length} partes</strong>. Suas respostas são salvas enquanto você escreve, e você pode parar e continuar depois de onde parou.</li>
      <li>Na parte <strong>Founder ou Product Developer?</strong>, responda o que combina com você hoje. Não é uma escolha definitiva.</li>
      <li>No fim, em <strong>Revisar e enviar</strong>, confira tudo e clique em <strong>Enviar formulário</strong>. Até o prazo, você ainda pode voltar e editar.</li>
    </ol>
    ${p ? '' : html`<a class="btn" href="/entrar">Entrar no portal</a>`}
  </section>

  <section>
    <h2>Se algo der errado</h2>
    <ul>
      <li><strong>O portal diz que e-mail ou senha não conferem:</strong> confira se usou o e-mail da inscrição e o WhatsApp só com números, com DDD e sem o +55.</li>
      <li><strong>A data de nascimento não confere:</strong> pode haver erro no cadastro. Fale com a equipe, que corrige.</li>
      <li><strong>Esqueceu a senha:</strong> clique em <strong>Esqueci minha senha</strong> e fale com a equipe. O acesso é redefinido e você cria uma senha nova.</li>
      <li><strong>Errou a senha muitas vezes:</strong> o acesso fica bloqueado por 15 minutos. Espere e tente de novo.</li>
    </ul>
  </section>

  <section>
    <h2>Perguntas frequentes</h2>
    <dl class="faq">
      <dt>Preciso saber programar?</dt><dd>Não. A trilha Product Developer começa do zero, e a trilha Founder não exige código.</dd>
      <dt>O formulário elimina alguém?</dt><dd>Não. Ele serve para conhecer você e planejar. A seleção acontece em dezembro, com os desafios.</dd>
      <dt>Posso fazer o estágio e também um projeto próprio?</dt><dd>Sim. Uma coisa não exclui a outra. O projeto próprio é aberto a quem quiser, receba ou não o convite de estágio, e pode receber investimento.</dd>
      <dt>Tenho menos de 18 anos.</dt><dd>Converse com seu responsável antes de responder. Para participar do intensivo, ele vai assinar um termo. Para o estágio, a lei exige pelo menos 16 anos.</dd>
      <dt>Quanto tempo leva o formulário?</dt><dd>De 15 a 20 minutos. Escreva de forma simples, com exemplos reais.</dd>
      <dt>É presencial?</dt><dd>Não. O programa é online, com encontros ao vivo pela internet. Ninguém precisa sair de casa nem mudar de cidade. Os horários serão confirmados com os selecionados, e o formulário pergunta sua disponibilidade.</dd>
      <dt>Posso usar IA para escrever as respostas?</dt><dd>Pode usar para revisar o texto, mas não invente experiências e não cole dados pessoais em ferramentas externas.</dd>
    </dl>
  </section>

  ${settings.program_contact ? html`<div class="panel"><h2>Dúvidas</h2><p>Fale com a equipe: ${settings.program_contact}</p></div>` : ''}
</main>`,
  });
}

function forgotPage({ settings }) {
  return page({
    title: 'Esqueci minha senha',
    body: html`<main class="login-wrap"><div class="login-card">
  <div class="brand">${MARK}<span>${NAME}</span></div>
  <h1>Esqueceu a senha?</h1>
  <p>Fale com a equipe do programa${settings.program_contact ? html`: <strong>${settings.program_contact}</strong>` : ' pelo grupo de WhatsApp'}.</p>
  <p class="muted">A equipe redefine o seu acesso. Depois disso, você entra de novo com o seu WhatsApp com DDD, confirma sua data de nascimento e cria uma senha nova.</p>
  <a class="btn secondary block" href="/entrar">Voltar para a entrada</a>
</div></main>`,
  });
}

function firstAccessPage({ p, error, settings, isMinor, nascimento }) {
  return page({
    title: 'Crie sua senha',
    body: html`<main class="login-wrap"><div class="login-card">
  <div class="brand">${MARK}<span>${NAME}</span></div>
  <h1>Olá, ${firstName(p)}. Crie sua senha</h1>
  <p class="muted">Seu telefone fica visível para outros participantes no grupo de WhatsApp. Por isso, a partir de agora você entra com uma senha só sua.</p>
  ${error ? html`<div class="notice error" role="alert"><p>${error}</p></div>` : ''}
  <form method="post" action="/primeiro-acesso" novalidate>
    <div class="field">
      <label for="nascimento">Sua data de nascimento</label>
      <span class="help" id="nasc-help">A mesma que você informou na inscrição. Serve para confirmar que é você.</span>
      <input id="nascimento" name="nascimento" type="date" required min="1985-01-01" max="2016-12-31" value="${nascimento || ''}" aria-describedby="nasc-help">
    </div>
    <div class="field">
      <label for="nova">Nova senha</label>
      <span class="help" id="nova-help">Pelo menos 8 caracteres.</span>
      <input id="nova" name="nova" type="password" autocomplete="new-password" minlength="8" required aria-describedby="nova-help">
    </div>
    <div class="field">
      <label for="confirma">Repita a senha</label>
      <input id="confirma" name="confirma" type="password" autocomplete="new-password" minlength="8" required>
    </div>
    <details class="privacy" open><summary>Aviso de privacidade</summary><div>${privacyText(settings)}</div></details>
    ${isMinor ? html`<p class="small muted">Como você tem menos de 18 anos, converse com seu responsável antes de responder ao formulário.</p>` : ''}
    <label class="choice" style="margin-bottom:1.25rem"><input type="checkbox" name="ciente" value="1" required> <span>Li o aviso de privacidade e sei como entrar em contato com a equipe.</span></label>
    <button class="btn block" type="submit">Salvar senha e continuar</button>
  </form>
</div></main>`,
  });
}

function homePage({ p, resp, progress, settings, msg, isMinor, win }) {
  const sent = resp.status === 'enviado';
  const pct = progress.pct;
  const firstOpen = progress.sections.find(s => !s.complete && s.total > 0);
  const nextHref = firstOpen ? `/formulario/${firstOpen.n}` : '/formulario/revisao';
  const deadline = settings.deadline ? brDate(settings.deadline) : null;
  let card;
  if (sent) {
    card = html`<h2>Formulário enviado</h2>
      <p class="muted">Enviado em ${brDateTime(resp.submitted_at)}.${deadline ? ` Você pode revisar e editar suas respostas até ${deadline}.` : ' Você ainda pode revisar e editar suas respostas.'}</p>
      <a class="btn secondary" href="/formulario/revisao">Ver minhas respostas</a>`;
  } else if (resp.status === 'em_andamento') {
    card = html`<h2>Você já começou</h2>
      <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso do formulário"><span style="width:${pct}%"></span></div>
      <p class="muted">${pct}% das perguntas obrigatórias respondidas. Suas respostas ficam salvas enquanto você escreve.</p>
      <a class="btn" href="${nextHref}">Continuar de onde parei</a>`;
  } else {
    card = html`<h2>Queremos conhecer você</h2>
      <p class="muted">São ${F.SECTIONS.length} partes curtas, cerca de 15 a 20 minutos. Não precisa ter currículo nem experiência profissional. “Ainda não aprendi” é uma resposta válida. Você pode parar e continuar depois.</p>
      <a class="btn" href="/formulario/1">Começar</a>`;
  }
  const flash = msg && MESSAGES[msg];
  return page({
    title: 'Início',
    scripts: [],
    body: participantShell(p, 'inicio', html`
  ${notice(flash)}
  <div class="hello"><h1>Olá, ${firstName(p)}</h1>
    <p class="muted">Você participou da Olimpíada Nacional de IA. Estamos montando um intensivo com duas trilhas, Founder e Product Developer, e queremos entender qual combina com você.${deadline && !sent ? ` Responda até ${deadline}.` : ''}</p></div>
  ${p.challenge_enabled && win.state !== 'sem_data' ? html`<div class="status-card"><h2>Desafio de dezembro</h2>
    <p class="muted">${windowText(win)}</p>
    <a class="btn" href="/desafio">Abrir o desafio</a></div>` : ''}
  <div class="status-card">${card}</div>
  <h2>Partes do formulário</h2>
  <ol class="track">
    ${progress.sections.map(s => {
      const optional = s.total === 0;
      const done = !optional && s.complete;
      const meta = optional ? 'Opcional' : done ? 'Completa' : s.done > 0 ? `${s.done} de ${s.total} obrigatórias` : 'Não iniciada';
      return html`<li class="${done ? 'done' : s.done > 0 ? 'partial' : ''}">
      <span class="dot" aria-hidden="true">${done ? '✓' : s.n}</span>
      <a href="/formulario/${s.n}">${s.title}<span class="meta">${meta}</span></a>
    </li>`; })}
    <li class="${sent ? 'done' : ''}"><span class="dot" aria-hidden="true">${sent ? '✓' : F.SECTIONS.length + 1}</span>
      <a href="/formulario/revisao">Revisar e enviar<span class="meta">${sent ? 'Enviado' : 'Confira tudo antes de enviar'}</span></a></li>
  </ol>
  <div class="panel"><h2>Como vai funcionar</h2>
    <ul class="plain">
      <li><strong>Intensivo de 3 semanas em janeiro</strong>${settings.intensive_dates ? ` (${settings.intensive_dates})` : ''}, online, com encontros ao vivo e prática.</li>
      <li><strong>Trilha Founder:</strong> descobrir um problema real, conversar com pessoas e testar se ele vira um negócio.</li>
      <li><strong>Trilha Product Developer:</strong> construir um produto com apoio de IA, do zero até colocar no ar com segurança. Não precisa saber programar.</li>
      <li><strong>Depois do intensivo</strong>, os melhores colocados recebem convite para estágio na ${PARTNERS}. Depois, quem quiser também pode desenvolver um projeto próprio, com possibilidade de investimento.</li>
    </ul>
    <p class="muted small">As vagas do intensivo são limitadas. Depois do formulário, em dezembro, haverá uma seleção com desafios curtos, que avaliam empenho e forma de pensar, não experiência prévia. Condições e datas são confirmadas com cada participante.</p>
    <a class="btn secondary" href="/como-funciona">Ver como funciona, passo a passo</a>
  </div>
  <div class="panel"><h2>Grupo do programa</h2>
    ${settings.whatsapp_link
      ? html`<p class="muted">Os avisos para todos os participantes saem no grupo de WhatsApp.</p><a class="btn secondary" href="${settings.whatsapp_link}" target="_blank" rel="noopener">Entrar no grupo de WhatsApp</a>`
      : html`<p class="muted">O link do grupo de WhatsApp vai aparecer aqui em breve.</p>`}
  </div>
  ${settings.program_contact ? html`<div class="panel"><h2>Dúvidas</h2><p>Fale com a equipe: ${settings.program_contact}</p></div>` : ''}
`),
  });
}

function profileInputs(p, errors) {
  const val = k => k === 'birth_date' ? isoDate(p.birth_date) : k === 'phone' ? formatPhone(p.phone) : (p[k] || '');
  const fieldHtml = f => {
    const err = errors[f.key];
    const id = 'pf_' + f.key;
    let input;
    if (f.type === 'uf') {
      input = html`<select id="${id}" name="pf_${f.key}" required>${UFS.map(u => html`<option ${u === p.uf ? raw('selected') : ''}>${u}</option>`)}</select>`;
    } else if (f.type === 'date') {
      input = html`<input id="${id}" name="pf_${f.key}" type="date" value="${val(f.key)}" required min="1985-01-01" max="2016-12-31">`;
    } else {
      input = html`<input id="${id}" name="pf_${f.key}" type="${f.inputmode === 'tel' ? 'tel' : 'text'}" value="${val(f.key)}" maxlength="${f.max}" ${f.required ? raw('required') : ''} ${f.inputmode ? raw(`inputmode="${f.inputmode}" autocomplete="tel"`) : ''}>`;
    }
    const full = ['name', 'school'].includes(f.key);
    return html`<div class="field ${full ? 'full' : ''} ${err ? 'has-error' : ''}" data-field="pf_${f.key}">
      <label for="${id}">${f.label}${f.required ? '' : html` <span class="req">(opcional)</span>`}</label>
      ${input}
      <div class="error-text" ${err ? '' : raw('hidden')}>${err || ''}</div>
    </div>`;
  };
  return html`<div class="profile-box">
    <p class="readonly-line"><span class="muted">E-mail de acesso</span><strong>${p.email}</strong><span class="small muted">Para trocar o e-mail, fale com a equipe.</span></p>
    ${p.prize ? html`<p class="readonly-line"><span class="muted">Premiação na 2ª ONIA</span><strong>${p.prize}</strong></p>` : ''}
    <div class="grid2">${F.PROFILE_FIELDS.map(fieldHtml)}</div>
  </div>`;
}

function fieldInput(f, data, locked) {
  const v = data[f.key];
  const dis = locked ? raw('disabled') : '';
  const reqMark = f.required ? '' : html` <span class="req">(opcional)</span>`;
  const help = f.help ? html`<span class="help" id="h_${f.key}">${f.help}</span>` : '';
  const describedBy = f.help ? raw(`aria-describedby="h_${f.key}"`) : '';
  if (f.type === 'radio' || f.type === 'checkbox') {
    const sel = f.type === 'checkbox' ? (Array.isArray(v) ? v : []) : [v];
    const otherVal = data[f.key + '_outro'] || '';
    const otherOn = f.other && sel.includes(f.other);
    return html`<fieldset class="field" data-field="${f.key}" ${f.maxChoices ? raw(`data-max="${f.maxChoices}"`) : ''} ${f.exclusive ? raw(`data-exclusive="${f.exclusive.replace(/"/g, '&quot;')}"`) : ''}>
      <legend>${f.label}${reqMark}</legend>${help}
      <div class="choices">
        ${f.options.map(o => html`<label class="choice"><input type="${f.type}" name="${f.key}" value="${o}" ${sel.includes(o) ? raw('checked') : ''} ${dis} ${f.other === o ? raw('data-other="1"') : ''}> <span>${o}</span></label>`)}
      </div>
      ${f.other ? html`<div class="other-input" ${otherOn ? '' : raw('hidden')}><label class="sr-only" for="${f.key}_outro">Qual?</label><input type="text" id="${f.key}_outro" name="${f.key}_outro" maxlength="200" placeholder="Qual?" value="${otherVal}" ${dis}></div>` : ''}
    </fieldset>`;
  }
  const id = 'q_' + f.key;
  const input = f.type === 'textarea'
    ? html`<textarea id="${id}" name="${f.key}" maxlength="${f.max}" ${describedBy} ${dis} data-count="${f.max}">${v || ''}</textarea><span class="counter" aria-hidden="true"></span>`
    : html`<input id="${id}" name="${f.key}" type="${f.type === 'email' ? 'email' : 'text'}" maxlength="${f.max}" value="${v || ''}" ${f.placeholder ? raw(`placeholder="${f.placeholder}"`) : ''} ${describedBy} ${dis}>`;
  return html`<div class="field" data-field="${f.key}"><label for="${id}">${f.label}${reqMark}</label>${help}${input}</div>`;
}

function sectionPage({ p, section, data, errors = {}, isMinor, progress, locked }) {
  const n = section.n;
  const total = F.SECTIONS.length;
  const pct = progress.pct;
  return page({
    title: section.title,
    scripts: ['form.js'],
    body: participantShell(p, '', html`
  <div class="form-head">
    <div class="step"><span>Parte ${n} de ${total}</span><a href="/inicio">Ver todas as partes</a></div>
    <div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progresso do formulário"><span style="width:${pct}%"></span></div>
    <h1>${section.title}</h1>
    <p class="muted">${section.intro}</p>
  </div>
  ${locked ? html`<div class="notice warn"><p>O prazo para editar terminou. Suas respostas aparecem apenas para leitura.</p></div>` : ''}
  <form method="post" action="/formulario/${n}" id="qform" data-section="${n}" novalidate>
    ${section.profile && !locked ? profileInputs(p, errors) : ''}
    ${F.visibleFields(section, isMinor).map(f => fieldInput(f, data, locked))}
    <div class="form-nav">
      ${n > 1 ? html`<button class="btn secondary" type="submit" name="ir" value="voltar">Voltar</button>` : html`<a class="btn secondary" href="/inicio">Início</a>`}
      <span class="save-state" id="save-state" aria-live="polite"></span>
      <button class="btn" type="submit" name="ir" value="seguir">${n < total ? 'Salvar e continuar' : 'Revisar respostas'}</button>
    </div>
  </form>`),
  });
}

function reviewPage({ p, data, isMinor, missing, resp, locked, profileOk }) {
  const sent = resp.status === 'enviado';
  const profileRows = [
    ['Nome', p.name], ['Como prefere ser chamado(a)', p.preferred_name], ['E-mail', p.email], ['WhatsApp', formatPhone(p.phone)],
    ['Data de nascimento', brDate(p.birth_date)], ['Cidade', p.city && `${p.city}, ${p.uf}`], ['Escola', p.school],
  ];
  return page({
    title: 'Revisar e enviar',
    body: participantShell(p, '', html`
  <div class="form-head">
    <div class="step"><span>Revisão</span><a href="/inicio">Ver todas as partes</a></div>
    <h1>${sent ? 'Suas respostas' : 'Revise antes de enviar'}</h1>
    <p class="muted">${sent ? `Enviado em ${brDateTime(resp.submitted_at)}. ${locked ? 'O prazo de edição terminou.' : 'Você pode editar qualquer parte até o prazo.'}` : 'Confira suas respostas. Para mudar algo, use “Editar” na parte correspondente.'}</p>
  </div>
  ${!sent && missing.length ? html`<div class="notice warn"><p><strong>Faltam ${missing.length} ${missing.length === 1 ? 'resposta obrigatória' : 'respostas obrigatórias'}:</strong></p>
    <ul style="margin:.4rem 0 0;padding-left:1.2rem">${missing.map(m => html`<li><a href="/formulario/${m.section}">Parte ${m.section}</a>: ${m.label}</li>`)}</ul></div>` : ''}
  ${F.SECTIONS.map(s => html`<section class="review-section">
    <header><h2>${s.n}. ${s.title}</h2>${locked ? '' : html`<a href="/formulario/${s.n}">Editar</a>`}</header>
    <dl>
      ${s.profile ? profileRows.map(([k, v]) => html`<div class="qa"><dt>${k}</dt><dd class="${v ? '' : 'empty'}">${v || 'Sem resposta'}</dd></div>`) : ''}
      ${F.visibleFields(s, isMinor).map(f => {
        const v = F.displayValue(f, data);
        const cls = v ? '' : f.required ? 'missing' : 'empty';
        return html`<div class="qa"><dt>${f.label}</dt><dd class="${cls}">${v || (f.required ? 'Falta responder' : 'Sem resposta')}</dd></div>`;
      })}
    </dl>
  </section>`)}
  ${sent ? html`<p><a class="btn secondary" href="/inicio">Voltar ao início</a></p>` : html`<form method="post" action="/formulario/enviar" class="form-nav">
    <a class="btn secondary" href="/formulario/${F.SECTIONS.length}">Voltar</a>
    <button class="btn" type="submit" ${missing.length ? raw('disabled') : ''}>Enviar formulário</button>
  </form>`}`),
  });
}

function myDataPage({ p, msg, error }) {
  const flash = msg && MESSAGES[msg];
  return page({
    title: 'Meus dados',
    body: participantShell(p, 'dados', html`
  ${notice(flash)}
  <h1>Meus dados</h1>
  <p class="muted">Para corrigir algum dado, edite a <a href="/formulario/1">parte 1 do formulário</a>.</p>
  <dl class="kv" style="margin-bottom:2rem">
    <dt>Nome</dt><dd>${p.name}</dd>
    <dt>E-mail de acesso</dt><dd>${p.email}</dd>
    <dt>WhatsApp</dt><dd>${formatPhone(p.phone)}</dd>
    <dt>Nascimento</dt><dd>${brDate(p.birth_date)} (${ageOn(p.birth_date)} anos)</dd>
    <dt>Cidade</dt><dd>${p.city}, ${p.uf}</dd>
    <dt>Escola</dt><dd>${p.school}</dd>
    <dt>Premiação</dt><dd>${p.prize}</dd>
  </dl>
  <h2>Trocar senha</h2>
  ${error ? html`<div class="notice error" role="alert"><p>${error}</p></div>` : ''}
  <form method="post" action="/meus-dados/senha" novalidate style="max-width:400px">
    <div class="field"><label for="atual">Senha atual</label><input id="atual" name="atual" type="password" autocomplete="current-password" required></div>
    <div class="field"><label for="nova">Nova senha</label><span class="help">Pelo menos 8 caracteres.</span><input id="nova" name="nova" type="password" autocomplete="new-password" minlength="8" required></div>
    <div class="field"><label for="confirma">Repita a nova senha</label><input id="confirma" name="confirma" type="password" autocomplete="new-password" required></div>
    <button class="btn" type="submit">Trocar senha</button>
  </form>`),
  });
}

// ---------- Desafio de dezembro ----------

// Lista de verificação final do enunciado (capítulo 6). Todos os itens são obrigatórios para enviar.
const CHECKLIST = [
  html`<code>PROBLEM_BRIEF.md</code> está preenchido com as minhas palavras: por que escolhi este problema primeiro, 1 ou 2 informações que ainda faltam do cliente, pelo menos 2 itens fora do escopo e os sinais de sucesso.`,
  html`<code>DECISION_LOG.md</code> tem pelo menos 3 registros em ordem cronológica, com data e hora, só com fatos e sem autoelogio, e a seção final “Pronto para Amanhã?” (o que a Dona Lúcia e o Carlos já podem usar amanhã e o que ainda não).`,
  html`<code>app/index.html</code> abre numa janela nova do navegador e o fluxo principal funciona. Se algo quebrou na última edição, registrei no <code>DECISION_LOG.md</code> quando acontece e o que tentei.`,
  html`Se o meu app usa build ou servidor (React, Next.js, Python etc.), o link do app no ar está preenchido acima e testado numa janela anônima.`,
  html`Os nomes dos arquivos estão corretos (<code>PROBLEM_BRIEF.md</code>, <code>DECISION_LOG.md</code>, <code>app/index.html</code>) e não sobrou arquivo temporário na entrega.`,
  html`Não há dado pessoal (nome completo, e-mail, telefone, CPF, escola) nem chave de API ou senha em nenhum arquivo enviado.`,
];

function windowText(win) {
  const o = brDateTime(win.open), c = brDateTime(win.close);
  return {
    sem_data: 'As datas do desafio ainda não foram definidas. O aviso sai no grupo do programa.',
    antes: `Abre em ${o} e encerra em ${c}, horário de Brasília.`,
    aberto: `Aberto até ${c}, horário de Brasília.`,
    encerrado: `Encerrado em ${c}.`,
  }[win.state];
}

const CHALLENGE_MESSAGES = {
  finalizado: { type: 'ok', text: 'Entrega enviada! Seus arquivos foram registrados. Até o encerramento, você ainda pode atualizar os arquivos e enviar de novo.' },
  fechado: { type: 'warn', text: 'O desafio não está aberto agora, por isso a entrega não foi registrada.' },
};

function challengePage({ p, settings, win, sub, files = [], drafts = {}, templates = {}, materials = { pdf: null, starter: [] }, hasMaterialsScheduled = false, summary, msg, error, form }) {
  const open = win.state === 'aberto';
  const released = win.state === 'aberto' || win.state === 'encerrado';
  const live = form ? form.live : (sub && sub.live_url) || '';
  const checked = i => form ? form.checked[i] : false;
  const sum = summary || CF.submissionSummary(files);
  const missing = sum.missing(!!live.trim());
  const canSubmit = open && missing.length === 0;
  const dis = open ? '' : raw('disabled');
  const pbFile = files.find(f => f.path === 'PROBLEM_BRIEF.md');
  const dlFile = files.find(f => f.path === 'DECISION_LOG.md');
  const appFiles = files.filter(f => f.path.startsWith('app/'));
  const filesJson = files.map(f => ({ path: f.path, size_bytes: Number(f.size_bytes), size_fmt: CF.formatBytes(f.size_bytes) }));
  const packetHref = released ? (materials.pdf ? '/desafio/enunciado.pdf' : settings.challenge_packet_url || '') : '';
  const hasStarter = released && materials.starter && materials.starter.length > 0;

  return page({
    title: 'Desafio de dezembro',
    scripts: open ? ['challenge.js'] : [],
    body: participantShell(p, 'desafio', html`
  ${notice(msg && CHALLENGE_MESSAGES[msg])}
  <div class="hello"><h1>Desafio de dezembro</h1>
    <p>Desafio individual de 3 dias. Você lê a entrevista com a Marmitaria da Dona Lúcia, escolhe o problema que vale resolver primeiro, constrói um app web com ajuda de IA e registra as suas decisões. Depois da entrega, há uma conversa individual de cerca de 20 minutos.</p>
    <p class="muted">A IA escreve o código. Você decide e confere.</p></div>

  <div class="status-card">
    <h2>${{ sem_data: 'Datas a definir', antes: 'Ainda não abriu', aberto: 'Aberto', encerrado: 'Encerrado' }[win.state]}
      ${sub && sub.submitted_at ? html` <span class="pill ok">Entrega enviada</span>` : ''}</h2>
    <p class="muted">${windowText(win)}${open ? ' Suba os arquivos e clique em Enviar entrega pelo menos 30 minutos antes: no encerramento, o envio trava sozinho.' : ''}</p>
    ${sub && sub.submitted_at ? html`<p class="small">Último envio em ${brDateTime(sub.submitted_at)}.</p>` : ''}
    ${released && (packetHref || hasStarter) ? html`<div class="upload-actions" style="margin-top:.25rem">
      ${packetHref ? html`<a class="btn secondary" href="${packetHref}" target="_blank" rel="noopener">Abrir o enunciado (PDF)</a>` : ''}
      ${hasStarter ? html`<a class="btn secondary" href="/desafio/pasta-inicial.zip">Baixar pasta inicial (.zip)</a>` : ''}
    </div>
    <p class="small muted" style="margin-top:.6rem">O enunciado é a única referência oficial do desafio.${hasStarter ? ' A pasta inicial já traz os modelos de PROBLEM_BRIEF.md, DECISION_LOG.md e app/index.html.' : ''}</p>`
    : (!released && hasMaterialsScheduled ? html`<p class="small muted" style="margin-top:.4rem">O enunciado e a pasta inicial aparecem aqui automaticamente quando o desafio abrir.</p>` : '')}
  </div>

  <section id="challenge-upload" data-open="${open ? '1' : '0'}">
    <h2>Seus arquivos da entrega</h2>
    <p class="muted">Você não precisa criar conta no GitHub nem usar Git. Envie os seus arquivos direto por aqui — eles ficam salvos como rascunho e você pode atualizar quantas vezes quiser até o encerramento.</p>
    <div id="upload-status" aria-live="polite"></div>

    <div class="upload-card">
      <div class="upload-head">
        <div>
          <h3>1. <code>PROBLEM_BRIEF.md</code></h3>
          <p class="muted small" style="margin:0">As 5 partes da análise do problema, escritas por você antes de pedir código à IA.</p>
        </div>
        <span class="pill ${pbFile ? 'ok' : 'warn'}" id="pill-problem">${pbFile ? `Enviado · ${CF.formatBytes(pbFile.size_bytes)}` : 'Pendente'}</span>
      </div>
      <div class="upload-actions">
        ${open ? html`<label class="btn secondary small file-btn">Enviar arquivo (.md ou .txt)<input type="file" id="file-problem" accept=".md,.txt,text/markdown,text/plain"></label>` : ''}
        <a class="btn quiet small" id="dl-problem" href="/desafio/arquivo?path=PROBLEM_BRIEF.md" ${pbFile ? '' : raw('hidden')}>Baixar arquivo enviado</a>
      </div>
      ${open ? html`<details class="inline" style="margin-top:.5rem"><summary>Ou escrever / colar o texto aqui</summary>
        <div class="field" style="margin-bottom:.6rem"><label class="sr-only" for="text-problem">Conteúdo de PROBLEM_BRIEF.md</label>
          <textarea id="text-problem" style="min-height:160px" placeholder="Cole ou escreva aqui o seu PROBLEM_BRIEF.md">${drafts.problemBrief || ''}</textarea></div>
        <div class="upload-actions">
          <button class="btn secondary small" type="button" data-save-doc="PROBLEM_BRIEF.md">Salvar PROBLEM_BRIEF.md</button>
          ${templates.problemBrief ? html`<button class="btn quiet small" type="button" data-load-template="problemBrief">Carregar modelo</button>` : ''}
        </div>
      </details>` : ''}
    </div>

    <div class="upload-card">
      <div class="upload-head">
        <div>
          <h3>2. <code>DECISION_LOG.md</code></h3>
          <p class="muted small" style="margin:0">O registro das suas decisões em ordem cronológica e os limites do app.</p>
        </div>
        <span class="pill ${dlFile ? 'ok' : 'warn'}" id="pill-decision">${dlFile ? `Enviado · ${CF.formatBytes(dlFile.size_bytes)}` : 'Pendente'}</span>
      </div>
      <div class="upload-actions">
        ${open ? html`<label class="btn secondary small file-btn">Enviar arquivo (.md ou .txt)<input type="file" id="file-decision" accept=".md,.txt,text/markdown,text/plain"></label>` : ''}
        <a class="btn quiet small" id="dl-decision" href="/desafio/arquivo?path=DECISION_LOG.md" ${dlFile ? '' : raw('hidden')}>Baixar arquivo enviado</a>
      </div>
      ${open ? html`<details class="inline" style="margin-top:.5rem"><summary>Ou escrever / colar o texto aqui</summary>
        <div class="field" style="margin-bottom:.6rem"><label class="sr-only" for="text-decision">Conteúdo de DECISION_LOG.md</label>
          <textarea id="text-decision" style="min-height:160px" placeholder="Cole ou escreva aqui o seu DECISION_LOG.md">${drafts.decisionLog || ''}</textarea></div>
        <div class="upload-actions">
          <button class="btn secondary small" type="button" data-save-doc="DECISION_LOG.md">Salvar DECISION_LOG.md</button>
          ${templates.decisionLog ? html`<button class="btn quiet small" type="button" data-load-template="decisionLog">Carregar modelo</button>` : ''}
        </div>
      </details>` : ''}
    </div>

    <div class="upload-card">
      <div class="upload-head">
        <div>
          <h3>3. Pasta <code>app/</code> (seu aplicativo)</h3>
          <p class="muted small" style="margin:0">Envie a pasta do seu app (com <code>index.html</code>, CSS, JS e imagens) ou adicione arquivos soltos.</p>
        </div>
        <span class="pill ${sum.hasAppIndex ? 'ok' : 'warn'}" id="pill-app">${sum.hasAppIndex
          ? `${appFiles.length} ${appFiles.length === 1 ? 'arquivo' : 'arquivos'} · index.html ok`
          : appFiles.length ? `${appFiles.length} arquivo(s) · falta index.html` : 'Pendente'}</span>
      </div>
      ${open ? html`<div class="dropzone" id="dropzone">
        <p style="margin:0 0 .65rem"><strong>Arraste a pasta ou os arquivos para cá</strong> ou escolha abaixo:</p>
        <div class="upload-actions">
          <label class="btn secondary small file-btn">Enviar pasta inteira<input type="file" id="file-folder" webkitdirectory multiple></label>
          <label class="btn secondary small file-btn">Adicionar arquivos<input type="file" id="file-app" multiple></label>
          <button class="btn quiet small" type="button" id="clear-app" ${appFiles.length ? '' : raw('hidden')}>Limpar pasta app/</button>
        </div>
        <p class="muted small" style="margin:.6rem 0 0">Dica: se você enviar a pasta inteira do projeto (com <code>PROBLEM_BRIEF.md</code>, <code>DECISION_LOG.md</code> e <code>app/</code>), o portal organiza tudo nos lugares certos. Limite: 15 MB no total.</p>
      </div>` : ''}
      <div id="app-file-list">
        ${appFiles.length ? html`<ul class="file-list">${appFiles.map(f => html`<li>
          <a href="/desafio/arquivo?path=${encodeURIComponent(f.path)}" class="file-name"><code>${f.path}</code></a>
          <span class="file-meta"><span class="muted small num">${CF.formatBytes(f.size_bytes)}</span>${open ? html`<button type="button" class="btn quiet small" data-remove-path="${f.path}">Remover</button>` : ''}</span>
        </li>`)}</ul>
        <p class="muted small" style="margin:.4rem 0 0">Total na entrega: ${sum.count} ${sum.count === 1 ? 'arquivo' : 'arquivos'} (${CF.formatBytes(sum.totalBytes)} de 15 MB).</p>`
        : html`<p class="muted small" style="margin:.5rem 0 0">Nenhum arquivo em <code>app/</code> ainda.</p>`}
      </div>
    </div>

    <p class="muted small">Não envie dados pessoais, chaves de API, senhas, arquivos temporários (<code>node_modules</code>, <code>.env</code>) nem conversas exportadas da IA.</p>
    <script type="application/json" id="challenge-files-data">${raw(JSON.stringify(filesJson).replace(/</g, '\\u003c'))}</script>
    ${open && (templates.problemBrief || templates.decisionLog) ? html`<script type="application/json" id="challenge-templates-data">${raw(JSON.stringify(templates).replace(/</g, '\\u003c'))}</script>` : ''}
  </section>

  <section>
    <h2>Enviar a entrega</h2>
    <p class="muted">Subir os arquivos acima salva um rascunho. A entrega só conta depois que você confirma a lista abaixo e clica em <strong>Enviar entrega</strong> antes do encerramento.</p>
    ${error ? html`<div class="notice error" role="alert"><p>${error}</p></div>` : ''}
    ${!open ? html`<div class="notice warn"><p>${win.state === 'encerrado' ? 'O desafio foi encerrado. A página fica só para consulta.' : 'O envio de arquivos e o botão Enviar entrega liberam quando o desafio abrir.'}</p></div>` : ''}
    <div class="notice warn" id="missing-files-box" ${open && missing.length ? '' : raw('hidden')}>
      ${open && missing.length ? html`<p><strong>Antes de enviar, suba os arquivos que faltam:</strong> ${missing.map((m, i) => html`${i ? ', ' : ''}<code>${m}</code>`)}.</p>` : ''}
    </div>
    <form method="post" action="/desafio" novalidate>
      <div class="field">
        <label for="live_url">Link do app no ar <span class="req">(opcional)</span></label>
        <span class="help" id="live-help">Obrigatório só se o seu app precisa de build ou servidor (React, Next.js, Python etc.). Para um <code>app/index.html</code> que abre direto no navegador, deixe em branco. Se publicar (Netlify Drop, Vercel, GitHub Pages etc.), teste o link numa janela anônima.</span>
        <input id="live_url" name="live_url" type="url" inputmode="url" maxlength="500" placeholder="https://" value="${live}" aria-describedby="live-help" ${dis}>
      </div>
      <fieldset class="field">
        <legend>Antes de enviar, confirme cada item</legend>
        <div class="choices">
          ${CHECKLIST.map((item, i) => html`<label class="choice"><input type="checkbox" name="c${i}" value="1" ${checked(i) ? raw('checked') : ''} ${dis}> <span>${item}</span></label>`)}
        </div>
      </fieldset>
      <button class="btn" id="submit-btn" type="submit" ${canSubmit ? '' : raw('disabled')}>${sub && sub.submitted_at ? 'Enviar de novo' : 'Enviar entrega'}</button>
      ${open ? html`<p class="small muted" style="margin-top:.6rem">Até o encerramento, você pode atualizar os arquivos e enviar de novo. Vale o último envio.</p>` : ''}
    </form>
  </section>

  <section>
    <h2>Depois da entrega</h2>
    <p>Uma conversa individual e online de cerca de 20 minutos. Você abre o seu app e mostra como ele funciona, e conversamos sobre por que escolheu o problema, como conferiu o que a IA fez e o que o app ainda não aguenta. Não precisa de apresentação, e não se usa IA durante a conversa. Se você estiver no celular ou num computador compartilhado, a equipe abre o seu app e compartilha a tela enquanto você diz onde clicar.</p>
  </section>`),
  });
}

module.exports = { challengePage, windowText, CHECKLIST, loginPage, forgotPage, firstAccessPage, homePage, programPage, sectionPage, reviewPage, myDataPage, privacyText };
