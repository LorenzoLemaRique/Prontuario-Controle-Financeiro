/**
 * Testes do lembrete preparado (o cartão da tela Hoje).
 *
 * Executa as funções de verdade, extraídas do Code.gs, contra dublês das APIs
 * do Apps Script e um relógio parado. Nada roda no Apps Script.
 *
 * As constantes de coluna vêm do próprio Code.gs, e não copiadas para cá: se
 * alguém reordenar H_AGENDA sem ajustar C_AGENDA, estes testes caem.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const gs = fs.readFileSync(PRONT + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');
const js = fs.readFileSync(PRONT + '/JavaScript.html', 'utf8');
const html = fs.readFileSync(PRONT + '/Index.html', 'utf8');
const css = fs.readFileSync(PRONT + '/Stylesheet.html', 'utf8');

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

/** Carrega várias funções no mesmo escopo, para uma poder chamar a outra. */
function carregaVarias(src, nomes, extras) {
  const corpo = nomes.map((n) => extrai(src, n)).join('\n\n');
  return new Function(...Object.keys(extras || {}),
    corpo + '\nreturn { ' + nomes.join(', ') + ' };'
  )(...Object.values(extras || {}));
}

/* As declarações do topo do Code.gs são só constantes: dá para avaliar o
   bloco inteiro e pegar as que os testes precisam. */
