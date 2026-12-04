/**
 * Prontuário — Duo Vitta
 * App web (Google Apps Script) de prontuário odontológico.
 *
 * Guarda os dados em duas planilhas da conta dela:
 *
 *   "Prontuário — Duo Vitta"            (criada por este script)
 *     Pacientes · Procedimentos · Fotos · Agenda · Preços · Config
 *
 *   "Consultório — Receitas e Despesas" (a do app financeiro, já existente)
 *     Lançamentos ← este script grava aqui as receitas dos atendimentos
 *
 * O encaixe com o financeiro é de propósito: quando ela salva um atendimento
 * com valor, a receita já entra na planilha do financeiro com Categoria =
 * origem do paciente e Subcategoria = procedimento. As subcategorias de
 * receita que já existiam lá são exatamente a lista de procedimentos, então
 * o app financeiro não precisou de nenhuma alteração.
 */

const APP_TITLE        = 'Prontuário — Duo Vitta';
const SPREADSHEET_NAME = 'Prontuário — Duo Vitta';

// Nome da planilha do app financeiro, usado para achá-la sozinho no Drive.
const FINANCE_SPREADSHEET_NAME = 'Consultório — Receitas e Despesas';
const FINANCE_SHEET_LANC       = 'Lançamentos';

const SHEET_PAC    = 'Pacientes';
const SHEET_PROC   = 'Procedimentos';
const SHEET_FOTOS  = 'Fotos';
const SHEET_AGENDA = 'Agenda';
const SHEET_PRECOS = 'Preços';
const SHEET_CONFIG = 'Config';

const PROP_SPREADSHEET_ID = 'SPREADSHEET_ID';
const PROP_FINANCE_ID     = 'FINANCE_SPREADSHEET_ID';
const PROP_WA_TOKEN       = 'WA_TOKEN';
const PROP_WA_PHONE_ID    = 'WA_PHONE_ID';
const PROP_WA_TEMPLATE    = 'WA_TEMPLATE';

const FOTOS_FOLDER = 'Prontuário — Fotos';

/* ---------- Colunas. Não reordene sem ajustar os índices. ---------- */

const H_PAC = ['ID', 'Nome', 'Nascimento', 'Telefone', 'Origem', 'Alergias / atenção',
               'Observações', 'Pasta (Drive)', 'Criado em'];
const C_PAC = { ID: 0, NOME: 1, NASC: 2, TEL: 3, ORIGEM: 4, ALERGIAS: 5, OBS: 6,
                PASTA: 7, CRIADO: 8 };

// 'Horário ID' entrou no fim, depois de 'Criado em': acrescentar coluna no
// fim não mexe em nenhum índice de C_PROC que já existia.
const H_PROC = ['ID', 'Paciente ID', 'Paciente', 'Data', 'Dentes', 'Procedimento',
                'Valor (R$)', 'Forma', 'Observações', 'Rabisco (Drive)',
                'Lançamento ID', 'Criado em', 'Horário ID'];
const C_PROC = { ID: 0, PAC_ID: 1, PAC_NOME: 2, DATA: 3, DENTES: 4, PROC: 5,
                 VALOR: 6, FORMA: 7, OBS: 8, RABISCO: 9, LANC_ID: 10, CRIADO: 11,
                 AGENDA_ID: 12 };

const H_FOTOS = ['ID', 'Paciente ID', 'Procedimento ID', 'Data', 'Momento',
                 'Legenda', 'File ID', 'Criado em', 'Miniatura ID'];
const C_FOTOS = { ID: 0, PAC_ID: 1, PROC_ID: 2, DATA: 3, MOMENTO: 4, LEGENDA: 5,
                  FILE_ID: 6, CRIADO: 7, THUMB: 8 };

const H_AGENDA = ['ID', 'Paciente ID', 'Paciente', 'Telefone', 'Data', 'Hora',
                  'Procedimento', 'Status', 'Confirmação enviada', 'Criado em',
                  'Calendar Event ID'];
const C_AGENDA = { ID: 0, PAC_ID: 1, PAC_NOME: 2, TEL: 3, DATA: 4, HORA: 5,
                   PROC: 6, STATUS: 7, CONFIRM: 8, CRIADO: 9, CAL_ID: 10 };

/**
 * Procedimentos e preços sugeridos. Depois de criada, quem manda é a aba
 * "Preços": ela edita lá e o app passa a mostrar a lista nova, sem mexer
 * no código. Os nomes têm que continuar iguais às subcategorias de receita
 * da planilha do financeiro, senão o lançamento cai em "(sem classificação)".
 */
const SEED_PRECOS = [
  ['Avaliação', 0],
  ['Instalação de aparelho', 0],
  ['Manutenção de aparelho', 0],
  ['Limpeza / profilaxia', 0],
  ['Restauração', 0],
  ['Clareamento', 0],
  ['Extração', 0],
  ['Documentação ortodôntica', 0],
  ['Outro procedimento', 0]
];

const ORIGENS = ['Consultório próprio', 'Consultório da tia', 'Parceria Smile'];

/**
 * Texto do lembrete preparado. Fica aqui só como padrão: quem manda é a
 * chave lembrete_texto da aba Config, que ela edita sozinha.
 */
const LEMBRETE_TEXTO_PADRAO =
  'Olá, {nome}! Confirmando sua consulta com a Dra. Beatriz no dia {data} ' +
  'às {hora}. Se precisar remarcar, é só avisar.';

const SEED_CONFIG = [
  ['origens_lancam_receita', 'Consultório próprio',
   'Origens em que o paciente paga direto para ela: o atendimento entra como ' +
   'receita no financeiro. As outras (tia, Smile) pagam por depósito — o valor ' +
   'fica no prontuário e ela lança o depósito no financeiro quando cair na ' +
   'conta. Mais de uma: separe com |'],
  ['antecedencia_horas', 24,
   'Quantas horas antes da consulta o lembrete sai (o robô roda de hora em hora)'],
  ['forma_padrao', 'Pix', 'Forma de recebimento que já vem marcada'],
  ['whatsapp_ativo', 'não', 'Mude para "sim" depois de configurar o WhatsApp'],
  ['lembrete_preparado', 'não',
   'Mostra na tela Hoje quem tem consulta amanhã, com a mensagem pronta para ' +
   'ela enviar pelo WhatsApp dela. NASCE DESLIGADO: ficou para depois de ela ' +
   'decidir por qual número os lembretes saem. Para ligar, troque para "sim" ' +
   'e recarregue o app — não precisa mexer no código nem reinstalar. Se um ' +
   'dia o envio automático for ligado, este tem de voltar para "não", senão ' +
   'os dois caminhos aparecem ao mesmo tempo'],
  ['lembrete_texto', LEMBRETE_TEXTO_PADRAO,
   'Texto do lembrete preparado. {nome} vira o primeiro nome, {data} vira ' +
   '03/12, {hora} vira 10:00 e {procedimento} vira o procedimento marcado'],
  ['calendar_ativo', 'sim',
   'Sincroniza a agenda com o Google Calendar dela. Cada horário marcado vira ' +
   'um evento no calendário; cancelar ou apagar remove. Troque para "não" se ' +
   'ela não quiser usar o Google Calendar'],
  ['calendar_duracao', 60,
   'Duração padrão dos eventos no Google Calendar, em minutos']
];

/* ============================================================
   Web app
   ============================================================ */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Rode esta função uma vez no editor (botão Executar) para criar a planilha,
 * ligar no financeiro e autorizar as permissões. Os links saem no log.
 */
function setup() {
  const ss = getSpreadsheet_();
  Logger.log('Prontuário: ' + ss.getUrl());

  const fin = findFinanceSpreadsheet_();
  if (fin) {
    Logger.log('Financeiro encontrado e ligado: ' + fin.getUrl());
  } else {
    Logger.log('ATENÇÃO: não achei a planilha "' + FINANCE_SPREADSHEET_NAME + '".');
    Logger.log('O prontuário funciona, mas não vai lançar as receitas no financeiro.');
    Logger.log('Rode ligarFinanceiro("ID_DA_PLANILHA") para ligar na mão.');
  }

  checarFusos_(ss, fin);
  return ss.getUrl();
}

/**
 * Datas e horários passam por três fusos: o do projeto (quem cria as datas),
 * o da planilha do prontuário e o da planilha do financeiro (quem as guarda).
 * Se divergirem, a data de uma receita pode cair no dia anterior e o lembrete
 * sai na hora errada. O do prontuário é nosso e é acertado aqui; os outros
 * dois dependem de clique, então o log diz onde.
 */
function checarFusos_(ss, fin) {
  const tz = Session.getScriptTimeZone();

  if (tz !== 'America/Sao_Paulo') {
    Logger.log('ATENÇÃO: o fuso deste projeto é ' + tz + '. Troque para ' +
               '"(GMT-03:00) São Paulo" em Configurações do projeto (ícone de ' +
               'engrenagem, à esquerda) → Fuso horário, e rode setup() de novo.');
  }
  if (ss.getSpreadsheetTimeZone() !== tz) {
    ss.setSpreadsheetTimeZone(tz);
    Logger.log('Fuso da planilha do prontuário ajustado para ' + tz + '.');
  }
  if (fin && fin.getSpreadsheetTimeZone() !== tz) {
    Logger.log('ATENÇÃO: a planilha do financeiro está no fuso ' +
               fin.getSpreadsheetTimeZone() + ' e este projeto em ' + tz +
               '. Deixe os dois iguais (na planilha: Arquivo → Configurações → ' +
               'Fuso horário), senão a data da receita pode cair um dia antes.');
  }
  if (tz === 'America/Sao_Paulo' && (!fin || fin.getSpreadsheetTimeZone() === tz)) {
    Logger.log('Fusos ok: ' + tz + '.');
  }
}

/* ============================================================
   Planilhas: localizar / criar / formatar
   ============================================================ */

