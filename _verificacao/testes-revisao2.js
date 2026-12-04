/**
 * Testes das correções da segunda revisão (28/11/2026):
 *
 *   1. getSpreadsheet_ nunca troca a planilha dela por uma vazia
 *   2. salvar de novo não duplica atendimento nem receita
 *   3. a página que dormiu de um dia para o outro acorda no dia certo
 *   6. erro no financeiro não derruba o atendimento
 *   5. o PDF de um homônimo não vai para a lixeira
 *   7. os quatro itens menores
 *
 * Executa as funções de verdade, extraídas do Code.gs e do JavaScript.html,
 * contra dublês das APIs do Apps Script. Nada roda no Apps Script.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const gs = fs.readFileSync(PRONT + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');
const js = fs.readFileSync(PRONT + '/JavaScript.html', 'utf8').replace(/\r\n/g, '\n');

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
function carregaVarias(src, nomes, extras) {
  const corpo = nomes.map((n) => extrai(src, n)).join('\n\n');
  return new Function(...Object.keys(extras || {}),
    corpo + '\nreturn { ' + nomes.join(', ') + ' };'
  )(...Object.values(extras || {}));
}

/* Constantes do topo do Code.gs, lidas de lá: reordenar colunas derruba os
   testes em vez de passar despercebido. */
const K = new Function(
  gs.slice(0, gs.indexOf('function doGet()')).replace(/^\/\*[\s\S]*?\*\//, '') +
  '\nreturn { SHEET_PAC, SHEET_PROC, H_PAC, C_PAC, H_PROC, C_PROC, ORIGENS,' +
  ' PROP_SPREADSHEET_ID, SPREADSHEET_NAME, H_AGENDA, C_AGENDA };'
)();

const Logger = { log() {} };

/* ============================================================
   1. getSpreadsheet_
   ============================================================ */
console.log('1. getSpreadsheet_: falha ao abrir nunca cria planilha nova');

function cenarioPlanilha(o) {
  const log = { create: 0, setProperty: [], sleep: 0, abriu: 0, estrutura: 0 };
  let tentativas = 0;
  const props = {
    getProperty: (k) => (k === K.PROP_SPREADSHEET_ID ? o.idSalvo || null : null),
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
        return { id: id, getId: () => id, setSpreadsheetTimeZone() {} };
      },
      create() {
        log.create++;
        return { id: 'NOVA', getId: () => 'NOVA', setSpreadsheetTimeZone() {} };
      },
      getActiveSpreadsheet: () => null
    },
    Utilities: { sleep() { log.sleep++; } },
    Session: { getScriptTimeZone: () => 'America/Sao_Paulo' },
    Logger: Logger,
    ensureStructure_() {
      log.estrutura++;
      if (o.estruturaFalha) throw new Error('falha passageira na estrutura');
    },
    PROP_SPREADSHEET_ID: K.PROP_SPREADSHEET_ID,
    SPREADSHEET_NAME: K.SPREADSHEET_NAME
  };
  const m = carregaVarias(gs, ['getSpreadsheet_', 'abrirPlanilhaSalva_'], doubles);
  let ss = null, erro = null;
  try { ss = m.getSpreadsheet_(); } catch (e) { erro = e; }
  return { ss, erro, log };
}

{
  let r = cenarioPlanilha({ idSalvo: 'ANTIGA' });
  ok('ID salvo e abre: devolve a planilha dela', r.ss && r.ss.id === 'ANTIGA');
  ok('ID salvo e abre: não cria nada nem regrava o ID',
     r.log.create === 0 && r.log.setProperty.length === 0);

  r = cenarioPlanilha({ idSalvo: 'ANTIGA', falhasAoAbrir: 1 });
  ok('falha passageira: a segunda tentativa abre a planilha dela',
     r.ss && r.ss.id === 'ANTIGA' && r.log.sleep === 1);
  ok('falha passageira: não cria planilha', r.log.create === 0);

  r = cenarioPlanilha({ idSalvo: 'ANTIGA', falhasAoAbrir: 99 });
  ok('falha que persiste: o erro sobe', !!r.erro);
  ok('falha que persiste: NÃO cria planilha nova', r.log.create === 0);
  ok('falha que persiste: NÃO troca o ID salvo', r.log.setProperty.length === 0);
  ok('o recado é para ela, sem jargão, e diz que nada se perdeu',
     r.erro && /tente de novo/i.test(r.erro.message) &&
     /nada foi perdido/i.test(r.erro.message), r.erro && r.erro.message);
  ok('tenta só duas vezes, para não segurar a tela',
     r.log.sleep === 1);

  r = cenarioPlanilha({ idSalvo: 'ANTIGA', estruturaFalha: true });
  ok('erro depois de abrir (na estrutura) também não cria planilha',
     !!r.erro && r.log.create === 0 && r.log.setProperty.length === 0);

  r = cenarioPlanilha({ idSalvo: null });
  ok('sem ID nenhum (primeira vez): cria, como antes', r.log.create === 1);
  ok('sem ID nenhum: grava o ID da planilha criada',
     r.log.setProperty.length === 1 && r.log.setProperty[0][1] === 'NOVA');
}
console.log('');

