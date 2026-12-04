/**
 * Testa o cadastro de paciente dentro do formulário de horário.
 *
 * A lógica da busca é reexecutada aqui contra um DOM de mentira, para valer
 * como teste de comportamento e não só de texto do arquivo.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const js = fs.readFileSync(PRONT + '/JavaScript.html', 'utf8');
const html = fs.readFileSync(PRONT + '/Index.html', 'utf8');

let falhas = 0;
function ok(nome, cond, extra) {
  console.log((cond ? '  ok   ' : '  FALHA') + ' ' + nome + (extra ? ' — ' + extra : ''));
  if (!cond) falhas++;
}

/* ============================================================
   1. A tela tem o que o código precisa
   ============================================================ */
console.log('1. Formulário');
['h-paciente', 'h-sugestoes', 'h-paciente-hint', 'h-novo', 'h-novo-tel',
 'h-novo-origem-pills'].forEach((id) => {
  ok('existe #' + id, html.indexOf('id="' + id + '"') > -1);
});
ok('o bloco do paciente novo começa escondido',
   /<div id="h-novo" class="novo-bloco" hidden>/.test(html));
ok('datalist removido do HTML', html.indexOf('datalist') === -1);
ok('datalist removido do JS', js.indexOf('renderDatalist') === -1);

/* ============================================================
   2. Busca e cadastro, rodando de verdade
   ============================================================ */
console.log('');
console.log('2. Comportamento da busca');

function montarDom() {
  const els = {};
  function el(id) {
    if (!els[id]) {
      els[id] = {
        id, value: '', textContent: '', innerHTML: '', hidden: false,
        filhos: [], focado: false,
        focus() { this.focado = true; },
        appendChild(c) { this.filhos.push(c); this.innerHTML += c.textContent; },
        set innerHTMLReset(v) {}
      };
    }
    return els[id];
  }
  // innerHTML = '' tem que limpar os filhos também
  return {
    el,
    limpar(id) { const e = el(id); e.filhos = []; e.innerHTML = ''; }
  };
}

function cenario(pacientes) {
  const dom = montarDom();
  const $ = (id) => dom.el(id);
  const state = {
    boot: { origens: ['Consultório próprio', 'Consultório da tia', 'Parceria Smile'] },
    pacientes: pacientes.slice(),
    horario: { pacienteId: null, procedimento: null, novoNome: null,
               novoOrigem: 'Consultório próprio' }
  };
  const criados = [];

  function pacienteById(id) {
    return state.pacientes.filter((p) => p.id === id)[0] || null;
  }
  function botao() {
    const b = { type: '', className: '', textContent: '', _click: null, filhos: [],
                appendChild(c) { this.filhos.push(c); },
                addEventListener(ev, fn) { if (ev === 'click') this._click = fn; } };
    return b;
  }
  const document = { createElement: botao };
  function renderPills(boxId, itens, sel) { $(boxId).textContent = itens.join('|') + ' :: ' + sel; }

  // --- as três funções, extraídas do arquivo ---
  function pegar(nome) {
    const ini = js.indexOf('function ' + nome + '(');
    if (ini < 0) throw new Error('não achei ' + nome);
    let i = js.indexOf('{', ini), prof = 0;
    for (; i < js.length; i++) {
      if (js[i] === '{') prof++;
      else if (js[i] === '}' && --prof === 0) break;
    }
    return js.slice(ini, i + 1);
  }
  const fonte = ['renderBuscaPaciente', 'escolherPaciente', 'abrirNovoNoHorario',
                 'renderNovoOrigemPills', 'detalheHomonimo', 'recadoEscolhido',
                 'botaoOutraPessoa', 'idade', 'isoToLocal'].map(pegar).join('\n\n');

  const api = new Function('$', 'state', 'pacienteById', 'document', 'renderPills', 'dom',
    fonte + '\nreturn { renderBuscaPaciente, escolherPaciente, abrirNovoNoHorario };'
  )($, state, pacienteById, document, renderPills, dom);

  // innerHTML = '' precisa zerar os filhos de verdade
  const origRender = api.renderBuscaPaciente;
  function renderBusca() {
    dom.limpar('h-sugestoes');
    const sug = $('h-sugestoes');
    Object.defineProperty(sug, 'innerHTML', {
      configurable: true,
      get() { return this._html || ''; },
      set(v) { this._html = v; if (v === '') this.filhos = []; }
    });
    origRender();
    return sug.filhos;
  }

  return { $, state, renderBusca, api, criados, dom };
}