function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(PROP_SPREADSHEET_ID);

  if (savedId) {
    // Com ID salvo, a planilha existe. Falha ao abrir é passageira (o Google
    // devolve "serviço indisponível" de vez em quando) ou de permissão — e
    // nunca motivo para criar outra. Criar aqui, como era antes, trocava a
    // planilha dela por uma vazia em silêncio: os pacientes sumiam do app e
    // tudo o que ela salvasse depois ia para a planilha nova.
    //
    // Se a planilha foi mesmo apagada de vez, o caminho é apagar a
    // propriedade SPREADSHEET_ID nas configurações do projeto (ver
    // COMO_INSTALAR.md): aí a próxima chamada cria uma nova, de propósito.
    const ss = abrirPlanilhaSalva_(savedId);
    ensureStructure_(ss);
    return ss;
  }

  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }
  if (!ss) {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
    // Planilha nasce no mesmo fuso do projeto que grava as datas nela.
    ss.setSpreadsheetTimeZone(Session.getScriptTimeZone());
  }

  props.setProperty(PROP_SPREADSHEET_ID, ss.getId());
  ensureStructure_(ss);
  return ss;
}

/**
 * Abre a planilha pelo ID salvo, com uma segunda tentativa: a falha comum é
 * passageira e some em meio segundo. Se as duas falharem, o erro sobe com um
 * recado que ela entende — e nada é criado no lugar.
 */
function abrirPlanilhaSalva_(id) {
  try {
    return SpreadsheetApp.openById(id);
  } catch (e) {
    Utilities.sleep(800);
    try {
      return SpreadsheetApp.openById(id);
    } catch (e2) {
      Logger.log('Não abriu a planilha ' + id + ': ' + e2.message);
      throw new Error('Não consegui abrir a planilha agora. Espere um pouco ' +
                      'e tente de novo. Nada foi perdido.');
    }
  }
}

/* Qual planilha já foi conferida NESTA execução. Salvar um atendimento com
   foto chama getSpreadsheet_() três vezes, e cada conferência custava seis
   idas à planilha. Vale só dentro da execução: a próxima começa do zero e
   volta a consertar aba que tenha sumido. */
let estruturaConferida_ = null;

function ensureStructure_(ss) {
  if (estruturaConferida_ === ss.getId()) return;

  // Uma leitura só da lista de abas, em vez de um getSheetByName por aba.
  const existentes = {};
  ss.getSheets().forEach(function (sh) { existentes[sh.getName()] = true; });

  let criou = false;
  [[SHEET_PAC, H_PAC, 0], [SHEET_PROC, H_PROC, 1],
   [SHEET_FOTOS, H_FOTOS, 2], [SHEET_AGENDA, H_AGENDA, 3]].forEach(function (d) {
    if (!existentes[d[0]]) {
      ensureSheet_(ss, d[0], d[1], d[2]);
      criou = true;
    }
  });
  if (!existentes[SHEET_PRECOS]) { ensurePrecos_(ss); criou = true; }
  if (!existentes[SHEET_CONFIG]) { ensureConfig_(ss); criou = true; }

  // A aba que a planilha nova traz de fábrica só sai depois de as nossas
  // existirem, e só se estiver vazia. Antes isso era conferido em toda
  // chamada; agora, só quando alguma aba foi criada.
  if (criou) {
    const todas = ss.getSheets();
    todas.forEach(function (sh) {
      const name = sh.getName();
      // O nome muda com o idioma da conta: Sheet1, Planilha1 ou Página1.
      if ((name === 'Sheet1' || name === 'Planilha1' || name === 'Página1') &&
          sh.getLastRow() === 0 &&
          todas.length > 1) {
        ss.deleteSheet(sh);
      }
    });
  }

  estruturaConferida_ = ss.getId();
}

function ensureSheet_(ss, name, headers, position) {
  let sheet = ss.getSheetByName(name);
  if (sheet) return sheet;

  sheet = ss.insertSheet(name, position);
  sheet.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);

  const rows = sheet.getMaxRows() - 1;
  // IDs como texto, para a planilha nunca tratá-los como número.
  sheet.getRange(2, 1, rows, 1).setNumberFormat('@');

  headers.forEach(function (h, i) {
    if (h === 'Data' || h === 'Nascimento') {
      sheet.getRange(2, i + 1, rows, 1).setNumberFormat('dd/mm/yyyy');
    } else if (h === 'Valor (R$)') {
      sheet.getRange(2, i + 1, rows, 1).setNumberFormat('R$ #,##0.00');
    } else if (h === 'Criado em') {
      sheet.getRange(2, i + 1, rows, 1).setNumberFormat('dd/mm/yyyy hh:mm');
    } else if (h === 'Telefone' || h === 'Hora' || h === 'Paciente ID' ||
               h === 'Procedimento ID' || h === 'Lançamento ID' ||
               h === 'Horário ID') {
      sheet.getRange(2, i + 1, rows, 1).setNumberFormat('@');
    }
    sheet.setColumnWidth(i + 1, columnWidth_(h));
  });

  return sheet;
}

function columnWidth_(header) {
  switch (header) {
    case 'ID': case 'Paciente ID': case 'Procedimento ID': case 'Lançamento ID':
    case 'Horário ID':
      return 95;
    case 'Nome': case 'Paciente': case 'Procedimento':
      return 200;
    case 'Observações': case 'Alergias / atenção': case 'Legenda':
      return 240;
    case 'Dentes':
      return 150;
    case 'Hora': case 'Status': case 'Momento':
      return 90;
    case 'Pasta (Drive)': case 'Rabisco (Drive)': case 'File ID': case 'Miniatura ID':
      return 120;
    case 'Criado em':
      return 130;
    default:
      return 110;
  }
}

function ensurePrecos_(ss) {
  let sheet = ss.getSheetByName(SHEET_PRECOS);
  if (sheet) return sheet;

  sheet = ss.insertSheet(SHEET_PRECOS);
  sheet.getRange(1, 1, 1, 2)
    .setValues([['Procedimento', 'Valor sugerido (R$)']])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);
  sheet.getRange(2, 1, SEED_PRECOS.length, 2).setValues(SEED_PRECOS);
  sheet.getRange(2, 2, sheet.getMaxRows() - 1, 1).setNumberFormat('R$ #,##0.00');
  sheet.setColumnWidth(1, 240);
  sheet.setColumnWidth(2, 150);

  sheet.getRange(SEED_PRECOS.length + 3, 1).setValue(
    'Edite os valores acima: o app usa como sugestão ao lançar o atendimento. ' +
    'Valor 0 = o app não sugere nada e ela digita. Mantenha os nomes iguais às ' +
    'subcategorias de receita da planilha do financeiro.');
  sheet.getRange(SEED_PRECOS.length + 3, 1).setFontColor('#8A8378').setFontSize(9);
  return sheet;
}

function ensureConfig_(ss) {
  let sheet = ss.getSheetByName(SHEET_CONFIG);
  if (sheet) return sheet;

  sheet = ss.insertSheet(SHEET_CONFIG);
  sheet.getRange(1, 1, 1, 3)
    .setValues([['Chave', 'Valor', 'O que faz']])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);
  sheet.getRange(2, 1, SEED_CONFIG.length, 3).setValues(SEED_CONFIG);
  sheet.setColumnWidth(1, 170);
  sheet.setColumnWidth(2, 110);
  sheet.setColumnWidth(3, 420);
  return sheet;
}

function getConfig_(ss) {
  ss = ss || getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_CONFIG);
  const lastRow = sheet.getLastRow();
  const out = {};
  if (lastRow >= 2) {
    sheet.getRange(2, 1, lastRow - 1, 2).getValues().forEach(function (r) {
      const k = String(r[0] || '').trim();
      if (k) out[k] = r[1];
    });
  }
  return out;
}

/* ---------- Planilha do financeiro ---------- */

function findFinanceSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(PROP_FINANCE_ID);

  if (savedId) {
    try { return SpreadsheetApp.openById(savedId); } catch (e) { /* segue a busca */ }
  }

  const files = DriveApp.getFilesByName(FINANCE_SPREADSHEET_NAME);
  while (files.hasNext()) {
    const file = files.next();
    if (file.getMimeType() === MimeType.GOOGLE_SHEETS) {
      try {
        const ss = SpreadsheetApp.openById(file.getId());
        if (ss.getSheetByName(FINANCE_SHEET_LANC)) {
          props.setProperty(PROP_FINANCE_ID, ss.getId());
          return ss;
        }
      } catch (e) { /* tenta a próxima */ }
    }
  }
  return null;
}

/**
 * Ligar o prontuário numa planilha financeira específica, caso a busca pelo
 * nome não ache (planilha renomeada, por exemplo). Rode no editor passando
 * o ID que aparece na URL da planilha.
 */
function ligarFinanceiro(spreadsheetId) {
  const ss = SpreadsheetApp.openById(spreadsheetId);
  if (!ss.getSheetByName(FINANCE_SHEET_LANC)) {
    throw new Error('Essa planilha não tem a aba "' + FINANCE_SHEET_LANC + '".');
  }
  PropertiesService.getScriptProperties().setProperty(PROP_FINANCE_ID, ss.getId());
  Logger.log('Ligado em: ' + ss.getUrl());
  return ss.getUrl();
}

/* ============================================================
   Utilidades
   ============================================================ */

function newId_(prefix) {
  return prefix + Utilities.getUuid().slice(0, 8);
}

function isoToDate_(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) {
    throw new Error('Data inválida.');
  }
  const p = String(iso).split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function dateToIso_(value, tz) {
  if (!(value instanceof Date)) return '';
  return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
}