/* ============================================================
   2 e 6. saveAtendimento
   ============================================================ */
console.log('2. saveAtendimento: tentativa repetida não grava em dobro');

/** Aba em memória: lê e grava de verdade, para conferir o que ficou. */
function abaMem(largura, linhas, falhar) {
  const rows = (linhas || []).map((r) => r.slice());
  falhar = falhar || {};
  const garante = (idx) => {
    while (rows.length <= idx) rows.push(new Array(largura).fill(''));
  };
  return {
    rows,
    getLastRow: () => rows.length + 1,
    getMaxRows: () => 1000,
    getMaxColumns: () => largura,
    insertRowsAfter() {},
    getRange(r, c, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      return {
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = rows[r - 2 + i] || new Array(largura).fill('');
            out.push(row.slice(c - 1, c - 1 + nc));
          }
          return out;
        },
        getValue: () => (rows[r - 2] || [])[c - 1],
        setValues(vals) {
          if (falhar.setValues) throw new Error('falhou ao gravar a linha');
          vals.forEach((v, i) => {
            garante(r - 2 + i);
            for (let j = 0; j < v.length; j++) rows[r - 2 + i][c - 1 + j] = v[j];
          });
        },
        setValue(v) {
          if (falhar.setValueCol === c) throw new Error('falhou ao gravar a célula');
          garante(r - 2);
          rows[r - 2][c - 1] = v;
        },
        copyFormatToRange() {}
      };
    }
  };
}

function pac(id, nome, origem) {
  const r = new Array(K.H_PAC.length).fill('');
  r[K.C_PAC.ID] = id; r[K.C_PAC.NOME] = nome; r[K.C_PAC.ORIGEM] = origem;
  return r;
}

function montaSave(o) {
  o = o || {};
  const procSheet = abaMem(K.H_PROC.length, [], o.falharProc);
  const pacSheet = abaMem(K.H_PAC.length, [
    pac('P1', 'Marina Souza', 'Consultório próprio'),
    pac('P2', 'Rita Lima', 'Consultório da tia')
  ]);
  const ss = {
    getSheetByName: (n) => (n === K.SHEET_PROC ? procSheet : n === K.SHEET_PAC ? pacSheet : null)
  };
  const chamadas = { lancar: 0, status: [] };
  let seq = 0;
  const m = carregaVarias(gs, [
    'saveAtendimento', 'saveAtendimentoTravado_', 'respostaJaGravado_',
    'getPacienteRow_', 'findRowById_', 'nextRow_', 'origensLancam_', 'isoToDate_'
  ], {
    getSpreadsheet_: () => ss,
    getConfig_: () => ({ origens_lancam_receita: 'Consultório próprio' }),
    salvarImagem_: () => 'RABISCO1',
    newId_: (p) => p + 'server0' + (++seq),
    lancarReceita_() {
      chamadas.lancar++;
      if (o.receitaFalha) throw new Error('sem permissão no financeiro');
      return { ok: true, id: 'L0000000' + chamadas.lancar };
    },
    setStatusAgenda: (id, st) => chamadas.status.push([id, st]),
    LockService: o.LockService || {
      getScriptLock: () => ({ tryLock: () => true, releaseLock() {} })
    },
    Logger: Logger,
    SHEET_PROC: K.SHEET_PROC, SHEET_PAC: K.SHEET_PAC,
    H_PROC: K.H_PROC, C_PROC: K.C_PROC, H_PAC: K.H_PAC, C_PAC: K.C_PAC,
    ORIGENS: K.ORIGENS
  });
  return { m, procSheet, chamadas };
}