const PACIENTES = [
  { id: 'P1', nome: 'Marina Souza', telefone: '(11) 98888-1234', origem: 'Consultório próprio' },
  { id: 'P2', nome: 'Mariana Lima', telefone: '', origem: 'Consultório da tia' },
  { id: 'P3', nome: 'Pedro Alves', telefone: '(11) 97777-0000', origem: 'Parceria Smile' }
];

// -- campo vazio
let c = cenario(PACIENTES);
c.$('h-paciente').value = '';
let sug = c.renderBusca();
ok('campo vazio: nenhuma sugestão e nenhum cadastro aberto',
   sug.length === 0 && c.$('h-novo').hidden === true && c.state.horario.novoNome === null);

// -- duas letras
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Ma';
sug = c.renderBusca();
ok('duas letras: sugere os dois Marinas, sem oferecer cadastro',
   sug.length === 2 && sug.every((b) => !b.className.includes('novo')),
   sug.map((b) => b.textContent).join(', '));
// O recado não pode mandar cadastrar antes de o botão de cadastrar existir.
ok('duas letras com resultado: manda tocar, sem falar de cadastro',
   c.$('h-paciente-hint').textContent === 'Toque no paciente.',
   c.$('h-paciente-hint').textContent);

c = cenario(PACIENTES);
c.$('h-paciente').value = 'Zu';
sug = c.renderBusca();
ok('duas letras sem resultado: pede mais letras e não oferece cadastro',
   sug.length === 0 &&
   c.$('h-paciente-hint').textContent.indexOf('três letras') > -1,
   c.$('h-paciente-hint').textContent);

// -- prefixo de um nome existente: cadastro aparece, mas não se impõe
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Mari';
sug = c.renderBusca();
ok('"Mari": sugere os dois e oferece cadastrar',
   sug.length === 3 && sug[2].className.includes('novo'));
ok('"Mari": o cadastro NÃO abre sozinho (ela pode estar digitando quem existe)',
   c.$('h-novo').hidden === true && c.state.horario.novoNome === null);

// -- nome exato seleciona na hora
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Marina Souza';
c.renderBusca();
ok('nome exato: seleciona o paciente', c.state.horario.pacienteId === 'P1');
ok('nome exato: mostra o telefone',
   c.$('h-paciente-hint').textContent.indexOf('98888-1234') > -1);

// -- exato sem acento/caixa diferente
c = cenario(PACIENTES);
c.$('h-paciente').value = 'marina souza';
c.renderBusca();
ok('maiúscula/minúscula não atrapalha', c.state.horario.pacienteId === 'P1');
ok('o campo é corrigido para o nome do cadastro',
   c.$('h-paciente').value === 'Marina Souza');

// -- paciente sem telefone avisa
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Mariana Lima';
c.renderBusca();
ok('paciente sem telefone: avisa que o lembrete não sai',
   c.$('h-paciente-hint').textContent.indexOf('lembrete não vai sair') > -1);

// -- tocar numa sugestão escolhe
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Mari';
sug = c.renderBusca();
sug[0]._click();
ok('tocar na sugestão escolhe o paciente e preenche o campo',
   c.state.horario.pacienteId && c.$('h-paciente').value === sug[0].textContent,
   c.$('h-paciente').value);

// -- nome novo de verdade
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Helena Costa';
sug = c.renderBusca();
ok('nome novo: só o botão de cadastrar',
   sug.length === 1 && sug[0].className.includes('novo'));
ok('nome novo: o botão mostra o nome digitado',
   sug[0].textContent === '+ Cadastrar Helena Costa', sug[0].textContent);
ok('nome novo: avisa que não achou',
   c.$('h-paciente-hint').textContent.indexOf('Nenhum paciente') > -1);

// -- tocar em cadastrar abre o bloco
sug[0]._click();
ok('tocar em cadastrar abre o bloco', c.$('h-novo').hidden === false);
ok('guarda o nome a cadastrar', c.state.horario.novoNome === 'Helena Costa');
ok('vai direto para o telefone', c.$('h-novo-tel').focado === true);
ok('origem já vem marcada',
   c.$('h-novo-origem-pills').textContent.indexOf(':: Consultório próprio') > -1);
ok('não deixa paciente escolhido pendurado', c.state.horario.pacienteId === null);

// -- mudou o nome depois de abrir o cadastro
c.$('h-paciente').value = 'Helena Costab';
c.renderBusca();
ok('mexeu no nome depois de abrir: fecha o cadastro para não gravar nome errado',
   c.$('h-novo').hidden === true && c.state.horario.novoNome === null);