function cellIso_(value, tz) {
  // A coluna pode vir como Date (formatada) ou como texto, se ela digitou na mão.
  if (value instanceof Date) return Utilities.formatDate(value, tz, 'yyyy-MM-dd');
  const s = String(value || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const br = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (br) return br[3] + '-' + br[2] + '-' + br[1];
  return '';
}

function cellHora_(value, tz) {
  if (value instanceof Date) return Utilities.formatDate(value, tz, 'HH:mm');
  const s = String(value || '').trim();
  const m = s.match(/^(\d{1,2})[:h]?(\d{2})?$/);
  if (m) {
    return String(Number(m[1])).padStart(2, '0') + ':' + (m[2] || '00');
  }
  return s;
}

/**
 * Normaliza telefone brasileiro para o formato que a API do WhatsApp usa:
 * 55 + DDD + número, só dígitos. Devolve '' se não der para aproveitar.
 */
function normalizePhone_(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length === 10 || d.length === 11) d = '55' + d;          // faltou o país
  if (d.length === 12 || d.length === 13) {
    if (d.slice(0, 2) !== '55') return '';
    return d;
  }
  return '';
}

/**
 * Próxima linha livre da aba, aumentando a aba quando ela enche.
 *
 * Uma aba nova nasce com 1000 linhas, e getRange fora do tamanho da aba lança
 * erro — sem isto, a gravação 1000 quebraria (uns 4 meses de atendimentos).
 * As linhas novas copiam a formatação da última (ID e hora como texto, data,
 * moeda), para "10:00" não virar um horário de 1899 e o ID não virar número.
 */
function nextRow_(sheet) {
  const target = Math.max(sheet.getLastRow(), 1) + 1;
  const max = sheet.getMaxRows();
  if (target > max) {
    const add = 500;
    sheet.insertRowsAfter(max, add);
    if (max >= 2) {
      const cols = sheet.getMaxColumns();
      sheet.getRange(max, 1, 1, cols)
        .copyFormatToRange(sheet, 1, cols, max + 1, max + add);
    }
  }
  return target;
}

function findRowById_(sheet, id, idCol) {
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return -1;
  const ids = sheet.getRange(2, (idCol || 0) + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return -1;
}

/* ============================================================
   Carga inicial do app
   ============================================================ */

/**
 * Regime de caixa: só vira receita o que cai na conta dela. Paciente do
 * consultório próprio paga direto para ela; tia e Smile pagam por depósito,
 * que ela lança no financeiro quando entra — lançar também o atendimento
 * contaria o mesmo dinheiro duas vezes. Quem decide é a aba Config.
 */
function origensLancam_(cfg) {
  const raw = (cfg && cfg.origens_lancam_receita != null &&
               String(cfg.origens_lancam_receita).trim() !== '')
    ? String(cfg.origens_lancam_receita) : ORIGENS[0];
  return raw.split('|')
    .map(function (s) { return s.trim(); })
    .filter(function (s) { return s !== ''; });
}

function getBootstrap() {
  const ss = getSpreadsheet_();
  const tz = ss.getSpreadsheetTimeZone();
  const cfg = getConfig_(ss);

  // Procedimentos e preços
  const precosSheet = ss.getSheetByName(SHEET_PRECOS);
  const procedimentos = [];
  const lastPreco = precosSheet.getLastRow();
  if (lastPreco >= 2) {
    precosSheet.getRange(2, 1, lastPreco - 1, 2).getValues().forEach(function (r) {
      const nome = String(r[0] || '').trim();
      // A linha de recado no fim da aba é longa e não é procedimento.
      if (!nome || nome.length > 60) return;
      procedimentos.push({ nome: nome, valor: Number(r[1]) || 0 });
    });
  }

  // Formas de recebimento: lidas do financeiro, para as duas pontas baterem.
  let formas = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito',
                'Transferência', 'Boleto'];
  const fin = findFinanceSpreadsheet_();
  if (fin) {
    const cat = fin.getSheetByName('Categorias');
    if (cat && cat.getLastRow() >= 2) {
      const lidas = [];
      cat.getRange(2, 1, cat.getLastRow() - 1, 2).getValues().forEach(function (r) {
        if (String(r[0] || '').trim() === 'Forma') {
          const nome = String(r[1] || '').trim();
          if (nome) lidas.push(nome);
        }
      });
      if (lidas.length) formas = lidas;
    }
  }

  return {
    pacientes: listPacientes_(ss, tz),
    procedimentos: procedimentos,
    origens: ORIGENS,
    origensLancam: origensLancam_(cfg),
    formas: formas,
    formaPadrao: String(cfg.forma_padrao || 'Pix'),
    agenda: listAgenda_(ss, tz),
    sheetUrl: ss.getUrl(),
    financeiroUrl: fin ? fin.getUrl() : '',
    financeiroLigado: !!fin,
    whatsappAtivo: waConfigured_() &&
                   String(cfg.whatsapp_ativo || '').toLowerCase().indexOf('s') === 0,
    // Os lembretes vêm na carga inicial, e não numa chamada à parte: é a
    // primeira coisa que ela olha de manhã e cada ida ao servidor custa 1 ou
    // 2 segundos.
    lembretePreparado: lembretePreparado_(cfg),
    lembretes: listLembretes_(ss, cfg, tz),
    hoje: Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd')
  };
}

/* ============================================================
   Pacientes
   ============================================================ */

function listPacientes_(ss, tz) {
  const sheet = ss.getSheetByName(SHEET_PAC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, H_PAC.length).getValues();
  const out = [];
  values.forEach(function (row) {
    const nome = String(row[C_PAC.NOME] || '').trim();
    if (!nome) return;
    out.push({
      id: String(row[C_PAC.ID] || ''),
      nome: nome,
      nascimento: cellIso_(row[C_PAC.NASC], tz),
      telefone: String(row[C_PAC.TEL] || '').trim(),
      origem: String(row[C_PAC.ORIGEM] || '').trim(),
      alergias: String(row[C_PAC.ALERGIAS] || '').trim(),
      obs: String(row[C_PAC.OBS] || '').trim()
    });
  });

  out.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  return out;
}

function savePaciente(p) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_PAC);
  const nome = String(p.nome || '').trim();
  if (!nome) throw new Error('O paciente precisa de um nome.');

  const nasc = p.nascimento ? isoToDate_(p.nascimento) : '';
  const origem = String(p.origem || '').trim() || ORIGENS[0];

  if (p.id) {
    const row = findRowById_(sheet, p.id, C_PAC.ID);
    if (row < 0) throw new Error('Paciente não encontrado.');
    sheet.getRange(row, C_PAC.NOME + 1).setValue(nome);
    sheet.getRange(row, C_PAC.NASC + 1).setValue(nasc);
    sheet.getRange(row, C_PAC.TEL + 1).setValue(String(p.telefone || '').trim());
    sheet.getRange(row, C_PAC.ORIGEM + 1).setValue(origem);
    sheet.getRange(row, C_PAC.ALERGIAS + 1).setValue(String(p.alergias || '').trim());
    sheet.getRange(row, C_PAC.OBS + 1).setValue(String(p.obs || '').trim());
    return { ok: true, id: p.id };
  }

  const id = newId_('P');
  const row = new Array(H_PAC.length).fill('');
  row[C_PAC.ID]       = id;
  row[C_PAC.NOME]     = nome;
  row[C_PAC.NASC]     = nasc;
  row[C_PAC.TEL]      = String(p.telefone || '').trim();
  row[C_PAC.ORIGEM]   = origem;
  row[C_PAC.ALERGIAS] = String(p.alergias || '').trim();
  row[C_PAC.OBS]      = String(p.obs || '').trim();
  row[C_PAC.CRIADO]   = new Date();

  const target = nextRow_(sheet);
  sheet.getRange(target, 1, 1, H_PAC.length).setValues([row]);
  return { ok: true, id: id };
}

/**
 * Ficha completa de um paciente: histórico de procedimentos, fotos e os
 * próximos horários na agenda. É o que abre quando ela toca no nome.
 */
function getFicha(pacienteId) {
  const ss = getSpreadsheet_();
  const tz = ss.getSpreadsheetTimeZone();

  const procSheet = ss.getSheetByName(SHEET_PROC);
  const procedimentos = [];
  const lastProc = procSheet.getLastRow();
  if (lastProc >= 2) {
    procSheet.getRange(2, 1, lastProc - 1, H_PROC.length).getValues().forEach(function (row) {
      if (String(row[C_PROC.PAC_ID] || '') !== String(pacienteId)) return;
      const data = cellIso_(row[C_PROC.DATA], tz);
      if (!data) return;
      procedimentos.push({
        id: String(row[C_PROC.ID] || ''),
        data: data,
        dentes: String(row[C_PROC.DENTES] || '').trim(),
        procedimento: String(row[C_PROC.PROC] || '').trim(),
        valor: Number(row[C_PROC.VALOR]) || 0,
        forma: String(row[C_PROC.FORMA] || '').trim(),
        obs: String(row[C_PROC.OBS] || '').trim(),
        rabisco: String(row[C_PROC.RABISCO] || '').trim(),
        lancamentoId: String(row[C_PROC.LANC_ID] || '').trim()
      });
    });
  }
  procedimentos.sort(function (a, b) { return a.data < b.data ? 1 : -1; });

  const fotoSheet = ss.getSheetByName(SHEET_FOTOS);
  const fotos = [];
  const lastFoto = fotoSheet.getLastRow();
  if (lastFoto >= 2) {
    fotoSheet.getRange(2, 1, lastFoto - 1, H_FOTOS.length).getValues().forEach(function (row) {
      if (String(row[C_FOTOS.PAC_ID] || '') !== String(pacienteId)) return;
      const fileId = String(row[C_FOTOS.FILE_ID] || '').trim();
      if (!fileId) return;
      fotos.push({
        id: String(row[C_FOTOS.ID] || ''),
        procedimentoId: String(row[C_FOTOS.PROC_ID] || '').trim(),
        data: cellIso_(row[C_FOTOS.DATA], tz),
        momento: String(row[C_FOTOS.MOMENTO] || '').trim(),
        legenda: String(row[C_FOTOS.LEGENDA] || '').trim(),
        fileId: fileId,
        thumbId: String(row[C_FOTOS.THUMB] || '').trim(),
        // A imagem da grade vem depois, por getMiniaturas(). O link abaixo é
        // para abrir a foto inteira numa aba nova, fora do iframe.
        url: 'https://drive.google.com/file/d/' + fileId + '/view'
      });
    });
  }
  fotos.sort(function (a, b) { return a.data < b.data ? 1 : -1; });

  // Mapa dente → quantas vezes foi mexido, para o odontograma marcar histórico.
  const historico = {};
  procedimentos.forEach(function (p) {
    if (!p.dentes) return;
    p.dentes.split(',').forEach(function (d) {
      const t = d.trim();
      if (t) historico[t] = (historico[t] || 0) + 1;
    });
  });

  return {
    procedimentos: procedimentos,
    fotos: fotos,
    historico: historico,
    total: procedimentos.reduce(function (s, p) { return s + p.valor; }, 0)
  };
}