const PAYLOAD = {
  id: 'A1b2c3d4e', pacienteId: 'P1', data: '2026-12-02',
  procedimento: 'Restauração', valor: 350, forma: 'Pix',
  dentes: ['16'], obs: '', rabisco: '', agendaId: 'H1'
};
// PAYLOAD.id: A + 8 hexadecimais, o formato que o aparelho gera.

{
  const t = montaSave();
  const r1 = t.m.saveAtendimento(PAYLOAD);
  ok('primeira vez: grava uma linha de atendimento', t.procSheet.rows.length === 1);
  ok('primeira vez: usa o ID que veio do aparelho',
     t.procSheet.rows[0][K.C_PROC.ID] === 'A1b2c3d4e' && r1.id === 'A1b2c3d4e');
  ok('primeira vez: lança a receita uma vez', t.chamadas.lancar === 1 && r1.lancado);
  ok('primeira vez: o vínculo com a receita fica na linha',
     t.procSheet.rows[0][K.C_PROC.LANC_ID] === 'L00000001');
  ok('primeira vez: marca o horário como atendido',
     t.chamadas.status.length === 1 && t.chamadas.status[0][1] === 'Atendido');

  // A resposta da primeira se perdeu no 4G; ela toca em salvar de novo.
  const r2 = t.m.saveAtendimento(PAYLOAD);
  ok('repetida: NÃO grava outra linha de atendimento', t.procSheet.rows.length === 1);
  ok('repetida: NÃO lança a receita de novo', t.chamadas.lancar === 1);
  ok('repetida: responde como sucesso, com o que já estava gravado',
     r2.ok && r2.repetido && r2.lancado && r2.valor === 350 && r2.id === 'A1b2c3d4e');
  ok('repetida: não manda lançar à mão o que já entrou', !r2.erroFinanceiro);

  // Atendimento novo (a tela abriu de novo, ID novo): grava normalmente.
  t.m.saveAtendimento(Object.assign({}, PAYLOAD, { id: 'A99999999' }));
  ok('ID novo: é outro atendimento, grava', t.procSheet.rows.length === 2 &&
     t.chamadas.lancar === 2);
}

{
  const t = montaSave();
  const r = t.m.saveAtendimento(Object.assign({}, PAYLOAD, { id: 'xyz' }));
  ok('ID que não tem o formato certo é ignorado: o servidor gera o dele',
     r.id === 'Aserver01' && t.procSheet.rows[0][K.C_PROC.ID] === 'Aserver01');
}

{
  const t = montaSave();
  const r = t.m.saveAtendimento(Object.assign({}, PAYLOAD, { pacienteId: 'P2' }));
  ok('paciente da tia: não lança receita', t.chamadas.lancar === 0 && !r.lancavel);
  ok('paciente da tia: o atendimento grava normalmente', t.procSheet.rows.length === 1);
}
console.log('');

console.log('6. erro no financeiro não derruba o atendimento');
{
  const t = montaSave({ receitaFalha: true });
  let r = null, erro = null;
  try { r = t.m.saveAtendimento(PAYLOAD); } catch (e) { erro = e; }
  ok('a receita falhou e o atendimento continua salvo',
     !erro && t.procSheet.rows.length === 1, erro && erro.message);
  ok('a resposta diz que a receita não entrou, e por quê',
     r && !r.lancado && /permissão/.test(r.erroFinanceiro), r && r.erroFinanceiro);
  ok('a linha fica sem vínculo com o financeiro',
     t.procSheet.rows[0][K.C_PROC.LANC_ID] === '');

  // Ela tenta de novo achando que nada salvou.
  const r2 = t.m.saveAtendimento(PAYLOAD);
  ok('repetida depois do erro: não grava o atendimento de novo',
     t.procSheet.rows.length === 1);
  ok('repetida depois do erro: continua avisando que falta a receita',
     r2.repetido && !r2.lancado && !!r2.erroFinanceiro, r2.erroFinanceiro);
}

{
  // Se a linha do atendimento não grava, a receita não pode ter entrado.
  const t = montaSave({ falharProc: { setValues: true } });
  let erro = null;
  try { t.m.saveAtendimento(PAYLOAD); } catch (e) { erro = e; }
  ok('atendimento não gravou: o erro sobe para a tela', !!erro);
  ok('atendimento não gravou: a receita NÃO foi lançada (ordem certa)',
     t.chamadas.lancar === 0);
}