// -- escolher alguém depois de abrir o cadastro
c = cenario(PACIENTES);
c.$('h-paciente').value = 'Helena Costa';
c.renderBusca()[0]._click();
c.api.escolherPaciente(PACIENTES[2]);
ok('escolher um paciente existente cancela o cadastro',
   c.$('h-novo').hidden === true && c.state.horario.novoNome === null &&
   c.state.horario.pacienteId === 'P3');

/* ============================================================
   2b. Homônimos

   Com duas "Maria Silva", escolher errado manda o horário para a ficha
   errada e o lembrete para o telefone de outra pessoa.
   ============================================================ */
console.log('');
console.log('2b. Homônimos');

const HOMO = [
  { id: 'P10', nome: 'Maria Silva', telefone: '(11) 91111-1111',
    origem: 'Consultório próprio', nascimento: '1980-05-10' },
  { id: 'P11', nome: 'Maria Silva', telefone: '(11) 92222-2222',
    origem: 'Consultório da tia', nascimento: '2015-03-01' },
  { id: 'P12', nome: 'Maria Silva Santos', telefone: '(11) 93333-3333',
    origem: 'Consultório próprio' },
  { id: 'P3', nome: 'Pedro Alves', telefone: '(11) 97777-0000', origem: 'Parceria Smile' }
];
const det = (b) => (b && b.filhos && b.filhos[0] && b.filhos[0].textContent) || '';
const recado = (cc) => cc.$('h-paciente-hint').textContent;

c = cenario(HOMO);
c.$('h-paciente').value = 'Maria Silva';
sug = c.renderBusca();
ok('dois com o mesmo nome: NÃO escolhe sozinho', c.state.horario.pacienteId === null);
const mesmos = sug.filter((b) => b.className.indexOf('com-det') > -1);
ok('lista os dois, cada um com detalhe', mesmos.length === 2,
   sug.map((b) => b.className + ':' + b.textContent).join(', '));
ok('o detalhe traz o telefone de cada um',
   det(mesmos[0]).indexOf('91111-1111') > -1 && det(mesmos[1]).indexOf('92222-2222') > -1,
   det(mesmos[0]) + ' | ' + det(mesmos[1]));
ok('o detalhe traz idade e origem quando existem',
   /anos/.test(det(mesmos[1])) && det(mesmos[1]).indexOf('Consultório da tia') > -1,
   det(mesmos[1]));
ok('os de nome igual vêm antes dos parecidos',
   sug[0].className.indexOf('com-det') > -1 && sug[1].className.indexOf('com-det') > -1);
const santos = sug.filter((b) => b.textContent === 'Maria Silva Santos')[0];
ok('nome que não se repete continua pílula simples, sem detalhe',
   santos && santos.className === 'sug' && santos.filhos.length === 0);
ok('o recado diz quantos são e manda conferir pelo telefone',
   /2 pacientes com esse nome/.test(recado(c)) && /telefone/.test(recado(c)), recado(c));
const cad = sug[sug.length - 1];
ok('cadastrar vira "outra pessoa com este nome"',
   cad.className.indexOf('novo') > -1 &&
   cad.textContent === '+ Cadastrar outra pessoa com este nome', cad.textContent);

mesmos[1]._click();
ok('tocar no segundo escolhe o segundo, não o primeiro',
   c.state.horario.pacienteId === 'P11');
ok('o recado mostra o telefone do escolhido', recado(c).indexOf('92222-2222') > -1);
ok('escolha feita por ela não traz o atalho de cadastrar',
   c.$('h-sugestoes').filhos.length === 0 && c.state.horario.escolhaAutomatica === false);

c = cenario(HOMO);
c.$('h-paciente').value = 'maria silva';
c.renderBusca();
ok('com letra minúscula também não escolhe sozinho', c.state.horario.pacienteId === null);

c = cenario([
  { id: 'J1', nome: 'João Lima', telefone: '', origem: 'Consultório próprio' },
  { id: 'J2', nome: 'João Lima', telefone: '', origem: 'Parceria Smile' }
]);
c.$('h-paciente').value = 'João Lima';
sug = c.renderBusca().filter((b) => b.className.indexOf('com-det') > -1);
ok('homônimos sem telefone: o detalhe diz "sem telefone" e a origem separa',
   det(sug[0]).indexOf('sem telefone') > -1 &&
   det(sug[0]).indexOf('Consultório próprio') > -1 &&
   det(sug[1]).indexOf('Parceria Smile') > -1, det(sug[0]) + ' | ' + det(sug[1]));