/* ============================================================
   Atendimento: grava o procedimento e lança a receita no financeiro
   ============================================================ */

/**
 * Grava o atendimento e lança a receita no financeiro.
 *
 * Roda sob trava: uma tentativa repetida que chegue enquanto a primeira ainda
 * está gravando não pode passar pela conferência de duplicata ao mesmo tempo
 * que ela, e dois salvamentos simultâneos não podem disputar a mesma linha
 * livre da aba.
 */
function saveAtendimento(a) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) {
    throw new Error('O app ainda está salvando outra coisa. Tente de novo.');
  }
  try {
    return saveAtendimentoTravado_(a);
  } finally {
    lock.releaseLock();
  }
}

function saveAtendimentoTravado_(a) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_PROC);

  const pacienteId = String(a.pacienteId || '').trim();
  if (!pacienteId) throw new Error('Escolha o paciente.');

  const paciente = getPacienteRow_(ss, pacienteId);
  if (!paciente) throw new Error('Paciente não encontrado.');

  const procedimento = String(a.procedimento || '').trim();
  if (!procedimento) throw new Error('Escolha o procedimento.');

  const dataDate = isoToDate_(a.data);
  const valor = Number(a.valor) || 0;
  if (valor < 0) throw new Error('Valor inválido.');

  const dentes = (a.dentes || []).map(function (d) { return String(d).trim(); })
                                 .filter(function (d) { return d; });

  // O ID nasce no aparelho, quando a tela de atendimento abre, e é o mesmo em
  // todas as tentativas de salvar. Se a resposta da primeira se perdeu no
  // caminho (4G caindo) e ela tocou em salvar de novo, a linha já existe:
  // devolve o que foi gravado em vez de gravar outra vez. Sem isso, o
  // atendimento e a receita entravam em dobro, e o mesmo dinheiro era contado
  // duas vezes no financeiro.
  const idAparelho = String(a.id || '').trim();
  const id = /^A[0-9a-f]{8}$/.test(idAparelho) ? idAparelho : newId_('A');
  const jaGravado = findRowById_(sheet, id, C_PROC.ID);
  if (jaGravado > 0) return respostaJaGravado_(ss, sheet, jaGravado, a.agendaId);

  // Rabisco: PNG desenhado com a caneta, salvo na pasta do paciente.
  let rabiscoId = '';
  if (a.rabisco) {
    try {
      rabiscoId = salvarImagem_(paciente, a.rabisco,
        'rabisco-' + a.data + '-' + id + '.png');
    } catch (e) {
      // Perder o rabisco não pode impedir o atendimento de ser salvo.
      rabiscoId = '';
    }
  }

  const origem = paciente.origem || ORIGENS[0];
  const lancavel = origensLancam_(getConfig_(ss)).indexOf(origem) > -1;

  // O atendimento é gravado ANTES da receita. Se esta gravação falhar, nada
  // entrou no financeiro. Na ordem inversa, como era antes, sobrava receita
  // sem o atendimento que a gerou — e a nova tentativa lançava outra.
  const row = new Array(H_PROC.length).fill('');
  row[C_PROC.ID]       = id;
  row[C_PROC.PAC_ID]   = pacienteId;
  row[C_PROC.PAC_NOME] = paciente.nome;
  row[C_PROC.DATA]     = dataDate;
  row[C_PROC.DENTES]   = dentes.join(', ');
  row[C_PROC.PROC]     = procedimento;
  row[C_PROC.VALOR]    = valor;
  row[C_PROC.FORMA]    = String(a.forma || '').trim();
  row[C_PROC.OBS]      = String(a.obs || '').trim();
  row[C_PROC.RABISCO]  = rabiscoId;
  row[C_PROC.LANC_ID]  = '';           // preenchido abaixo, se a receita entrar
  row[C_PROC.CRIADO]   = new Date();
  // Guardado para apagar o atendimento poder devolver o horário à agenda.
  row[C_PROC.AGENDA_ID] = String(a.agendaId || '').trim();

  const target = nextRow_(sheet);
  sheet.getRange(target, 1, 1, H_PROC.length).setValues([row]);

  // Receita no financeiro, só para origem em que o dinheiro cai direto na
  // conta dela (ver origensLancam_). O atendimento já está salvo: um erro na
  // planilha do financeiro não pode desfazê-lo. O app avisa, e ela lança à mão.
  let lancado = false;
  let erroFinanceiro = '';
  if (valor > 0 && lancavel && a.lancarFinanceiro !== false) {
    let res = { ok: false, id: '' };
    try {
      res = lancarReceita_({
        data: a.data,
        origem: origem,
        procedimento: procedimento,
        paciente: paciente.nome,
        valor: valor,
        forma: String(a.forma || '').trim()
      });
    } catch (e) {
      erroFinanceiro = e.message || 'erro ao gravar no financeiro';
    }
    if (res.ok) {
      lancado = true;
      // Separado do try acima de propósito: se só este vínculo falhar, a
      // receita ENTROU. Dizer a ela para lançar à mão criaria a duplicata que
      // esta função existe para evitar.
      try {
        sheet.getRange(target, C_PROC.LANC_ID + 1).setValue(res.id);
      } catch (e) {
        Logger.log('Receita ' + res.id + ' lançada, mas o vínculo com o ' +
                   'atendimento ' + id + ' não foi gravado: ' + e.message);
      }
    }
  }

  // Se o atendimento veio de um horário da agenda, marca como atendido.
  if (a.agendaId) {
    try { setStatusAgenda(a.agendaId, 'Atendido'); } catch (e) { /* não crítico */ }
  }

  return { ok: true, id: id, lancado: lancado, lancavel: lancavel,
           origem: origem, valor: valor, erroFinanceiro: erroFinanceiro };
}

/**
 * Resposta para uma tentativa repetida: lê o que a primeira gravou, sem
 * gravar nada de novo. É a mesma forma de resposta de um salvamento normal,
 * para a tela mostrar o recado de sempre.
 */
function respostaJaGravado_(ss, sheet, row, agendaId) {
  const v = sheet.getRange(row, 1, 1, H_PROC.length).getValues()[0];
  const paciente = getPacienteRow_(ss, String(v[C_PROC.PAC_ID] || ''));
  const origem = (paciente && paciente.origem) || ORIGENS[0];
  const valor = Number(v[C_PROC.VALOR]) || 0;
  const lancavel = origensLancam_(getConfig_(ss)).indexOf(origem) > -1;
  const lancado = String(v[C_PROC.LANC_ID] || '').trim() !== '';

  // A primeira pode ter morrido antes de marcar o horário como atendido.
  if (agendaId) {
    try { setStatusAgenda(agendaId, 'Atendido'); } catch (e) { /* não crítico */ }
  }

  return {
    ok: true, id: String(v[C_PROC.ID] || ''), lancado: lancado,
    lancavel: lancavel, origem: origem, valor: valor, repetido: true,
    erroFinanceiro: (valor > 0 && lancavel && !lancado)
      ? 'não consta lançamento dele no financeiro' : ''
  };
}

function getPacienteRow_(ss, pacienteId) {
  const sheet = ss.getSheetByName(SHEET_PAC);
  const row = findRowById_(sheet, pacienteId, C_PAC.ID);
  if (row < 0) return null;
  const v = sheet.getRange(row, 1, 1, H_PAC.length).getValues()[0];
  return {
    row: row,
    id: String(v[C_PAC.ID] || ''),
    nome: String(v[C_PAC.NOME] || '').trim(),
    telefone: String(v[C_PAC.TEL] || '').trim(),
    origem: String(v[C_PAC.ORIGEM] || '').trim(),
    pastaId: String(v[C_PAC.PASTA] || '').trim()
  };
}

/**
 * Grava uma linha de Receita na planilha do app financeiro, no mesmo formato
 * que o app de lá usa — inclusive o ID com prefixo "L", para o botão de
 * excluir do Painel continuar funcionando.
 */
function lancarReceita_(r) {
  const fin = findFinanceSpreadsheet_();
  if (!fin) return { ok: false, id: '' };

  const sheet = fin.getSheetByName(FINANCE_SHEET_LANC);
  if (!sheet) return { ok: false, id: '' };

  const p = String(r.data).split('-');
  const id = 'L' + Utilities.getUuid().slice(0, 8);

  // Ordem da aba Lançamentos do financeiro:
  // ID, Data, Mês, Tipo, Categoria, Subcategoria, Descrição, Valor, Forma
  const row = [
    id,
    new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])),
    p[0] + '-' + p[1],
    'Receita',
    r.origem,
    r.procedimento,
    r.paciente,
    r.valor,
    r.forma || ''
  ];

  const target = nextRow_(sheet);
  sheet.getRange(target, 1, 1, row.length).setValues([row]);
  return { ok: true, id: id };
}

/**
 * Apaga o atendimento e, junto, a receita que ele gerou no financeiro —
 * senão o dinheiro ficaria contado sem o procedimento que o originou.
 *
 * Se o atendimento tinha vindo de um horário da agenda, o horário volta a
 * "Marcado": apagar o atendimento desfaz o atendimento, e deixar o horário
 * como "Atendido" tirava o botão atender dele — ela não tinha como refazer
 * o atendimento pela agenda.
 */