{
  // A receita entrou, mas gravar o vínculo na linha falhou.
  const t = montaSave({ falharProc: { setValueCol: K.C_PROC.LANC_ID + 1 } });
  const r = t.m.saveAtendimento(PAYLOAD);
  ok('vínculo falhou: a resposta diz que a receita ENTROU',
     r.lancado === true && t.chamadas.lancar === 1);
  ok('vínculo falhou: NÃO manda lançar à mão (seria duplicata)', !r.erroFinanceiro);
}

{
  let liberou = 0;
  const ocupado = montaSave({
    LockService: { getScriptLock: () => ({ tryLock: () => false, releaseLock() { liberou++; } }) }
  });
  let erro = null;
  try { ocupado.m.saveAtendimento(PAYLOAD); } catch (e) { erro = e; }
  ok('trava ocupada: recusa com recado, sem gravar',
     !!erro && /tente de novo/i.test(erro.message) && ocupado.procSheet.rows.length === 0);

  liberou = 0;
  const quebra = montaSave({
    falharProc: { setValues: true },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() { liberou++; } }) }
  });
  try { quebra.m.saveAtendimento(PAYLOAD); } catch (e) { /* esperado */ }
  ok('a trava é liberada mesmo quando a gravação dá erro', liberou === 1);
}
console.log('');

/* ============================================================
   2 (cliente). O ID nasce no aparelho e não muda entre tentativas
   ============================================================ */
console.log('2. cliente: ID do atendimento');
{
  const comCrypto = new Function('window', 'Uint8Array', 'Math',
    extrai(js, 'novoIdAtendimento') + '\nreturn novoIdAtendimento;')(
    { crypto: { getRandomValues: (b) => { for (let i = 0; i < b.length; i++) b[i] = (i * 67 + 5) % 256; return b; } } },
    Uint8Array, Math);
  const semCrypto = new Function('window', 'Uint8Array', 'Math',
    extrai(js, 'novoIdAtendimento') + '\nreturn novoIdAtendimento;')({}, Uint8Array, Math);

  const regexServidor = /\/\^A\[0-9a-f\]\{8\}\$\//;
  ok('o servidor confere o formato A + 8 hexadecimais', regexServidor.test(gs));
  ok('com crypto: o ID gerado passa na conferência do servidor',
     /^A[0-9a-f]{8}$/.test(comCrypto()), comCrypto());
  let todosValidos = true;
  for (let i = 0; i < 200; i++) if (!/^A[0-9a-f]{8}$/.test(semCrypto())) todosValidos = false;
  ok('sem crypto (aparelho antigo): continua no formato certo', todosValidos);

  const abrir = extrai(js, 'abrirAtendimento');
  ok('o ID nasce quando a tela de atendimento abre',
     /state\.atend\.id = novoIdAtendimento\(\);/.test(abrir));
  ok('o envio leva o ID', /id: state\.atend\.id/.test(js));

  const ini = js.indexOf("$('btn-salvar-atendimento').addEventListener");
  const handler = js.slice(ini, js.indexOf('.saveAtendimento(payload);', ini));
  const falhou = handler.slice(handler.indexOf('.withFailureHandler'));
  ok('quando falha, o ID fica o mesmo para a próxima tentativa',
     falhou.indexOf('novoIdAtendimento') === -1 && falhou.indexOf('atend.id') === -1);
  ok('a tela distingue "receita falhou" de "financeiro desligado"',
     /res\.erroFinanceiro/.test(handler) && /lance .* à mão|à mão/.test(handler));
}
console.log('');

/* ============================================================
   3. Virada do dia com a página aberta
   ============================================================ */
console.log('3. a página que dormiu acorda no dia certo');

function rodaConferir(state, hoje) {
  const chamadas = { recarregar: 0, render: 0 };
  const els = { 'day-input': { value: state.dia } };
  const conferirDia = new Function('state', 'todayISO', '$', 'renderAgenda', 'recarregarAgenda',
    extrai(js, 'conferirDia') + '\nreturn conferirDia;')(
    state, () => hoje, (id) => els[id],
    () => chamadas.render++, () => chamadas.recarregar++);
  conferirDia();
  return { chamadas, els };
}