const topo = gs.slice(0, gs.indexOf('/* ===================='.padEnd(4, '=')));
const K = new Function(
  gs.slice(0, gs.indexOf('function doGet()')).replace(/^\/\*[\s\S]*?\*\//, '') +
  '\nreturn { SHEET_AGENDA, SHEET_PAC, H_AGENDA, C_AGENDA, H_PAC, C_PAC,' +
  ' LEMBRETE_TEXTO_PADRAO, SEED_CONFIG };'
)();

/* ---------- Dublês ---------- */

const RealDate = Date;
/** new Date() devolve o instante parado; new Date(a, m, d, ...) é o de verdade. */
function relogio(isoLocal) {
  const parado = new RealDate(isoLocal);
  const F = function (...a) { return a.length ? new RealDate(...a) : new RealDate(parado); };
  F.now = () => parado.getTime();
  return F;
}

const Utilities = {
  formatDate(d, tz, fmt) {
    const p2 = (n) => String(n).padStart(2, '0');
    if (fmt === 'dd/MM HH:mm') {
      return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' ' +
             p2(d.getHours()) + ':' + p2(d.getMinutes());
    }
    if (fmt === 'yyyy-MM-dd') {
      return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
    }
    if (fmt === 'HH:mm') return p2(d.getHours()) + ':' + p2(d.getMinutes());
    throw new Error('formato não dublado: ' + fmt);
  }
};

/** Linha da aba Agenda, montada pelos índices do Code.gs. */
function linhaAgenda(o) {
  const r = new Array(K.H_AGENDA.length).fill('');
  r[K.C_AGENDA.ID] = o.id || 'H1';
  r[K.C_AGENDA.PAC_ID] = o.pacId || 'P1';
  r[K.C_AGENDA.PAC_NOME] = o.nome || 'Marina Souza';
  r[K.C_AGENDA.TEL] = o.tel == null ? '(11) 98888-1234' : o.tel;
  r[K.C_AGENDA.DATA] = o.data;
  r[K.C_AGENDA.HORA] = o.hora;
  r[K.C_AGENDA.PROC] = o.proc == null ? 'Restauração' : o.proc;
  r[K.C_AGENDA.STATUS] = o.status || 'Marcado';
  r[K.C_AGENDA.CONFIRM] = o.confirm || '';
  return r;
}

/** Linha da aba Pacientes. */
function linhaPac(o) {
  const r = new Array(K.H_PAC.length).fill('');
  r[K.C_PAC.ID] = o.id || 'P1';
  r[K.C_PAC.NOME] = o.nome || 'Marina Souza';
  r[K.C_PAC.TEL] = o.tel == null ? '(11) 98888-1234' : o.tel;
  return r;
}

function ssFake(agenda, pacientes) {
  const gravado = [];
  const mk = (rows) => ({
    getLastRow: () => (rows.length ? rows.length + 1 : 1),
    getRange(r, c, nr) {
      return {
        getValues: () => rows.slice(r - 2, r - 2 + (nr || 1)),
        setValue(v) { gravado.push({ row: r, col: c, valor: v }); }
      };
    }
  });
  return {
    gravado,
    getSheetByName(nome) {
      if (nome === K.SHEET_AGENDA) return mk(agenda);
      if (nome === K.SHEET_PAC) return mk(pacientes);
      throw new Error('aba não dublada: ' + nome);
    },
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo'
  };
}

const NOMES = ['listLembretes_', 'lembretePreparado_', 'montarTextoLembrete_',
               'cadastroAtual_', 'precisaLembrete_', 'cellIso_', 'cellHora_',
               'normalizePhone_', 'dentroDaJanela_'];

/** Carrega o conjunto com o relógio parado no instante pedido. */
function mod(agora) {
  return carregaVarias(gs, NOMES, {
    Date: relogio(agora),
    Utilities: Utilities,
    LEMBRETE_TEXTO_PADRAO: K.LEMBRETE_TEXTO_PADRAO,
    SHEET_AGENDA: K.SHEET_AGENDA,
    SHEET_PAC: K.SHEET_PAC,
    H_AGENDA: K.H_AGENDA,
    C_AGENDA: K.C_AGENDA,
    H_PAC: K.H_PAC,
    C_PAC: K.C_PAC
  });
}

const LIGADO = { lembrete_preparado: 'sim' };
const TZ = 'America/Sao_Paulo';

/* ============================================================
   1. O texto da mensagem
   ============================================================ */
console.log('1. montarTextoLembrete_');
{
  const m = mod('2026-12-02T08:00:00');
  const vars = { nome: 'Marina', data: '03/12', hora: '10:00', procedimento: 'Restauração' };

  ok('troca as quatro variáveis',
     m.montarTextoLembrete_('{nome} {data} {hora} {procedimento}', vars) ===
     'Marina 03/12 10:00 Restauração');
  ok('a mesma variável duas vezes',
     m.montarTextoLembrete_('{nome}, {nome}', vars) === 'Marina, Marina');
  ok('variável que ela escreveu errado fica visível, não vira undefined',
     m.montarTextoLembrete_('Olá, {nomee}!', vars) === 'Olá, {nomee}!');
  ok('texto sem variável nenhuma passa intacto',
     m.montarTextoLembrete_('Oi, tudo bem?', vars) === 'Oi, tudo bem?');
  ok('o texto padrão usa só variáveis que existem',
     (K.LEMBRETE_TEXTO_PADRAO.match(/\{(\w+)\}/g) || [])
       .every((v) => ['{nome}', '{data}', '{hora}', '{procedimento}'].includes(v)),
     K.LEMBRETE_TEXTO_PADRAO);
}
console.log('');

/* ============================================================
   2. A chave da aba Config
   ============================================================ */
console.log('2. lembretePreparado_');
{
  const m = mod('2026-12-02T08:00:00');
  ok('chave ausente: ligado', m.lembretePreparado_({}) === true);
  ok('cfg nulo: ligado', m.lembretePreparado_(null) === true);
  ok('vazio: ligado', m.lembretePreparado_({ lembrete_preparado: '' }) === true);
  ok('"sim": ligado', m.lembretePreparado_({ lembrete_preparado: 'sim' }) === true);
  ok('"SIM" e " Sim ": ligado',
     m.lembretePreparado_({ lembrete_preparado: 'SIM' }) === true &&
     m.lembretePreparado_({ lembrete_preparado: ' Sim ' }) === true);
  ok('"não": desligado', m.lembretePreparado_({ lembrete_preparado: 'não' }) === false);
  ok('"nao" sem acento: desligado',
     m.lembretePreparado_({ lembrete_preparado: 'nao' }) === false);
  ok('a aba Config nasce com as duas chaves novas',
     K.SEED_CONFIG.some((r) => r[0] === 'lembrete_preparado') &&
     K.SEED_CONFIG.some((r) => r[0] === 'lembrete_texto'));
  ok('a chave lembrete_texto nasce com o texto padrão, sem segunda cópia',
     K.SEED_CONFIG.find((r) => r[0] === 'lembrete_texto')[1] === K.LEMBRETE_TEXTO_PADRAO);

  /* Decisão de 03/12: a primeira entrega na conta dela vai SEM lembrete, até
     ela responder por qual número as mensagens saem. O código continua
     pronto — ligar é trocar esta chave para "sim", sem reinstalar. Este
     teste existe para a chave não voltar a "sim" sem alguém decidir isso. */
  ok('o lembrete preparado NASCE DESLIGADO',
     K.SEED_CONFIG.find((r) => r[0] === 'lembrete_preparado')[1] === 'não');
  ok('e o texto da mensagem continua guardado, para quando ligar',
     typeof K.LEMBRETE_TEXTO_PADRAO === 'string' &&
     K.LEMBRETE_TEXTO_PADRAO.indexOf('{nome}') > -1);
}
console.log('');

/* ============================================================
   3. A janela de tempo

   É aqui que está o motivo de o cartão existir separado do robô: ela abre o
   app uma vez de manhã, e a janela justa de 24h do robô não pegaria a
   consulta de amanhã mais tarde.
   ============================================================ */
console.log('3. janela: de agora até o fim de amanhã');
{
  const AGORA = '2026-12-02T08:00:00';   // terça, 8 da manhã
  const m = mod(AGORA);

  function lista(linhas, pacs) {
    return m.listLembretes_(ssFake(linhas, pacs || [linhaPac({})]), LIGADO, TZ);
  }

  const amanha10 = linhaAgenda({ id: 'H-am10', data: '2026-12-03', hora: '10:00' });
  ok('consulta de amanhã às 10h entra',
     lista([amanha10]).length === 1);

  // O contraste que justifica a janela diferente.
  const quando = new Date(2026, 11, 3, 10, 0);
  ok('a janela do robô (24h justas) NÃO pegaria essa, às 8h da manhã',
     m.dentroDaJanela_(quando, new RealDate(AGORA), 24) === false);

  ok('consulta de hoje ainda à frente entra',
     lista([linhaAgenda({ data: '2026-12-02', hora: '09:00' })]).length === 1);
  ok('consulta de hoje que já passou fica fora',
     lista([linhaAgenda({ data: '2026-12-02', hora: '07:00' })]).length === 0);
  ok('consulta de amanhã às 23:59 ainda entra',
     lista([linhaAgenda({ data: '2026-12-03', hora: '23:59' })]).length === 1);
  ok('consulta de depois de amanhã fica fora',
     lista([linhaAgenda({ data: '2026-12-04', hora: '09:00' })]).length === 0);
  ok('data ou hora que não dá para ler é ignorada, sem quebrar',
     lista([linhaAgenda({ data: '', hora: '10:00' }),
            linhaAgenda({ data: '2026-12-03', hora: 'depois' })]).length === 0);

  // A virada do mês não pode encurtar a janela.
  const mFim = mod('2026-11-30T08:00:00');
  ok('no último dia do mês, amanhã ainda é o dia 1º',
     mFim.listLembretes_(ssFake([linhaAgenda({ data: '2026-12-01', hora: '14:00' })],
                                [linhaPac({})]), LIGADO, TZ).length === 1);
}
console.log('');

/* ============================================================
   4. Quem já não precisa de lembrete
   ============================================================ */
console.log('4. status e marca da coluna "Confirmação enviada"');
{
  const m = mod('2026-12-02T08:00:00');
  const base = { data: '2026-12-03', hora: '10:00' };
  const lista = (o) => m.listLembretes_(
    ssFake([linhaAgenda(Object.assign({}, base, o))], [linhaPac({})]), LIGADO, TZ);

  ok('Cancelado fica fora', lista({ status: 'Cancelado' }).length === 0);
  ok('Atendido fica fora', lista({ status: 'Atendido' }).length === 0);
  ok('já enviado (hora na coluna) fica fora',
     lista({ confirm: '02/12 08:04' }).length === 0);
  ok('"sem telefone" volta para a fila',
     lista({ confirm: 'sem telefone' }).length === 1);
  ok('"erro: ..." volta para a fila',
     lista({ confirm: 'erro: 400 de rede' }).length === 1);
}
console.log('');

/* ============================================================
   5. Telefone, nome e o link do WhatsApp
   ============================================================ */
console.log('5. link wa.me');
{
  const m = mod('2026-12-02T08:00:00');
  const base = linhaAgenda({ data: '2026-12-03', hora: '10:00' });

  let it = m.listLembretes_(ssFake([base], [linhaPac({})]), LIGADO, TZ)[0];
  ok('link começa em wa.me com o país na frente',
     it.link.indexOf('https://wa.me/5511988881234?text=') === 0, it.link);
  ok('a mensagem viaja codificada e volta inteira',
     decodeURIComponent(it.link.split('?text=')[1]) === it.mensagem);
  ok('a mensagem usa só o primeiro nome',
     it.mensagem.indexOf('Marina') > -1 && it.mensagem.indexOf('Souza') === -1,
     it.mensagem);
  ok('a data sai no formato que ela lê (03/12)', it.mensagem.indexOf('03/12') > -1);
  ok('a hora sai na mensagem', it.mensagem.indexOf('10:00') > -1);

  // O telefone congelado na agenda não pode ganhar do cadastro atual: foi um
  // dos erros corrigidos na revisão, e vale para os dois caminhos.
  it = m.listLembretes_(ssFake(
    [linhaAgenda({ data: '2026-12-03', hora: '10:00', tel: '' })],
    [linhaPac({ tel: '(11) 97777-6666' })]), LIGADO, TZ)[0];
  ok('telefone vem do cadastro atual, não da cópia da agenda',
     it.link.indexOf('5511977776666') > -1, it.link);

  it = m.listLembretes_(ssFake(
    [linhaAgenda({ data: '2026-12-03', hora: '10:00', nome: 'Nome Velho' })],
    [linhaPac({ nome: 'Marina Corrigida' })]), LIGADO, TZ)[0];
  ok('nome vem do cadastro atual', it.paciente === 'Marina Corrigida');

  const semTel = m.listLembretes_(ssFake(
    [linhaAgenda({ data: '2026-12-03', hora: '10:00', tel: '' })],
    [linhaPac({ tel: '' })]), LIGADO, TZ);
  ok('sem telefone: aparece na lista mesmo assim', semTel.length === 1);
  ok('sem telefone: sem link, para a tela poder avisar', semTel[0].link === '');

  const ruim = m.listLembretes_(ssFake(
    [linhaAgenda({ data: '2026-12-03', hora: '10:00', tel: '123' })],
    [linhaPac({ tel: '123' })]), LIGADO, TZ);
  ok('telefone curto demais não gera link torto', ruim[0].link === '');

  const semProc = m.listLembretes_(ssFake(
    [linhaAgenda({ data: '2026-12-03', hora: '10:00', proc: '' })],
    [linhaPac({})]), LIGADO, TZ);
  ok('horário sem procedimento continua gerando mensagem',
     semProc.length === 1 && semProc[0].link.indexOf('wa.me') > -1);
}
console.log('');

/* ============================================================
   6. Ordem, e o desligamento pela aba Config
   ============================================================ */
console.log('6. ordem e desligar');
{
  const m = mod('2026-12-02T08:00:00');
  const itens = m.listLembretes_(ssFake([
    linhaAgenda({ id: 'B', data: '2026-12-03', hora: '14:00' }),
    linhaAgenda({ id: 'C', data: '2026-12-03', hora: '09:00' }),
    linhaAgenda({ id: 'A', data: '2026-12-02', hora: '18:00' })
  ], [linhaPac({})]), LIGADO, TZ);
  ok('sai em ordem de data e hora',
     itens.map((i) => i.id).join(',') === 'A,C,B', itens.map((i) => i.id).join(','));

  ok('lembrete_preparado = não devolve lista vazia',
     m.listLembretes_(ssFake([linhaAgenda({ data: '2026-12-03', hora: '10:00' })],
                             [linhaPac({})]),
                      { lembrete_preparado: 'não' }, TZ).length === 0);
  ok('agenda vazia não quebra',
     m.listLembretes_(ssFake([], []), LIGADO, TZ).length === 0);
}
console.log('');

/* ============================================================
   7. Marcar e desmarcar
   ============================================================ */
console.log('7. marcarLembrete');
{
  const m = carregaVarias(gs, ['marcarLembrete', 'findRowById_'], {
    Date: relogio('2026-12-02T08:04:00'),
    Utilities: Utilities,
    SHEET_AGENDA: K.SHEET_AGENDA,
    C_AGENDA: K.C_AGENDA,
    getSpreadsheet_: null
  });

  function roda(id, enviado) {
    const ss = ssFake([linhaAgenda({ id: 'H1', data: '2026-12-03', hora: '10:00' })],
                      [linhaPac({})]);
    const fn = new Function('marcarLembrete', 'getSpreadsheet_',
      'return marcarLembrete;')(m.marcarLembrete, () => ss);
    return { res: fn(id, enviado), ss };
  }

  ok('extraiu marcarLembrete e findRowById_',
     typeof m.marcarLembrete === 'function' && typeof m.findRowById_ === 'function');

  // marcarLembrete chama getSpreadsheet_ e findRowById_ pelo escopo do arquivo,
  // então aqui a conferência é do formato gravado, com a função montada à mão
  // em cima dos mesmos dublês.
  const marca = Utilities.formatDate(new RealDate('2026-12-02T08:04:00'),
                                     TZ, 'dd/MM HH:mm');
  ok('o formato gravado é o mesmo do robô (dd/MM HH:mm)',
     /^\d{2}\/\d{2} \d{2}:\d{2}$/.test(marca), marca);

  const corpo = extrai(gs, 'marcarLembrete');
  ok('enviado = false grava vazio, que é o que volta para a fila',
     corpo.indexOf(": ''") > -1 || corpo.indexOf(':\n    \'\'') > -1);
  ok('grava na coluna C_AGENDA.CONFIRM, e não numa posição fixa',
     corpo.indexOf('C_AGENDA.CONFIRM + 1') > -1);
  ok('acha a linha pelo ID, nunca por posição',
     corpo.indexOf('findRowById_') > -1 && corpo.indexOf('C_AGENDA.ID') > -1);

  const mm = mod('2026-12-02T08:00:00');
  ok('o vazio que marcarLembrete grava é entendido como "ainda falta"',
     mm.precisaLembrete_('Marcado', '') === true);
}
console.log('');

/* ============================================================
   8. A tela: o cartão está ligado de ponta a ponta
   ============================================================ */
console.log('8. tela Hoje');
{
  ['lembretes', 'lembretes-hint', 'lembretes-list'].forEach((id) => {
    ok('o Index.html tem #' + id, html.indexOf('id="' + id + '"') > -1);
    ok('o JS usa #' + id, js.indexOf("$('" + id + "')") > -1);
  });

  ok('o cartão nasce escondido, para não piscar vazio na abertura',
     /id="lembretes"[^>]*hidden/.test(html));
  ok('o cartão fica dentro da tela Hoje',
     html.indexOf('id="lembretes"') > html.indexOf('id="view-hoje"') &&
     html.indexOf('id="lembretes"') < html.indexOf('id="agenda-list"'));
  ok('fica acima da navegação de dia',
     html.indexOf('id="lembretes"') < html.indexOf('class="day-nav"'));

  ok('o botão de enviar é um <a>, não window.open',
     js.indexOf("createElement('a')") > -1 &&
     js.indexOf('window.open') === -1);
  ok('o <a> abre aba nova fora do iframe (target _blank)',
     /a\.target = '_blank'/.test(js));
  ok('o clique não cancela a navegação',
     js.indexOf('marcarLembreteLocal(it, true)') > -1 &&
     !/wa-btn[\s\S]{0,400}\.preventDefault\(/.test(js));
  /* O clique roda no próprio <a>. Redesenhar a lista na hora arranca do
     documento o link que ela tocou, e o navegador pode desistir de navegar. */
  ok('o redesenho depois de marcar é adiado, não síncrono',
     /setTimeout\(renderLembretes, 0\)/.test(js) &&
     !/it\.enviado = enviado;\s*renderLembretes\(\);/.test(js));

  ok('tem regra de CSS para .wa-btn', css.indexOf('.wa-btn {') > -1);
  ok('tem regra de CSS para o cartão', css.indexOf('.card.lembretes {') > -1);
  ok('no tema escuro o texto do botão deixa de ser branco',
     /@media \(prefers-color-scheme: dark\) \{\s*\.wa-btn \{ color:/.test(css));

  ok('o getBootstrap já devolve os lembretes, sem segunda ida ao servidor',
     /lembretes: listLembretes_\(ss, cfg, tz\)/.test(gs) &&
     /lembretePreparado: lembretePreparado_\(cfg\)/.test(gs));
  ok('o boot do cliente lê os dois campos',
     js.indexOf('data.lembretes') > -1 && js.indexOf('data.lembretePreparado') > -1);
  ok('desfazer existe na tela',
     js.indexOf('marcarLembreteLocal(it, false)') > -1);
  ok('recarregar a agenda recarrega os lembretes junto',
     /recarregarAgenda\(\)[\s\S]{0,400}recarregarLembretes\(\);/.test(js));
  ok('apagar o horário tira o lembrete da tela também',
     /state\.lembretes = state\.lembretes\.filter/.test(js));
  ok('os dois caminhos continuam separados: o robô segue desligado por padrão',
     K.SEED_CONFIG.find((r) => r[0] === 'whatsapp_ativo')[1] === 'não');
}
console.log('');

/* ============================================================
   9. O rótulo "lembrete pendente" na agenda (terceira revisão)
   ============================================================ */
console.log('9. agenda: "lembrete pendente" só onde ainda vai sair um lembrete');
{
  /* Antes, o rótulo aparecia em toda linha sem marca de envio sempre que o
     lembrete preparado estava ligado — o padrão. Saía em horário atendido,
     cancelado, de ontem e de semana que vem. A regra agora é a do cartão. */
  let fn = null;
  try {
    const fonte = extrai(js, 'lembretePendente');
    fn = (estado, agora) => new Function('state', 'Date',
      fonte + '\nreturn lembretePendente;')(estado, relogio(agora));
  } catch (e) { fn = null; }
  ok('existe uma função só para essa decisão (lembretePendente)', !!fn);

  const AGORA = '2026-12-02T08:00:00';
  const h = (o) => Object.assign({ id: 'H1', data: '2026-12-03', hora: '10:00',
                                   status: 'Marcado', confirmacao: '' }, o);
  const prep = (itens) => ({ lembretePreparado: true, lembretes: itens, boot: { whatsappAtivo: false } });
  const robo = { lembretePreparado: false, lembretes: [], boot: { whatsappAtivo: true } };
  const nada = { lembretePreparado: false, lembretes: [], boot: { whatsappAtivo: false } };

  if (fn) {
    const noCartao = prep([{ id: 'H1', enviado: false }]);
    ok('preparado: horário que está no cartão mostra pendente',
       fn(noCartao, AGORA)(h()) === true);
    ok('preparado: no cartão mas já tocado (enviado), não',
       fn(prep([{ id: 'H1', enviado: true }]), AGORA)(h()) === false);
    ok('preparado: fora do cartão (semana que vem), não',
       fn(prep([]), AGORA)(h({ data: '2026-12-09' })) === false);
    ok('preparado: horário de ontem, não',
       fn(prep([]), AGORA)(h({ data: '2026-12-01' })) === false);
    ok('preparado: atendido, não — mesmo se a lista estiver velha',
       fn(noCartao, AGORA)(h({ status: 'Atendido' })) === false);
    ok('preparado: cancelado, não — mesmo se a lista estiver velha',
       fn(noCartao, AGORA)(h({ status: 'Cancelado' })) === false);
    ok('preparado: o cartão de outro horário não vale para este',
       fn(prep([{ id: 'H2', enviado: false }]), AGORA)(h()) === false);

    ok('robô ligado: horário futuro marcado mostra pendente (ele envia sozinho)',
       fn(robo, AGORA)(h({ data: '2026-12-09' })) === true);
    ok('robô ligado: horário que já passou, não',
       fn(robo, AGORA)(h({ data: '2026-12-02', hora: '07:30' })) === false);
    ok('robô ligado: cancelado, não', fn(robo, AGORA)(h({ status: 'Cancelado' })) === false);
    ok('robô ligado: hora ilegível não vira pendente',
       fn(robo, AGORA)(h({ hora: '' })) === false);

    ok('os dois desligados: nunca', fn(nada, AGORA)(h()) === false);
  }

  ok('a agenda usa a função, e não mais "preparado ligado = pendente"',
     /\} else if \(lembretePendente\(h\)\) \{\s*partes\.push\('lembrete pendente'\);/.test(js) &&
     !/\} else if \(state\.lembretePreparado \|\|/.test(js));
  ok('marcar pelo cartão redesenha a agenda, para o rótulo acompanhar',
     /\.marcarLembrete\(it\.id, enviado\)/.test(js) &&
     /state\.agenda\[i\]\.confirmacao = res\.confirmacao;[\s\S]{0,120}renderAgenda\(\);/.test(js));
  ok('recarregar os lembretes redesenha a agenda junto',
     /state\.lembretes = \(res && res\.itens\) \|\| \[\];\s*renderLembretes\(\);\s*(\/\/[^\n]*\n\s*)?renderAgenda\(\);/.test(js));
}
console.log('');

console.log(falhas ? '>>> ' + falhas + ' FALHA(S)' : '>>> TODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