function deleteAtendimento(id) {
  if (!id) return { ok: false, error: 'Atendimento sem ID.' };

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_PROC);
  const row = findRowById_(sheet, id, C_PROC.ID);
  if (row < 0) return { ok: false, error: 'Não encontrado.' };

  const valores = sheet.getRange(row, 1, 1, H_PROC.length).getValues()[0];
  const lancId = String(valores[C_PROC.LANC_ID] || '').trim();
  const agendaId = String(valores[C_PROC.AGENDA_ID] || '').trim();
  sheet.deleteRow(row);

  if (lancId) {
    const fin = findFinanceSpreadsheet_();
    if (fin) {
      const lanc = fin.getSheetByName(FINANCE_SHEET_LANC);
      const lrow = findRowById_(lanc, lancId, 0);
      if (lrow > 0) lanc.deleteRow(lrow);
    }
  }

  // Só desfaz o "Atendido" que este atendimento causou. Horário que ela
  // cancelou depois fica cancelado, e horário já apagado não volta.
  let voltou = false;
  if (agendaId) {
    const ag = ss.getSheetByName(SHEET_AGENDA);
    const arow = findRowById_(ag, agendaId, C_AGENDA.ID);
    if (arow > 0) {
      const st = String(ag.getRange(arow, C_AGENDA.STATUS + 1).getValue() || '').trim();
      if (st === 'Atendido') {
        ag.getRange(arow, C_AGENDA.STATUS + 1).setValue('Marcado');
        voltou = true;
      }
    }
  }
  return { ok: true, horarioVoltou: voltou };
}

/* ============================================================
   Fotos
   ============================================================ */

function getPastaPaciente_(paciente) {
  if (paciente.pastaId) {
    try { return DriveApp.getFolderById(paciente.pastaId); } catch (e) { /* recria */ }
  }

  const raiz = DriveApp.getFoldersByName(FOTOS_FOLDER);
  const base = raiz.hasNext() ? raiz.next() : DriveApp.createFolder(FOTOS_FOLDER);

  const nomePasta = paciente.nome + ' (' + paciente.id + ')';
  const existentes = base.getFoldersByName(nomePasta);
  const pasta = existentes.hasNext() ? existentes.next() : base.createFolder(nomePasta);

  const ss = getSpreadsheet_();
  ss.getSheetByName(SHEET_PAC)
    .getRange(paciente.row, C_PAC.PASTA + 1)
    .setValue(pasta.getId());
  paciente.pastaId = pasta.getId();
  return pasta;
}

function salvarImagem_(paciente, dataUrl, nome, subpasta) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error('Imagem em formato inesperado.');

  const blob = Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], nome);
  let pasta = getPastaPaciente_(paciente);
  if (subpasta) {
    const it = pasta.getFoldersByName(subpasta);
    pasta = it.hasNext() ? it.next() : pasta.createFolder(subpasta);
  }
  return pasta.createFile(blob).getId();
}

/**
 * Sobe uma foto. O navegador já reduz e comprime a imagem antes de mandar —
 * é o que mantém o upload rápido no 4G e a conta do Drive longe do limite.
 */
function addFoto(f) {
  const ss = getSpreadsheet_();
  const pacienteId = String(f.pacienteId || '').trim();
  const paciente = getPacienteRow_(ss, pacienteId);
  if (!paciente) throw new Error('Paciente não encontrado.');

  const data = f.data || Utilities.formatDate(
    new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
  const momento = String(f.momento || '').trim() || 'Registro';
  const id = newId_('F');

  const nome = [data, momento, paciente.nome].join(' — ')
    .replace(/[\\/:*?"<>|]/g, '-') + '.jpg';
  const fileId = salvarImagem_(paciente, f.dataUrl, nome);

  // Miniatura (uns 15 KB), numa subpasta para não poluir a pasta do paciente.
  // Falhar aqui não pode perder a foto: sem ela, a grade usa a do Drive.
  let thumbId = '';
  if (f.thumbDataUrl) {
    try {
      thumbId = salvarImagem_(paciente, f.thumbDataUrl, 'mini — ' + nome, '_miniaturas');
    } catch (e) {
      thumbId = '';
    }
  }

  const sheet = ss.getSheetByName(SHEET_FOTOS);
  const row = new Array(H_FOTOS.length).fill('');
  row[C_FOTOS.ID]      = id;
  row[C_FOTOS.PAC_ID]  = pacienteId;
  row[C_FOTOS.PROC_ID] = String(f.procedimentoId || '').trim();
  row[C_FOTOS.DATA]    = isoToDate_(data);
  row[C_FOTOS.MOMENTO] = momento;
  row[C_FOTOS.LEGENDA] = String(f.legenda || '').trim();
  row[C_FOTOS.FILE_ID] = fileId;
  row[C_FOTOS.CRIADO]  = new Date();
  row[C_FOTOS.THUMB]   = thumbId;

  const target = nextRow_(sheet);
  sheet.getRange(target, 1, 1, H_FOTOS.length).setValues([row]);

  return {
    ok: true,
    id: id,
    fileId: fileId,
    thumbId: thumbId,
    url: 'https://drive.google.com/file/d/' + fileId + '/view'
  };
}

/**
 * Miniaturas da grade como data URL.
 *
 * Não dá para pôr <img src="drive.google.com/thumbnail?..."> direto: o app
 * roda num iframe em googleusercontent.com, e o Safari do iPad não manda o
 * cookie de login do Google para outro domínio — a foto privada volta como
 * imagem quebrada. Lida aqui, no servidor, ela chega pronta, sem cookie.
 *
 * Recebe [{id, thumbId, fileId}] e devolve {id: dataUrl ou ''}. Usa o cache
 * do script (6 h) para reabrir a ficha não ler o Drive de novo.
 */
const MINIATURAS_POR_CHAMADA = 40;

function getMiniaturas(itens) {
  const cache = CacheService.getScriptCache();
  // Teto por chamada: cada miniatura viaja como data URL de uns 20 KB em
  // base64, e a resposta inteira tem limite. Quem pede em lotes é o cliente
  // (buscarMiniaturas); este corte é só a rede de segurança. Antes, a ficha
  // com mais de 60 fotos simplesmente perdia as excedentes.
  const lista = (itens || []).slice(0, MINIATURAS_POR_CHAMADA);
  const chaves = lista.map(function (it) { return 'th_' + (it.thumbId || it.fileId); });
  const emCache = chaves.length ? cache.getAll(chaves) : {};
  const out = {};

  lista.forEach(function (it, i) {
    const chave = chaves[i];
    if (emCache[chave]) { out[it.id] = emCache[chave]; return; }

    let url = '';
    try {
      let blob = null;
      if (it.thumbId) {
        blob = DriveApp.getFileById(it.thumbId).getBlob();
      } else if (it.fileId) {
        // Foto sem miniatura própria: usa a que o Drive gera (pode não
        // existir ainda logo depois do upload).
        blob = DriveApp.getFileById(it.fileId).getThumbnail();
      }
      if (blob) {
        url = 'data:' + (blob.getContentType() || 'image/jpeg') + ';base64,' +
              Utilities.base64Encode(blob.getBytes());
      }
    } catch (e) {
      url = '';
    }

    out[it.id] = url;
    // O cache aceita até 100 KB por chave; a miniatura tem uns 15 KB.
    if (url && url.length < 95000) {
      try { cache.put(chave, url, 21600); } catch (e) { /* sem cache, segue */ }
    }
  });

  return out;
}

function deleteFoto(id) {
  if (!id) return { ok: false, error: 'Foto sem ID.' };
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_FOTOS);
  const row = findRowById_(sheet, id, C_FOTOS.ID);
  if (row < 0) return { ok: false, error: 'Não encontrada.' };

  const valores = sheet.getRange(row, 1, 1, H_FOTOS.length).getValues()[0];
  const fileId = String(valores[C_FOTOS.FILE_ID] || '').trim();
  const thumbId = String(valores[C_FOTOS.THUMB] || '').trim();
  sheet.deleteRow(row);
  // Vai para a lixeira do Drive, não é apagada de vez: dá 30 dias de arrependimento.
  [fileId, thumbId].forEach(function (fid) {
    if (!fid) return;
    try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) { /* já sumiu */ }
  });
  return { ok: true };
}

/* ============================================================
   Agenda
   ============================================================ */

function listAgenda_(ss, tz) {
  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const out = [];
  sheet.getRange(2, 1, lastRow - 1, H_AGENDA.length).getValues().forEach(function (row) {
    const data = cellIso_(row[C_AGENDA.DATA], tz);
    if (!data) return;
    out.push({
      id: String(row[C_AGENDA.ID] || ''),
      pacienteId: String(row[C_AGENDA.PAC_ID] || '').trim(),
      paciente: String(row[C_AGENDA.PAC_NOME] || '').trim(),
      telefone: String(row[C_AGENDA.TEL] || '').trim(),
      data: data,
      hora: cellHora_(row[C_AGENDA.HORA], tz),
      procedimento: String(row[C_AGENDA.PROC] || '').trim(),
      status: String(row[C_AGENDA.STATUS] || '').trim() || 'Marcado',
      confirmacao: String(row[C_AGENDA.CONFIRM] || '').trim()
    });
  });

  out.sort(function (a, b) {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return a.hora < b.hora ? -1 : (a.hora > b.hora ? 1 : 0);
  });
  return out;
}

function getAgenda() {
  const ss = getSpreadsheet_();
  return listAgenda_(ss, ss.getSpreadsheetTimeZone());
}

function saveAgendamento(h) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_AGENDA);

  const pacienteId = String(h.pacienteId || '').trim();
  if (!pacienteId) throw new Error('Escolha o paciente.');
  const paciente = getPacienteRow_(ss, pacienteId);
  if (!paciente) throw new Error('Paciente não encontrado.');

  const dataDate = isoToDate_(h.data);
  const hora = String(h.hora || '').trim();
  if (!/^\d{2}:\d{2}$/.test(hora)) throw new Error('Informe o horário.');

  const cfg = getConfig_(ss);
  const proc = String(h.procedimento || '').trim();

  if (h.id) {
    const row = findRowById_(sheet, h.id, C_AGENDA.ID);
    if (row < 0) throw new Error('Horário não encontrado.');
    sheet.getRange(row, C_AGENDA.DATA + 1).setValue(dataDate);
    sheet.getRange(row, C_AGENDA.HORA + 1).setValue(hora);
    sheet.getRange(row, C_AGENDA.PROC + 1).setValue(proc);
    // Mudou data ou hora: a confirmação antiga não vale mais.
    sheet.getRange(row, C_AGENDA.CONFIRM + 1).setValue('');

    var existingCalId = String(sheet.getRange(row, C_AGENDA.CAL_ID + 1).getValue() || '').trim();
    atualizarEventoCalendar_(existingCalId, paciente.nome, proc, dataDate, hora, cfg);

    return { ok: true, id: h.id };
  }

  const id = newId_('H');
  const calEventId = criarEventoCalendar_(paciente.nome, proc, dataDate, hora, cfg);

  const row = new Array(H_AGENDA.length).fill('');
  row[C_AGENDA.ID]       = id;
  row[C_AGENDA.PAC_ID]   = pacienteId;
  row[C_AGENDA.PAC_NOME] = paciente.nome;
  row[C_AGENDA.TEL]      = paciente.telefone;
  row[C_AGENDA.DATA]     = dataDate;
  row[C_AGENDA.HORA]     = hora;
  row[C_AGENDA.PROC]     = proc;
  row[C_AGENDA.STATUS]   = 'Marcado';
  row[C_AGENDA.CRIADO]   = new Date();
  row[C_AGENDA.CAL_ID]   = calEventId;

  const target = nextRow_(sheet);
  sheet.getRange(target, 1, 1, H_AGENDA.length).setValues([row]);
  return { ok: true, id: id };
}