{
  let st = { boot: { hoje: '2026-11-30' }, diaCarga: '2026-11-30', dia: '2026-11-30' };
  let r = rodaConferir(st, '2026-12-01');
  ok('virou o dia: a data padrão do atendimento passa a ser hoje',
     st.boot.hoje === '2026-12-01');
  ok('virou o dia: a agenda anda para hoje',
     st.dia === '2026-12-01' && r.els['day-input'].value === '2026-12-01');
  ok('virou o dia: recarrega agenda e lembretes do servidor',
     r.chamadas.recarregar === 1);
  ok('virou o dia: guarda o dia novo, para não recarregar de novo',
     st.diaCarga === '2026-12-01');

  r = rodaConferir(st, '2026-12-01');
  ok('mesmo dia: não faz nada', r.chamadas.recarregar === 0 && r.chamadas.render === 0);

  st = { boot: { hoje: '2026-11-30' }, diaCarga: '2026-11-30', dia: '2026-12-05' };
  rodaConferir(st, '2026-12-01');
  ok('dia escolhido de propósito na agenda fica onde está', st.dia === '2026-12-05');

  st = { boot: null, diaCarga: null, dia: null };
  r = rodaConferir(st, '2026-12-01');
  ok('ainda carregando: não faz nada', r.chamadas.recarregar === 0);

  ok('confere ao voltar para a tela (visibilitychange)',
     /addEventListener\('visibilitychange'[\s\S]{0,120}conferirDia\(\)/.test(js));
  ok('confere na volta pelo cache de página do Safari (pageshow)',
     /addEventListener\('pageshow', conferirDia\)/.test(js));
  const abrir = extrai(js, 'abrirAtendimento');
  ok('abrir o atendimento confere o dia ANTES de usar a data padrão',
     abrir.indexOf('conferirDia()') > -1 &&
     abrir.indexOf('conferirDia()') <
       abrir.indexOf("$('atend-data').value = (state.boot && state.boot.hoje)"));
  // Procura a linha que USA a data, não a palavra: o comentário logo acima
  // de conferirDia() cita state.boot.hoje e enganava a primeira versão.
  ok('tocar na aba Hoje confere o dia',
     /\$\('tab-hoje'\)\.addEventListener[\s\S]{0,120}conferirDia\(\)/.test(js));
  ok('o dia da carga é guardado no boot, pelo relógio do aparelho',
     /state\.diaCarga = todayISO\(\);/.test(js));
  ok('recarregar a agenda traz os lembretes (é o que o cartão precisa)',
     /function recarregarAgenda\(\)[\s\S]{0,400}recarregarLembretes\(\);/.test(js));
}
console.log('');

/* ============================================================
   5. PDF de homônimo
   ============================================================ */
console.log('5. exportar o PDF de um homônimo não apaga o do outro');
{
  // Drive de mentira: guarda os arquivos da pasta e o que foi para a lixeira.
  const arquivos = [];
  const iter = (lista) => { let i = 0; return { hasNext: () => i < lista.length, next: () => lista[i++] }; };
  const pasta = {
    getFilesByName: (n) => iter(arquivos.filter((a) => a.nome === n && !a.lixeira)
      .map((a) => ({ setTrashed(v) { a.lixeira = v; } }))),
    createFile(blob) { arquivos.push({ nome: blob.nome, lixeira: false }); return { getUrl: () => 'u' }; }
  };
  const PACS = {
    P1a1a1a1a: { id: 'P1a1a1a1a', nome: 'Maria Silva' },
    P2b2b2b2b: { id: 'P2b2b2b2b', nome: 'Maria Silva' },
    P3c3c3c3c: { id: 'P3c3c3c3c', nome: 'Ana/Paula' }
  };
  const m = carregaVarias(gs, ['exportProntuario', 'brDate_', 'brMoney_', 'esc_'], {
    getSpreadsheet_: () => ({ getSpreadsheetTimeZone: () => 'America/Sao_Paulo' }),
    getPacienteRow_: (ss, id) => PACS[id] || null,
    listPacientes_: () => Object.keys(PACS).map((k) => PACS[k]),
    getFicha: () => ({ procedimentos: [], fotos: [], total: 0 }),
    Session: { getScriptTimeZone: () => 'America/Sao_Paulo' },
    Utilities: {
      formatDate: () => '28/11/2026',
      newBlob: (html, mime, nome) => ({ getAs: () => ({ setName(n) { this.nome = n; return this; } }) })
    },
    MimeType: { HTML: 'text/html', PDF: 'application/pdf' },
    DriveApp: { getFoldersByName: () => iter([pasta]), createFolder: () => pasta },
    EXPORT_FOLDER: 'Prontuários — PDF'
  });

  const r1 = m.exportProntuario('P1a1a1a1a');
  const r2 = m.exportProntuario('P2b2b2b2b');
  const ativos = () => arquivos.filter((a) => !a.lixeira).map((a) => a.nome);

  ok('o nome do arquivo leva o ID do paciente',
     r1.name === 'prontuario-Maria Silva (P1a1a1a1a).pdf', r1.name);
  ok('dois homônimos geram dois arquivos diferentes', r1.name !== r2.name);
  ok('exportar a segunda Maria Silva NÃO manda o PDF da primeira para a lixeira',
     ativos().length === 2 && arquivos.every((a) => !a.lixeira), JSON.stringify(arquivos));

  m.exportProntuario('P1a1a1a1a');
  ok('exportar a primeira de novo substitui só o PDF dela',
     arquivos.filter((a) => a.lixeira).length === 1 &&
     arquivos.filter((a) => a.lixeira)[0].nome === r1.name);
  ok('continua um PDF ativo por paciente', ativos().length === 2 &&
     ativos().indexOf(r1.name) > -1 && ativos().indexOf(r2.name) > -1, ativos().join(' | '));

  const r3 = m.exportProntuario('P3c3c3c3c');
  ok('caractere proibido no nome continua trocado, e o ID vai junto',
     r3.name === 'prontuario-Ana-Paula (P3c3c3c3c).pdf', r3.name);
}
console.log('');

/* ============================================================
   7. Itens menores
   ============================================================ */
console.log('7a. miniaturas: a ficha com mais de 60 fotos carrega todas');
{
  const bc = extrai(js, 'buscarMiniaturas');
  ok('o cliente manda em lotes, não tudo de uma vez',
     /fila\.splice\(0, MINIATURAS_POR_LOTE\)/.test(bc));
  ok('um lote chama o próximo quando volta', /proximoLote\(\);/.test(bc));
  ok('lote que falha não interrompe os outros',
     /withFailureHandler\(function \(\) \{ proximoLote\(\); \}\)/.test(bc));
  ok('troca de ficha no meio para a fila',
     (bc.match(/state\.pacienteId !== pacienteDaVez/g) || []).length >= 2);

  // Executa de verdade: 95 fotos têm de virar 3 lotes e 95 miniaturas na tela.
  const envios = [];
  const imgs = {};
  const fotos = [];
  for (let i = 0; i < 95; i++) fotos.push({ id: 'F' + i, thumbId: 'T' + i, fileId: 'A' + i });

  const state = { pacienteId: 'P1', miniaturas: {} };
  const run = {
    withSuccessHandler(fn) { this._ok = fn; return this; },
    withFailureHandler(fn) { this._err = fn; return this; },
    getMiniaturas(lote) {
      envios.push(lote.length);
      const mapa = {};
      lote.forEach((it) => { mapa[it.id] = 'data:image/jpeg;base64,xxx'; });
      // Responde na hora: o encadeamento é o que está sob teste.
      this._ok(mapa);
    }
  };
  const fn = new Function('state', 'google', 'document', 'criarImg',
    'var MINIATURAS_POR_LOTE = ' +
    (js.match(/var MINIATURAS_POR_LOTE = (\d+);/) || [, '0'])[1] + ';\n' +
    bc + '\nreturn buscarMiniaturas;')(
    state,
    { script: { run: run } },
    { querySelector: (sel) => {
        const id = (sel.match(/data-foto="([^"]+)"/) || [])[1];
        if (!imgs[id]) imgs[id] = { filhos: [], querySelector: () => null,
                                    appendChild(c) { this.filhos.push(c); } };
        return imgs[id];
      } },
    () => ({ tag: 'img' }));

  fn(fotos);
  ok('95 fotos viraram 3 lotes de no máximo 40', envios.length === 3 &&
     Math.max.apply(null, envios) <= 40, envios.join('+'));
  ok('todas as 95 chegaram, nenhuma ficou de fora',
     Object.keys(state.miniaturas).length === 95,
     Object.keys(state.miniaturas).length + ' de 95');
  ok('o teto do servidor é igual ou maior que o lote do cliente',
     (Number((gs.match(/MINIATURAS_POR_CHAMADA = (\d+)/) || [, 0])[1]) >=
      Number((js.match(/MINIATURAS_POR_LOTE = (\d+)/) || [, 0])[1])),
     'servidor ' + (gs.match(/MINIATURAS_POR_CHAMADA = (\d+)/) || [])[1] +
     ' / cliente ' + (js.match(/MINIATURAS_POR_LOTE = (\d+)/) || [])[1]);

  // Ela troca de ficha no meio: o resto da fila é descartado.
  envios.length = 0;
  const state2 = { pacienteId: 'P1', miniaturas: {} };
  const run2 = Object.assign({}, run, {
    getMiniaturas(lote) {
      envios.push(lote.length);
      state2.pacienteId = 'OUTRO';          // ela saiu da ficha
      const mapa = {};
      lote.forEach((it) => { mapa[it.id] = 'x'; });
      this._ok(mapa);
    }
  });
  const fn2 = new Function('state', 'google', 'document', 'criarImg',
    'var MINIATURAS_POR_LOTE = 40;\n' + bc + '\nreturn buscarMiniaturas;')(
    state2, { script: { run: run2 } },
    { querySelector: () => null }, () => ({}));
  fn2(fotos);
  ok('trocou de ficha: só o lote em voo foi gasto', envios.length === 1,
     envios.join('+'));
  ok('e nada da ficha antiga entrou na memória da nova',
     Object.keys(state2.miniaturas).length === 0);
}
console.log('');

console.log('7b. apagar o atendimento devolve o horário para a agenda');
{
  function cenarioDel(statusAgenda, agendaIdNaLinha) {
    const proc = [new Array(K.H_PROC.length).fill('')];
    proc[0][K.C_PROC.ID] = 'A1';
    proc[0][K.C_PROC.PAC_ID] = 'P1';
    proc[0][K.C_PROC.LANC_ID] = '';
    proc[0][K.C_PROC.AGENDA_ID] = agendaIdNaLinha;

    const H = K.H_AGENDA.length, CA = K.C_AGENDA;
    const ag = [new Array(H).fill('')];
    ag[0][CA.ID] = 'H1';
    ag[0][CA.STATUS] = statusAgenda;

    const mk = (rows, larg) => ({
      rows,
      getLastRow: () => (rows.length ? rows.length + 1 : 1),
      deleteRow(r) { rows.splice(r - 2, 1); },
      getRange(r, c, nr, nc) {
        nr = nr || 1; nc = nc || 1;
        return {
          getValues: () => {
            const o = [];
            for (let i = 0; i < nr; i++) {
              o.push((rows[r - 2 + i] || new Array(larg).fill('')).slice(c - 1, c - 1 + nc));
            }
            return o;
          },
          getValue: () => (rows[r - 2] || [])[c - 1],
          setValue(v2) { rows[r - 2][c - 1] = v2; }
        };
      }
    });
    const procSheet = mk(proc, K.H_PROC.length);
    const agSheet = mk(ag, H);
    const ss = {
      getSheetByName: (n) => (n === K.SHEET_PROC ? procSheet
                            : n === 'Agenda' ? agSheet : null)
    };
    const m = carregaVarias(gs, ['deleteAtendimento', 'findRowById_'], {
      getSpreadsheet_: () => ss,
      findFinanceSpreadsheet_: () => null,
      SHEET_PROC: K.SHEET_PROC, SHEET_AGENDA: 'Agenda',
      H_PROC: K.H_PROC, C_PROC: K.C_PROC, C_AGENDA: CA,
      FINANCE_SHEET_LANC: 'Lançamentos'
    });
    return { res: m.deleteAtendimento('A1'), agSheet, procSheet, CA };
  }

  let r = cenarioDel('Atendido', 'H1');
  ok('horário volta para "Marcado"',
     r.agSheet.rows[0][r.CA.STATUS] === 'Marcado', r.agSheet.rows[0][r.CA.STATUS]);
  ok('a resposta avisa a tela, para a agenda ser recarregada',
     r.res.ok && r.res.horarioVoltou === true);
  ok('o atendimento foi apagado', r.procSheet.rows.length === 0);

  r = cenarioDel('Cancelado', 'H1');
  ok('horário que ela cancelou depois fica cancelado',
     r.agSheet.rows[0][r.CA.STATUS] === 'Cancelado' && r.res.horarioVoltou === false);

  r = cenarioDel('Atendido', '');
  ok('atendimento que não veio da agenda não mexe em horário nenhum',
     r.agSheet.rows[0][r.CA.STATUS] === 'Atendido' && r.res.horarioVoltou === false);

  r = cenarioDel('Atendido', 'H-APAGADO');
  ok('horário já apagado: não quebra e não ressuscita',
     r.res.ok && r.res.horarioVoltou === false);

  ok('o ID do horário é gravado na linha do atendimento',
     /row\[C_PROC\.AGENDA_ID\] = String\(a\.agendaId \|\| ''\)\.trim\(\);/.test(gs));
  ok('a coluna nova entrou no FIM de H_PROC, sem mexer nos índices antigos',
     K.H_PROC[K.H_PROC.length - 1] === 'Horário ID' &&
     K.C_PROC.AGENDA_ID === K.H_PROC.length - 1 &&
     K.C_PROC.ID === 0 && K.C_PROC.VALOR === 6 && K.C_PROC.LANC_ID === 10 &&
     K.C_PROC.CRIADO === 11);
  ok('a tela recarrega a agenda quando o horário volta',
     /res\.horarioVoltou\) recarregarAgenda\(\)/.test(js));
  ok('e diz a ela o que aconteceu',
     /horário voltou para a agenda/.test(js));
}
console.log('');

