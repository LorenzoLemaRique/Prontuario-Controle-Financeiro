/**
 * Testes das correções da terceira revisão (29/11/2026):
 *
 *   1. getSpreadsheet_ do FINANCEIRO nunca troca a planilha dela por outra
 *   4. a aba de fábrica "Página1" (conta em português) também é removida,
 *      nos dois apps — e só quando está vazia e não é a única
 *
 * (O item 2, o rótulo "lembrete pendente", está em testes-lembretes.js,
 * seção 9. O item 3 é texto da página de instalação.)
 *
 * Executa as funções de verdade, extraídas dos Code.gs, contra dublês das
 * APIs do Apps Script. Nada roda no Apps Script.
 *
 * Uso: node testes-revisao3.js "<pasta do prontuário>" "<pasta do financeiro>"
 */
const fs = require('fs');

const PRONT = process.argv[2];
const FIN = process.argv[3];
const gsP = fs.readFileSync(PRONT + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');
const gsF = fs.readFileSync(FIN + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');

let falhas = 0;
function ok(nome, cond, extra) {
  console.log((cond ? '  ok   ' : '  FALHA') + ' ' + nome + (extra ? ' — ' + extra : ''));
  if (!cond) falhas++;
}

function extrai(src, nome) {
  const ini = src.indexOf('function ' + nome + '(');
  if (ini < 0) throw new Error('não achei ' + nome);
  let i = src.indexOf('{', ini), prof = 0;
  for (; i < src.length; i++) {
    if (src[i] === '{') prof++;
    else if (src[i] === '}' && --prof === 0) break;
  }
  return src.slice(ini, i + 1);
}
function tem(src, nome) { return src.indexOf('function ' + nome + '(') > -1; }
function carregaVarias(src, nomes, extras) {
  const corpo = nomes.map((n) => extrai(src, n)).join('\n\n');
  return new Function(...Object.keys(extras || {}),
    corpo + '\nreturn { ' + nomes.join(', ') + ' };'
  )(...Object.values(extras || {}));
}

/* Constantes do topo do Code.gs do financeiro, lidas de lá. */
const KF = new Function(
  gsF.slice(0, gsF.indexOf('function doGet()')).replace(/^\/\*[\s\S]*?\*\//, '') +
  '\nreturn { PROP_SPREADSHEET_ID, SPREADSHEET_NAME };'
)();

const Logger = { log() {} };

/* ============================================================
   1. getSpreadsheet_ do financeiro
   ============================================================ */
console.log('1. financeiro: falha ao abrir nunca cria nem troca a planilha');

function cenarioFin(o) {
  const log = { create: 0, setProperty: [], sleep: 0, abriu: 0, estrutura: 0, ativa: 0 };
  let tentativas = 0;
  const props = {
    getProperty: (k) => (k === KF.PROP_SPREADSHEET_ID ? o.idSalvo || null : null),
    setProperty: (k, v) => log.setProperty.push([k, v])
  };
  const doubles = {
    PropertiesService: { getScriptProperties: () => props },
    SpreadsheetApp: {
      openById(id) {
        tentativas++;
        if (tentativas <= (o.falhasAoAbrir || 0)) {
          throw new Error('Serviço Planilhas falhou ao acessar o documento');
        }
        log.abriu++;
        return { id: id, getId: () => id };
      },
      create() {
        log.create++;
        return { id: 'NOVA', getId: () => 'NOVA' };
      },
      getActiveSpreadsheet() {
        log.ativa++;
        return o.vinculada ? { id: 'VINCULADA', getId: () => 'VINCULADA' } : null;
      }
    },
    Utilities: { sleep() { log.sleep++; } },
    Logger: Logger,
    ensureStructure_() {
      log.estrutura++;
      if (o.estruturaFalha) throw new Error('falha passageira na estrutura');
    },
    PROP_SPREADSHEET_ID: KF.PROP_SPREADSHEET_ID,
    SPREADSHEET_NAME: KF.SPREADSHEET_NAME
  };
  // No código antigo a função auxiliar não existe; o teste roda assim mesmo,
  // para mostrar a falha em vez de quebrar.
  const nomes = ['getSpreadsheet_'].concat(tem(gsF, 'abrirPlanilhaSalva_') ? ['abrirPlanilhaSalva_'] : []);
  const m = carregaVarias(gsF, nomes, doubles);
  let ss = null, erro = null;
  try { ss = m.getSpreadsheet_(); } catch (e) { erro = e; }
  return { ss, erro, log };
}

{
  let r = cenarioFin({ idSalvo: 'HISTORICO' });
  ok('ID salvo e abre: devolve a planilha dela', r.ss && r.ss.id === 'HISTORICO');
  ok('ID salvo e abre: não cria nada nem regrava o ID',
     r.log.create === 0 && r.log.setProperty.length === 0);

  r = cenarioFin({ idSalvo: 'HISTORICO', falhasAoAbrir: 1 });
  ok('falha passageira: a segunda tentativa abre a planilha dela',
     r.ss && r.ss.id === 'HISTORICO' && r.log.sleep === 1);
  ok('falha passageira: não cria planilha', r.log.create === 0);

  r = cenarioFin({ idSalvo: 'HISTORICO', falhasAoAbrir: 99 });
  ok('falha que persiste: o erro sobe', !!r.erro);
  ok('falha que persiste: NÃO cria planilha nova', r.log.create === 0);
  ok('falha que persiste: NÃO troca o ID salvo', r.log.setProperty.length === 0);
  ok('o recado é para ela, sem jargão, e diz que nada se perdeu',
     !!r.erro && /tente de novo/i.test(r.erro.message) &&
     /nada foi perdido/i.test(r.erro.message), r.erro && r.erro.message);
  ok('tenta só duas vezes, para não segurar a tela', r.log.sleep === 1);

  // Projeto vinculado a outra planilha: com ID salvo, a vinculada também não
  // pode tomar o lugar do histórico em silêncio.
  r = cenarioFin({ idSalvo: 'HISTORICO', falhasAoAbrir: 99, vinculada: true });
  ok('falha que persiste num projeto vinculado: não troca pela vinculada',
     !!r.erro && r.log.setProperty.length === 0 && !(r.ss && r.ss.id === 'VINCULADA'));

  r = cenarioFin({ idSalvo: 'HISTORICO', estruturaFalha: true });
  ok('erro depois de abrir (na estrutura) também não cria planilha',
     !!r.erro && r.log.create === 0 && r.log.setProperty.length === 0);

  r = cenarioFin({ idSalvo: null });
  ok('sem ID nenhum (primeira vez): cria, como antes', r.log.create === 1);
  ok('sem ID nenhum: grava o ID da planilha criada',
     r.log.setProperty.length === 1 && r.log.setProperty[0][1] === 'NOVA');

  r = cenarioFin({ idSalvo: null, vinculada: true });
  ok('sem ID e vinculado: usa a planilha vinculada, como antes',
     r.ss && r.ss.id === 'VINCULADA' && r.log.create === 0 &&
     r.log.setProperty.length === 1 && r.log.setProperty[0][1] === 'VINCULADA');

  ok('o código não cai mais no fluxo de criação de dentro de um catch',
     !/catch \(e\) \{\s*\/\/ Planilha apagada ou sem acesso: segue para o fluxo de criação/.test(gsF));
}
console.log('');

/* ============================================================
   4. A aba de fábrica: Sheet1, Planilha1 e Página1
   ============================================================ */
console.log('4. a aba vazia que o Google cria junto sai, em qualquer idioma');

/** Planilha em memória com abas que registram se foram apagadas. */
function ssAbas(abas) {
  const lista = abas.map((a) => ({
    nome: a[0], linhas: a[1],
    getName() { return this.nome; },
    getLastRow() { return this.linhas; }
  }));
  return {
    lista,
    getId: () => 'SS',
    getSheets: () => lista.slice(),
    deleteSheet(sh) { lista.splice(lista.indexOf(sh), 1); },
    nomes() { return lista.map((s) => s.nome); }
  };
}

function limpaFin(abas) {
  const ss = ssAbas(abas);
  const m = carregaVarias(gsF, ['ensureStructure_'], {
    ensureLancamentos_() {}, ensureCategorias_() {}, ensureResumo_() {}
  });
  m.ensureStructure_(ss);
  return ss.nomes();
}

/* No prontuário a limpeza só roda quando alguma aba nossa foi criada: o
   cenário de planilha nova tem só a aba de fábrica, e os dublês "criam" as
   nossas acrescentando à lista. */
function limpaPront(abas) {
  const ss = ssAbas(abas);
  const cria = (nome) => ss.lista.push({ nome, linhas: 1,
    getName() { return this.nome; }, getLastRow() { return this.linhas; } });
  const m = carregaVarias(gsP, ['ensureStructure_'], {
    estruturaConferida_: null,
    SHEET_PAC: 'Pacientes', SHEET_PROC: 'Procedimentos', SHEET_FOTOS: 'Fotos',
    SHEET_AGENDA: 'Agenda', SHEET_PRECOS: 'Preços', SHEET_CONFIG: 'Config',
    H_PAC: [], H_PROC: [], H_FOTOS: [], H_AGENDA: [],
    ensureSheet_(s, nome) { cria(nome); },
    ensurePrecos_() { cria('Preços'); },
    ensureConfig_() { cria('Config'); }
  });
  m.ensureStructure_(ss);
  return ss.nomes();
}

const NOSSAS_FIN = [['Lançamentos', 1], ['Categorias', 5], ['Resumo', 3]];

['Sheet1', 'Planilha1', 'Página1'].forEach((fab) => {
  let n = limpaFin(NOSSAS_FIN.concat([[fab, 0]]));
  ok('financeiro: "' + fab + '" vazia sai', n.indexOf(fab) < 0, n.join(', '));

  n = limpaPront([[fab, 0]]);
  ok('prontuário: "' + fab + '" vazia sai depois de criar as abas',
     n.indexOf(fab) < 0 && n.indexOf('Pacientes') > -1, n.join(', '));
});

{
  let n = limpaFin(NOSSAS_FIN.concat([['Página1', 4]]));
  ok('financeiro: "Página1" com conteúdo fica', n.indexOf('Página1') > -1);

  n = limpaFin([['Página1', 0]]);
  ok('financeiro: "Página1" sozinha fica (planilha não pode ficar sem aba)',
     n.length === 1 && n[0] === 'Página1');

  n = limpaPront([['Página1', 7]]);
  ok('prontuário: "Página1" com conteúdo fica', n.indexOf('Página1') > -1);

  n = limpaFin(NOSSAS_FIN.concat([['Página2', 0]]));
  ok('outro nome qualquer não é tocado', n.indexOf('Página2') > -1);
}
console.log('');

console.log(falhas ? '>>> ' + falhas + ' FALHA(S)' : '>>> TODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