function setStatusAgenda(id, status) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const row = findRowById_(sheet, id, C_AGENDA.ID);
  if (row < 0) return { ok: false, error: 'Não encontrado.' };
  sheet.getRange(row, C_AGENDA.STATUS + 1).setValue(status);

  if (status === 'Cancelado') {
    var calId = String(sheet.getRange(row, C_AGENDA.CAL_ID + 1).getValue() || '').trim();
    removerEventoCalendar_(calId);
    sheet.getRange(row, C_AGENDA.CAL_ID + 1).setValue('');
  }

  return { ok: true };
}

function deleteAgendamento(id) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const row = findRowById_(sheet, id, C_AGENDA.ID);
  if (row < 0) return { ok: false, error: 'Não encontrado.' };

  var calId = String(sheet.getRange(row, C_AGENDA.CAL_ID + 1).getValue() || '').trim();
  removerEventoCalendar_(calId);

  sheet.deleteRow(row);
  return { ok: true };
}

/* ============================================================
   Google Calendar — cria, atualiza e remove eventos
   ============================================================ */

function calendarAtivo_(cfg) {
  return String(cfg.calendar_ativo || 'sim').trim().toLowerCase() === 'sim';
}

function calendarDuracao_(cfg) {
  var min = parseInt(cfg.calendar_duracao, 10);
  return (min > 0) ? min : 60;
}

function criarEventoCalendar_(nome, procedimento, dataDate, hora, cfg) {
  if (!calendarAtivo_(cfg)) return '';
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var partes = String(hora).split(':');
    var inicio = new Date(dataDate);
    inicio.setHours(parseInt(partes[0], 10), parseInt(partes[1], 10), 0, 0);
    var fim = new Date(inicio.getTime() + calendarDuracao_(cfg) * 60000);
    var titulo = nome + (procedimento ? ' — ' + procedimento : '');
    var evento = cal.createEvent(titulo, inicio, fim);
    return evento.getId();
  } catch (e) {
    Logger.log('Calendar: erro ao criar evento — ' + e.message);
    return '';
  }
}

function atualizarEventoCalendar_(eventId, nome, procedimento, dataDate, hora, cfg) {
  if (!eventId || !calendarAtivo_(cfg)) return;
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var evento = cal.getEventById(eventId);
    if (!evento) return;
    var partes = String(hora).split(':');
    var inicio = new Date(dataDate);
    inicio.setHours(parseInt(partes[0], 10), parseInt(partes[1], 10), 0, 0);
    var fim = new Date(inicio.getTime() + calendarDuracao_(cfg) * 60000);
    evento.setTitle(nome + (procedimento ? ' — ' + procedimento : ''));
    evento.setTime(inicio, fim);
  } catch (e) {
    Logger.log('Calendar: erro ao atualizar evento — ' + e.message);
  }
}

function removerEventoCalendar_(eventId) {
  if (!eventId) return;
  try {
    var cal = CalendarApp.getDefaultCalendar();
    var evento = cal.getEventById(eventId);
    if (evento) evento.deleteEvent();
  } catch (e) {
    Logger.log('Calendar: erro ao remover evento — ' + e.message);
  }
}

/**
 * Telefone e nome de cada paciente, do cadastro atual.
 *
 * Os dois caminhos de lembrete leem daqui, e não da cópia gravada na aba
 * Agenda quando o horário foi marcado: o caso comum é ela marcar, notar que
 * falta o telefone e completar o cadastro depois.
 */
function cadastroAtual_(ss) {
  const out = {};
  const sheet = ss.getSheetByName(SHEET_PAC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return out;
  sheet.getRange(2, 1, lastRow - 1, H_PAC.length).getValues().forEach(function (r) {
    const pid = String(r[C_PAC.ID] || '').trim();
    if (!pid) return;
    out[pid] = {
      tel: String(r[C_PAC.TEL] || '').trim(),
      nome: String(r[C_PAC.NOME] || '').trim()
    };
  });
  return out;
}

/* ============================================================
   Lembrete preparado

   O caminho recomendado, e o único que está ligado. O app não manda nada:
   monta a lista de quem precisa de lembrete e o texto pronto num link wa.me.
   Ela toca, o WhatsApp dela abre com a mensagem escrita e ela aperta enviar.
   Sai do número dela, o paciente responde para ela, custo zero, nada passa
   pela Meta e não há template para aprovar.

   Não confunda com enviarConfirmacoes(), logo abaixo: aquele é o caminho
   automático pela Cloud API, pronto e desligado.
   ============================================================ */

function lembretePreparado_(cfg) {
  const v = cfg && cfg.lembrete_preparado;
  // Chave ausente vale ligado: este caminho não envia nada sozinho nem gasta,
  // então vir ligado por padrão não surpreende ninguém.
  const t = String(v == null ? '' : v).trim().toLowerCase();
  if (t === '') return true;
  // trim antes de comparar: ' Sim ' digitado com um espaço sobrando na aba
  // desligaria o cartão sem ela entender por quê.
  return t.indexOf('s') === 0;
}

/**
 * Troca {nome}, {data}, {hora} e {procedimento} no texto da aba Config.
 *
 * Chave que não existe fica escrita como está, de propósito: se ela errar o
 * nome da variável, ela vê "{nomee}" na prévia e corrige, em vez de o
 * paciente receber "undefined".
 */
function montarTextoLembrete_(texto, vars) {
  return String(texto).replace(/\{(\w+)\}/g, function (todo, chave) {
    return vars[chave] != null ? String(vars[chave]) : todo;
  });
}

/**
 * Quem ainda precisa de lembrete, com a mensagem pronta e o link do WhatsApp.
 *
 * A janela de tempo aqui NÃO é a do robô, de propósito. O robô roda de hora
 * em hora, então uma janela justa de 24h pega cada consulta entre 23 e 24
 * horas antes. Ela abre o app uma vez por dia: com a janela justa, às 8h da
 * manhã a consulta das 10h de amanhã ainda não teria entrado e ela não ia
 * ver. Aqui a janela vai de agora até o fim do dia de amanhã, que é o que
 * cabe em "um toque por paciente, uma vez ao dia".
 *
 * Quem está sem telefone entra na lista mesmo assim, sem link: esconder em
 * silêncio é como o paciente fica sem lembrete e ninguém descobre.
 */
function listLembretes_(ss, cfg, tz) {
  if (!lembretePreparado_(cfg)) return [];

  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const texto = (cfg.lembrete_texto != null &&
                 String(cfg.lembrete_texto).trim() !== '')
    ? String(cfg.lembrete_texto) : LEMBRETE_TEXTO_PADRAO;

  const cadastro = cadastroAtual_(ss);
  const agora = new Date();
  // Meia-noite de depois de amanhã, ou seja: o fim do dia de amanhã.
  const limite = new Date(agora.getFullYear(), agora.getMonth(),
                          agora.getDate() + 2);

  const itens = [];
  sheet.getRange(2, 1, lastRow - 1, H_AGENDA.length).getValues().forEach(function (row) {
    const status = String(row[C_AGENDA.STATUS] || '').trim();
    const marca = String(row[C_AGENDA.CONFIRM] || '').trim();
    // Mesma regra do robô: cancelado e atendido saem, "sem telefone" e erro
    // voltam para a fila.
    if (!precisaLembrete_(status, marca)) return;

    const dataIso = cellIso_(row[C_AGENDA.DATA], tz);
    const hora = cellHora_(row[C_AGENDA.HORA], tz);
    if (!dataIso || !/^\d{2}:\d{2}$/.test(hora)) return;

    const p = dataIso.split('-');
    const hm = hora.split(':');
    const quando = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]),
                            Number(hm[0]), Number(hm[1]));
    if (quando.getTime() <= agora.getTime()) return;
    if (quando.getTime() > limite.getTime()) return;

    const pid = String(row[C_AGENDA.PAC_ID] || '').trim();
    const atual = cadastro[pid];
    const nome = (atual && atual.nome) ? atual.nome
                                       : String(row[C_AGENDA.PAC_NOME] || '').trim();
    const fone = normalizePhone_(atual ? atual.tel : row[C_AGENDA.TEL]);
    const proc = String(row[C_AGENDA.PROC] || '').trim();

    const msg = montarTextoLembrete_(texto, {
      nome: nome.split(' ')[0],
      data: p[2] + '/' + p[1],
      hora: hora,
      procedimento: proc
    });

    itens.push({
      id: String(row[C_AGENDA.ID] || ''),
      pacienteId: pid,
      paciente: nome,
      data: dataIso,
      hora: hora,
      procedimento: proc,
      telefone: fone,
      mensagem: msg,
      // wa.me, e não api.whatsapp.com: é o link curto oficial e é o que abre
      // o aplicativo no iPad em vez da versão web.
      link: fone ? 'https://wa.me/' + fone + '?text=' + encodeURIComponent(msg) : ''
    });
  });

  itens.sort(function (a, b) {
    if (a.data !== b.data) return a.data < b.data ? -1 : 1;
    return a.hora < b.hora ? -1 : (a.hora > b.hora ? 1 : 0);
  });
  return itens;
}