console.log('7c. ensureStructure_ não repete na mesma execução');
{
  function cenarioEstrutura(abas) {
    const log = { getSheets: 0, criadas: [], apagadas: [] };
    const sheets = abas.map((n) => ({ getName: () => n, getLastRow: () => 0 }));
    const ss = {
      getId: () => 'SS1',
      getSheets() { log.getSheets++; return sheets.slice(); },
      deleteSheet(sh) {
        log.apagadas.push(sh.getName());
        sheets.splice(sheets.indexOf(sh), 1);
      }
    };
    const m = carregaVarias(gs, ['ensureStructure_'], {
      // Declarada fora da funcao no Code.gs, entao nao vem no recorte. Como
      // parametro do escopo ela e mutavel e sobrevive entre as chamadas,
      // igual a variavel de modulo de verdade.
      estruturaConferida_: null,
      ensureSheet_: (s2, nome) => { log.criadas.push(nome); sheets.push({ getName: () => nome, getLastRow: () => 0 }); },
      ensurePrecos_: () => { log.criadas.push('Preços'); sheets.push({ getName: () => 'Preços', getLastRow: () => 0 }); },
      ensureConfig_: () => { log.criadas.push('Config'); sheets.push({ getName: () => 'Config', getLastRow: () => 0 }); },
      SHEET_PAC: 'Pacientes', SHEET_PROC: 'Procedimentos', SHEET_FOTOS: 'Fotos',
      SHEET_AGENDA: 'Agenda', SHEET_PRECOS: 'Preços', SHEET_CONFIG: 'Config',
      H_PAC: K.H_PAC, H_PROC: K.H_PROC, H_FOTOS: [], H_AGENDA: K.H_AGENDA
    });
    return { m, ss, log };
  }

  const TODAS = ['Pacientes', 'Procedimentos', 'Fotos', 'Agenda', 'Preços', 'Config'];
  let c = cenarioEstrutura(TODAS);
  c.m.ensureStructure_(c.ss);
  ok('planilha completa: uma leitura da lista de abas e nada criado',
     c.log.getSheets === 1 && c.log.criadas.length === 0, 'getSheets=' + c.log.getSheets);
  c.m.ensureStructure_(c.ss);
  c.m.ensureStructure_(c.ss);
  ok('chamadas seguintes na mesma execução não leem a planilha de novo',
     c.log.getSheets === 1, 'getSheets=' + c.log.getSheets);

  c = cenarioEstrutura(['Pacientes', 'Sheet1']);
  c.m.ensureStructure_(c.ss);
  ok('aba que falta é criada (continua se consertando)',
     c.log.criadas.length === 5 && c.log.criadas.indexOf('Agenda') > -1,
     c.log.criadas.join(', '));
  ok('a Sheet1 de fábrica é apagada depois de as nossas existirem',
     c.log.apagadas.join(',') === 'Sheet1');

  c = cenarioEstrutura(TODAS.concat(['Sheet1']));
  c.m.ensureStructure_(c.ss);
  ok('nada criado: não vai atrás da Sheet1 e economiza a segunda leitura',
     c.log.getSheets === 1 && c.log.apagadas.length === 0);

  ok('o memo é por planilha, não um booleano solto',
     /estruturaConferida_ === ss\.getId\(\)/.test(gs) &&
     /estruturaConferida_ = ss\.getId\(\);/.test(gs));
}
console.log('');

console.log(falhas ? '>>> ' + falhas + ' FALHA(S)' : '>>> TODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