const MUITOS = [
  { id: 'E1', nome: 'Ana', telefone: '1', origem: '' },
  { id: 'E2', nome: 'Ana', telefone: '2', origem: '' }
];
['Ana B', 'Ana C', 'Ana D', 'Ana E', 'Ana F', 'Ana G', 'Ana H'].forEach((n, i) => {
  MUITOS.push({ id: 'X' + i, nome: n, telefone: '', origem: '' });
});
c = cenario(MUITOS);
c.$('h-paciente').value = 'Ana';
sug = c.renderBusca().filter((b) => b.className.indexOf('novo') === -1);
ok('o corte em 6 nunca deixa de fora um de nome igual',
   sug.length === 6 && sug[0].textContent === 'Ana' && sug[1].textContent === 'Ana',
   sug.map((b) => b.textContent).join(', '));

/* O caso que CRIA homônimos: só existe um Pedro Alves, e quem chama no
   WhatsApp é outro Pedro Alves. Sem atalho, o app escolheria o antigo. */
c = cenario(HOMO);
c.$('h-paciente').value = 'Pedro Alves';
sug = c.renderBusca();
ok('nome único: continua escolhendo sozinho', c.state.horario.pacienteId === 'P3');
ok('nome único: vem junto o atalho para cadastrar outra pessoa',
   sug.length === 1 && sug[0].textContent === '+ Cadastrar outra pessoa com este nome',
   sug.map((b) => b.textContent).join(', '));
sug[0]._click();
ok('tocar no atalho abre o cadastro com o mesmo nome',
   c.state.horario.novoNome === 'Pedro Alves' && c.$('h-novo').hidden === false);
ok('e larga o paciente antigo', c.state.horario.pacienteId === null);
c.renderBusca();
ok('passar de novo pela busca com o mesmo nome NÃO volta a escolher o antigo',
   c.state.horario.pacienteId === null && c.state.horario.novoNome === 'Pedro Alves' &&
   c.$('h-novo').hidden === false);
c.$('h-paciente').value = 'Pedro Alvesx';
c.renderBusca();
ok('mexeu no nome: o cadastro fecha, como antes',
   c.state.horario.novoNome === null && c.$('h-novo').hidden === true);

/* ============================================================
   3. Gravação: cadastra e só então marca
   ============================================================ */
console.log('');
console.log('3. Gravação');
const salvar = js.slice(js.indexOf("$('btn-salvar-horario')"),
                        js.indexOf('function recarregarAgenda'));

ok('aceita paciente escolhido OU novo',
   /if \(!state\.horario\.pacienteId && !state\.horario\.novoNome\)/.test(salvar));
ok('com paciente escolhido, marca direto',
   /if \(state\.horario\.pacienteId\) \{\s*marcar\(state\.horario\.pacienteId\);/.test(salvar));
ok('com paciente novo, savePaciente vem antes',
   salvar.indexOf('.savePaciente(novo)') > -1 &&
   salvar.indexOf('marcar(res.id)') < salvar.indexOf('.savePaciente(novo)'));
ok('o horário só é marcado com o id que voltou do cadastro',
   /marcar\(res\.id\);/.test(salvar));
ok('o paciente novo entra na lista em memória',
   /registrarPacienteLocal\(\{/.test(salvar));
ok('falha no cadastro não marca o horário',
   /\.withFailureHandler\(falhou\)\s*\.savePaciente\(novo\)/.test(salvar));
ok('falha devolve o botão', /btn\.textContent = 'Salvar horário';/.test(salvar));
ok('o telefone vai sem espaço sobrando', /\$\('h-novo-tel'\)\.value\.trim\(\)/.test(salvar));
ok('a origem escolhida é usada', /origem: state\.horario\.novoOrigem/.test(salvar));

/* ============================================================
   4. CSS
   ============================================================ */
console.log('');
console.log('4. Estilo');
const css = fs.readFileSync(PRONT + '/Stylesheet.html', 'utf8');
['.sugestoes', '.sug', '.sug.novo', '.novo-bloco', '.sug.com-det', '.sug-det'].forEach((c2) => {
  ok('existe regra para ' + c2, css.indexOf(c2) > -1);
});

console.log('');
console.log(falhas === 0 ? '>>> TODOS OS TESTES PASSARAM' : '>>> ' + falhas + ' FALHA(S)');
process.exit(falhas === 0 ? 0 : 1);