function getLembretes() {
  const ss = getSpreadsheet_();
  const cfg = getConfig_(ss);
  return {
    ativo: lembretePreparado_(cfg),
    itens: listLembretes_(ss, cfg, ss.getSpreadsheetTimeZone())
  };
}

/**
 * Marca, ou desmarca, o lembrete como enviado.
 *
 * Grava no mesmo formato do robô por dois motivos: a agenda mostra os dois
 * caminhos do mesmo jeito, e se o envio automático for ligado algum dia, o
 * robô não reenvia o que ela já mandou na mão.
 *
 * Desmarcar grava vazio, que é exatamente o que precisaLembrete_() entende
 * como "ainda falta": o horário volta para a lista.
 */
function marcarLembrete(id, enviado) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const row = findRowById_(sheet, String(id || ''), C_AGENDA.ID);
  if (row < 0) return { ok: false, error: 'Horário não encontrado.' };

  const marca = enviado
    ? Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd/MM HH:mm')
    : '';
  sheet.getRange(row, C_AGENDA.CONFIRM + 1).setValue(marca);
  return { ok: true, confirmacao: marca };
}

/* ============================================================
   Confirmação por WhatsApp (Fase 2)

   Fica pronta mas desligada até ela decidir o número. Para ligar:
     1. configurarWhatsApp('TOKEN', 'PHONE_NUMBER_ID', 'nome_do_template')
     2. instalarRobo()
     3. aba Config → whatsapp_ativo = sim

   Sem isso, enviarConfirmacoes() não faz nada e nada quebra.
   ============================================================ */

function configurarWhatsApp(token, phoneNumberId, template) {
  const props = PropertiesService.getScriptProperties();
  props.setProperty(PROP_WA_TOKEN, String(token || '').trim());
  props.setProperty(PROP_WA_PHONE_ID, String(phoneNumberId || '').trim());
  props.setProperty(PROP_WA_TEMPLATE, String(template || 'confirmacao_consulta').trim());
  Logger.log('WhatsApp configurado. Agora rode instalarRobo() e ponha ' +
             'whatsapp_ativo = sim na aba Config.');
}

function waConfigured_() {
  const props = PropertiesService.getScriptProperties();
  return !!(props.getProperty(PROP_WA_TOKEN) && props.getProperty(PROP_WA_PHONE_ID));
}

/**
 * Cria o gatilho que manda os lembretes. Roda uma vez, no editor.
 * Chamar de novo não duplica: apaga o gatilho antigo antes.
 *
 * De hora em hora, e não uma vez por dia: rodando só às 10h com janela de
 * 24h, a consulta das 11h de amanhã ficaria fora da janela de hoje e só
 * entraria na rodada de amanhã às 10h — lembrete uma hora antes. De hora em
 * hora, cada consulta recebe o lembrete entre 23 e 24 horas antes, que é o
 * que ela pediu ("amanhã 10h, hoje 10h enviou").
 */
function instalarRobo() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarConfirmacoes') ScriptApp.deleteTrigger(t);
  });

  ScriptApp.newTrigger('enviarConfirmacoes')
    .timeBased()
    .everyHours(1)
    .create();

  Logger.log('Robô instalado: roda de hora em hora e manda cada lembrete ' +
             'perto de ' + (Number(getConfig_().antecedencia_horas) || 24) +
             'h antes da consulta.');
}

/** O horário entra nesta rodada? Precisa estar à frente e dentro da janela. */
function dentroDaJanela_(quando, agora, horas) {
  return quando.getTime() > agora.getTime() &&
         quando.getTime() <= agora.getTime() + horas * 3600 * 1000;
}

/**
 * O horário ainda precisa de lembrete? "sem telefone" e erro voltam para a
 * fila: ela pode cadastrar o telefone depois, e uma falha de rede não pode
 * custar o lembrete. Erro de envio não chega ao paciente, então tentar de
 * novo na hora seguinte não gera mensagem repetida.
 */
function precisaLembrete_(status, marca) {
  if (status === 'Cancelado' || status === 'Atendido') return false;
  const m = String(marca || '').trim();
  return m === '' || m === 'sem telefone' || m.indexOf('erro') === 0;
}

function desinstalarRobo() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'enviarConfirmacoes') ScriptApp.deleteTrigger(t);
  });
  Logger.log('Robô desinstalado.');
}

/**
 * A linha da agenda com esse ID, agora — número e conteúdo.
 *
 * O robô não pode confiar no número de linha da leitura que fez no começo da
 * rodada: entre uma coisa e outra ela pode apagar um horário, e as linhas de
 * baixo sobem. Devolve null se o horário não existe mais.
 */
function linhaAgendaPorId_(sheet, id) {
  const row = findRowById_(sheet, id, C_AGENDA.ID);
  if (row < 0) return null;
  return { row: row, valores: sheet.getRange(row, 1, 1, H_AGENDA.length).getValues()[0] };
}

/**
 * Roda de hora em hora: acha as consultas que entraram na janela de
 * antecedência e manda o lembrete para cada uma, uma só vez.
 *
 * Toda gravação acha a linha pelo ID, nunca pela posição. Antes era pela
 * posição (`i + 2`) da leitura feita no começo, e cada envio é uma chamada
 * HTTP de 1 ou 2 segundos: um horário apagado nesse meio-tempo deslocava as
 * linhas e a marca de "enviado" caía em outro paciente — que ficava sem
 * lembrete, enquanto o verdadeiro recebia de novo na hora seguinte.
 *
 * Sem LockService de propósito: a rodada inteira leva segundos, e segurar a
 * planilha todo esse tempo travaria o app na mão dela. O ID na gravação e a
 * reconferência antes de cada envio resolvem sem travar nada.
 */
function enviarConfirmacoes() {
  const ss = getSpreadsheet_();
  const cfg = getConfig_(ss);
  if (String(cfg.whatsapp_ativo || '').toLowerCase().indexOf('s') !== 0) return;
  if (!waConfigured_()) {
    Logger.log('WhatsApp não configurado: nada enviado.');
    return;
  }

  const tz = ss.getSpreadsheetTimeZone();
  const sheet = ss.getSheetByName(SHEET_AGENDA);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return;

  const horas = Number(cfg.antecedencia_horas) || 24;
  const agora = new Date();

  const cadastro = cadastroAtual_(ss);

  if (lembretePreparado_(cfg)) {
    Logger.log('Atenção: whatsapp_ativo e lembrete_preparado estão os dois ' +
               'ligados. Não sai mensagem repetida (os dois respeitam a coluna ' +
               '"Confirmação enviada"), mas o cartão da tela Hoje vai pedir um ' +
               'toque que este robô dá sozinho. Ponha lembrete_preparado = não.');
  }

  // Esta leitura serve só para decidir QUEM recebe. Nenhuma gravação usa a
  // posição que ela traz — ver o comentário da função.
  const values = sheet.getRange(2, 1, lastRow - 1, H_AGENDA.length).getValues();
  let enviados = 0;
  let ignorados = 0;

  for (let i = 0; i < values.length; i++) {
    const row = values[i];
    const id = String(row[C_AGENDA.ID] || '').trim();
    // Sem ID não há como gravar com segurança: a linha ficaria identificada
    // só pela posição, que é justamente o que não se pode usar.
    if (!id) continue;
    const status = String(row[C_AGENDA.STATUS] || '').trim();
    const marca = String(row[C_AGENDA.CONFIRM] || '').trim();
    if (!precisaLembrete_(status, marca)) continue;

    const dataIso = cellIso_(row[C_AGENDA.DATA], tz);
    const hora = cellHora_(row[C_AGENDA.HORA], tz);
    if (!dataIso || !/^\d{2}:\d{2}$/.test(hora)) continue;

    const p = dataIso.split('-');
    const hm = hora.split(':');
    const quando = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]),
                            Number(hm[0]), Number(hm[1]));

    if (!dentroDaJanela_(quando, agora, horas)) continue;

    const pid = String(row[C_AGENDA.PAC_ID] || '').trim();
    const atual = cadastro[pid];
    const fone = normalizePhone_(atual ? atual.tel : row[C_AGENDA.TEL]);
    if (!fone) {
      if (marca !== 'sem telefone') {
        const semTel = findRowById_(sheet, id, C_AGENDA.ID);
        if (semTel > 0) {
          sheet.getRange(semTel, C_AGENDA.CONFIRM + 1).setValue('sem telefone');
        }
      }
      continue;
    }

    // O estado é reconferido na linha de agora, e não na foto: nos segundos
    // desde a leitura, a consulta pode ter sido cancelada, atendida, apagada,
    // ou o lembrete pode ter saído pela mão dela, no cartão da tela Hoje.
    const antes = linhaAgendaPorId_(sheet, id);
    if (!antes) { ignorados++; continue; }
    if (!precisaLembrete_(String(antes.valores[C_AGENDA.STATUS] || '').trim(),
                          String(antes.valores[C_AGENDA.CONFIRM] || '').trim())) {
      ignorados++;
      continue;
    }

    const nome = atual && atual.nome ? atual.nome : String(row[C_AGENDA.PAC_NOME] || '');
    const res = enviarWhatsApp_(fone, {
      nome: nome.trim().split(' ')[0],
      data: p[2] + '/' + p[1],
      hora: hora
    });

    // De novo pelo ID: a linha pode ter andado durante o envio.
    const depois = findRowById_(sheet, id, C_AGENDA.ID);
    if (depois < 0) {
      // Apagado entre o envio e a marca. A mensagem já saiu e não há linha
      // para marcar; fica no log para a conta do dia fechar.
      Logger.log('Horário ' + id + ' recebeu o lembrete e foi apagado em seguida.');
      if (res.ok) enviados++;
      continue;
    }

    sheet.getRange(depois, C_AGENDA.CONFIRM + 1).setValue(
      res.ok ? Utilities.formatDate(agora, tz, 'dd/MM HH:mm')
             : 'erro: ' + res.error);
    if (res.ok) enviados++;
  }

  Logger.log('Confirmações enviadas: ' + enviados +
             (ignorados ? ' · ' + ignorados + ' já não precisavam' : ''));
}

/**
 * Envia um template aprovado pela API oficial do WhatsApp (Meta Cloud API).
 * O template tem três variáveis, nesta ordem: nome, data, hora.
 */
function enviarWhatsApp_(fone, vars) {
  const props = PropertiesService.getScriptProperties();
  const token = props.getProperty(PROP_WA_TOKEN);
  const phoneId = props.getProperty(PROP_WA_PHONE_ID);
  const template = props.getProperty(PROP_WA_TEMPLATE) || 'confirmacao_consulta';

  const payload = {
    messaging_product: 'whatsapp',
    to: fone,
    type: 'template',
    template: {
      name: template,
      language: { code: 'pt_BR' },
      components: [{
        type: 'body',
        parameters: [
          { type: 'text', text: vars.nome || 'paciente' },
          { type: 'text', text: vars.data },
          { type: 'text', text: vars.hora }
        ]
      }]
    }
  };

  try {
    const resp = UrlFetchApp.fetch(
      'https://graph.facebook.com/v21.0/' + phoneId + '/messages', {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: 'Bearer ' + token },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

    const code = resp.getResponseCode();
    if (code >= 200 && code < 300) return { ok: true };

    let msg = 'HTTP ' + code;
    try {
      const body = JSON.parse(resp.getContentText());
      if (body && body.error && body.error.message) msg = body.error.message;
    } catch (e) { /* fica o HTTP */ }
    return { ok: false, error: msg };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** Teste manual: manda uma confirmação para um número, agora. */
function testarWhatsApp(telefone) {
  const fone = normalizePhone_(telefone);
  if (!fone) {
    Logger.log('Telefone inválido. Use DDD + número, ex: 11999998888');
    return;
  }
  const res = enviarWhatsApp_(fone, { nome: 'Teste', data: '01/01', hora: '10:00' });
  Logger.log(res.ok ? 'Enviado para ' + fone : 'Falhou: ' + res.error);
}

/* ============================================================
   Exportar o prontuário de um paciente em PDF
   ============================================================ */

const EXPORT_FOLDER = 'Prontuários — PDF';

const MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function brDate_(iso) {
  if (!iso) return '';
  const p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function brMoney_(v) {
  const neg = v < 0;
  const s = Math.abs(v).toFixed(2).split('.');
  const int = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'R$ ' + int + ',' + s[1];
}

function esc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function exportProntuario(pacienteId) {
  const ss = getSpreadsheet_();
  const paciente = getPacienteRow_(ss, pacienteId);
  if (!paciente) return { ok: false, error: 'Paciente não encontrado.' };

  const full = listPacientes_(ss, ss.getSpreadsheetTimeZone())
    .filter(function (p) { return p.id === pacienteId; })[0] || {};
  const ficha = getFicha(pacienteId);

  const GOLD = '#AC7730', INK = '#303030', MUTED = '#8A8378';
  const LINE = '#E1DDD5', CREAM = '#FBF8F1';
  const tz = Session.getScriptTimeZone();
  const hoje = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');

  let html = '<html><head><meta charset="utf-8"></head>' +
    '<body style="font-family:Helvetica,Arial,sans-serif;color:' + INK + ';margin:28px 30px;">';

  html += '<div style="border-bottom:2px solid ' + GOLD + ';padding-bottom:10px;">' +
          '<div style="font-size:19px;letter-spacing:0.04em;color:' + GOLD +
            ';font-weight:bold;">DUO VITTA</div>' +
          '<div style="font-size:12px;color:' + MUTED + ';margin-top:2px;">' +
            'Prontuário odontológico</div></div>';

  html += '<h1 style="font-size:20px;margin:18px 0 4px;">' + esc_(paciente.nome) + '</h1>';

  const meta = [];
  if (full.nascimento) meta.push('Nascimento: ' + brDate_(full.nascimento));
  if (full.telefone) meta.push('Telefone: ' + esc_(full.telefone));
  if (full.origem) meta.push('Origem: ' + esc_(full.origem));
  html += '<div style="font-size:11px;color:' + MUTED + ';">' + meta.join(' · ') + '</div>';

  if (full.alergias) {
    html += '<div style="margin-top:12px;padding:10px 12px;background:#FBEAE7;' +
            'border-left:3px solid #C0392B;font-size:11px;">' +
            '<b>Alergias / atenção:</b> ' + esc_(full.alergias) + '</div>';
  }
  if (full.obs) {
    html += '<div style="margin-top:10px;padding:10px 12px;background:' + CREAM +
            ';font-size:11px;"><b>Observações:</b> ' + esc_(full.obs) + '</div>';
  }

  html += '<h2 style="font-size:13px;margin:22px 0 8px;border-bottom:1px solid ' + LINE +
          ';padding-bottom:4px;">Histórico (' + ficha.procedimentos.length +
          ' atendimentos · ' + brMoney_(ficha.total) + ')</h2>';

  if (!ficha.procedimentos.length) {
    html += '<div style="font-size:11px;color:' + MUTED + ';">Nenhum atendimento registrado.</div>';
  } else {
    html += '<table style="width:100%;border-collapse:collapse;font-size:11px;">' +
            '<tr style="color:' + MUTED + ';">' +
            '<th style="text-align:left;padding:3px 0;">Data</th>' +
            '<th style="text-align:left;">Procedimento</th>' +
            '<th style="text-align:left;">Dentes</th>' +
            '<th style="text-align:left;">Observações</th>' +
            '<th style="text-align:right;">Valor</th></tr>';

    ficha.procedimentos.slice().reverse().forEach(function (p) {
      html += '<tr>' +
        '<td style="padding:4px 0;border-top:1px solid ' + LINE + ';white-space:nowrap;">' +
          brDate_(p.data) + '</td>' +
        '<td style="padding:4px 6px;border-top:1px solid ' + LINE + ';">' +
          esc_(p.procedimento) + '</td>' +
        '<td style="padding:4px 6px;border-top:1px solid ' + LINE + ';">' +
          esc_(p.dentes) + '</td>' +
        '<td style="padding:4px 6px;border-top:1px solid ' + LINE + ';color:' + MUTED + ';">' +
          esc_(p.obs) + '</td>' +
        '<td style="padding:4px 0;border-top:1px solid ' + LINE + ';text-align:right;' +
          'white-space:nowrap;color:' + GOLD + ';font-weight:bold;">' +
          brMoney_(p.valor) + '</td></tr>';
    });
    html += '</table>';
  }

  if (ficha.fotos.length) {
    html += '<h2 style="font-size:13px;margin:22px 0 8px;border-bottom:1px solid ' + LINE +
            ';padding-bottom:4px;">Fotos (' + ficha.fotos.length + ')</h2>' +
            '<div style="font-size:10px;color:' + MUTED + ';">' +
            'As imagens ficam no Drive, na pasta do paciente. Lista:</div>' +
            '<table style="width:100%;border-collapse:collapse;font-size:10px;margin-top:6px;">';
    ficha.fotos.forEach(function (f) {
      html += '<tr>' +
        '<td style="padding:3px 0;border-top:1px solid ' + LINE + ';white-space:nowrap;">' +
          brDate_(f.data) + '</td>' +
        '<td style="padding:3px 6px;border-top:1px solid ' + LINE + ';">' +
          esc_(f.momento) + '</td>' +
        '<td style="padding:3px 6px;border-top:1px solid ' + LINE + ';color:' + MUTED + ';">' +
          esc_(f.legenda) + '</td></tr>';
    });
    html += '</table>';
  }

  html += '<div style="margin-top:22px;font-size:9px;color:' + MUTED + ';">' +
          'Gerado em ' + hoje + ' · Duo Vitta Odontologia</div></body></html>';

  const slug = String(paciente.nome).replace(/[\\/:*?"<>|]/g, '-').trim();
  // O ID vai no nome do arquivo. Sem ele, dois pacientes de mesmo nome davam o
  // mesmo "prontuario-Maria Silva.pdf", e exportar um mandava o PDF do outro
  // para a lixeira (logo abaixo). Mesmo padrão da pasta de fotos, "nome (ID)".
  const nome = 'prontuario-' + slug + ' (' + paciente.id + ').pdf';

  const found = DriveApp.getFoldersByName(EXPORT_FOLDER);
  const folder = found.hasNext() ? found.next() : DriveApp.createFolder(EXPORT_FOLDER);

  // Exportar de novo substitui o anterior DESTE paciente, para a pasta não
  // encher de cópias. Com o ID no nome, o PDF de um homônimo nunca bate aqui.
  const antigos = folder.getFilesByName(nome);
  while (antigos.hasNext()) antigos.next().setTrashed(true);

  const blob = Utilities.newBlob(html, MimeType.HTML, nome)
    .getAs(MimeType.PDF).setName(nome);
  const file = folder.createFile(blob);

  return { ok: true, name: nome, url: file.getUrl(), folder: EXPORT_FOLDER };
}
