/**
 * Consultório — Receitas e Despesas
 * App web (Google Apps Script) que lê e escreve numa planilha do Google.
 *
 * Não precisa criar a planilha na mão: na primeira execução o script cria
 * a planilha "Consultório — Receitas e Despesas", com as abas Lançamentos,
 * Categorias e Resumo já formatadas, e guarda o ID dela nas propriedades do
 * script. Se o script estiver vinculado a uma planilha existente
 * (Extensões → Apps Script), ele usa essa planilha.
 */

const APP_TITLE        = 'Consultório — Receitas e Despesas';
const SPREADSHEET_NAME = 'Consultório — Receitas e Despesas';

const SHEET_LANC = 'Lançamentos';
const SHEET_CAT  = 'Categorias';
const SHEET_RES  = 'Resumo';

const PROP_SPREADSHEET_ID = 'SPREADSHEET_ID';

// Ordem das colunas da aba Lançamentos. Não reordene sem ajustar COL abaixo.
const HEADERS = ['ID', 'Data', 'Mês', 'Tipo', 'Categoria', 'Subcategoria', 'Descrição', 'Valor (R$)', 'Forma'];
const COL = { ID: 0, DATA: 1, MES: 2, TIPO: 3, CATEGORIA: 4, SUBCATEGORIA: 5, DESCRICAO: 6, VALOR: 7, FORMA: 8 };

/**
 * Categorias que a planilha recebe na criação. Depois disso, quem manda é a
 * aba "Categorias": ela pode acrescentar, renomear ou apagar linhas lá e o app
 * passa a mostrar a nova lista, sem precisar mexer no código.
 * Formato de cada linha: [Tipo, Categoria, Subcategorias separadas por |]
 */
const SEED_CATEGORIES = [
  // ---------- RECEITAS ----------
  ['Receita', 'Parceria Smile',      'Instalação de aparelho|Manutenção mensal|Documentação|Reposição / colagem|Outros'],
  ['Receita', 'Consultório próprio', 'Avaliação|Instalação de aparelho|Manutenção de aparelho|Limpeza / profilaxia|Restauração|Clareamento|Extração|Documentação ortodôntica|Outro procedimento'],
  ['Receita', 'Consultório da tia',  'Avaliação|Instalação de aparelho|Manutenção de aparelho|Limpeza / profilaxia|Restauração|Clareamento|Extração|Documentação ortodôntica|Outro procedimento'],
  ['Receita', 'Outras receitas',     ''],

  // ---------- DESPESAS ----------
  ['Despesa', 'Material de atendimento',    'Luvas|Máscaras e EPI|Gaze e algodão|Anestésico|Agulhas|Sugadores e descartáveis|Resina e restauradores|Brackets e aparelhos|Fios e elásticos|Moldeira e alginato|Esterilização|Medicamentos|Limpeza e desinfecção|Outros materiais'],
  ['Despesa', 'Manutenção de equipamentos', 'Autoclave|Cadeira odontológica|Compressor|Raio-X|Fotopolimerizador|Ultrassom / jato|Instrumentais|Informática|Outros equipamentos'],
  ['Despesa', 'Luz',                        ''],
  ['Despesa', 'Água',                       ''],
  ['Despesa', 'Gás',                        ''],
  ['Despesa', 'Condomínio',                 ''],
  ['Despesa', 'IPTU',                       ''],
  ['Despesa', 'Aluguel',                    ''],
  ['Despesa', 'Internet e telefone',        ''],
  ['Despesa', 'Equipe',                     'Auxiliar / ASB|Recepção|Faxina|Pró-labore|Encargos'],
  ['Despesa', 'Laboratório / protético',    ''],
  ['Despesa', 'Serviços e taxas',           'Contador|Software / prontuário|Taxa de cartão|Anuidade CRO|Tarifas bancárias|Marketing e redes'],
  ['Despesa', 'Impostos',                   'Simples / DAS|ISS|IRPF|Outros impostos'],
  ['Despesa', 'Cursos e congressos',        ''],
  ['Despesa', 'Imprevistos',                ''],

  // ---------- FORMAS DE PAGAMENTO / RECEBIMENTO ----------
  ['Forma', 'Pix',               ''],
  ['Forma', 'Dinheiro',          ''],
  ['Forma', 'Cartão de débito',  ''],
  ['Forma', 'Cartão de crédito', ''],
  ['Forma', 'Transferência',     ''],
  ['Forma', 'Boleto',            '']
];

/* ============================================================
   Web app
   ============================================================ */

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(APP_TITLE)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Rode esta função uma vez no editor do Apps Script (botão Executar) para
 * criar a planilha e autorizar as permissões. O link da planilha sai no log.
 */
function setup() {
  const ss = getSpreadsheet_();
  const url = ss.getUrl();
  Logger.log('Planilha pronta: ' + url);
  return url;
}

/* ============================================================
   Planilha: localizar / criar / formatar
   ============================================================ */

function getSpreadsheet_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty(PROP_SPREADSHEET_ID);

  if (savedId) {
    // Com ID salvo, a planilha existe. Falha ao abrir é passageira (o Google
    // devolve "serviço indisponível" de vez em quando) ou de permissão — e
    // nunca motivo para criar outra. Criar aqui, como era antes, trocava a
    // planilha com o histórico dela por uma vazia em silêncio: os lançamentos
    // sumiam do painel e tudo o que ela lançasse depois ia para a nova.
    //
    // Se a planilha foi mesmo apagada de vez, o caminho é apagar a
    // propriedade SPREADSHEET_ID nas configurações do projeto (ver
    // COMO_INSTALAR.md): aí a próxima chamada cria uma nova, de propósito.
    const ss = abrirPlanilhaSalva_(savedId);
    ensureStructure_(ss);
    return ss;
  }

  // Script vinculado a uma planilha (Extensões → Apps Script): usa aquela.
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) { ss = null; }

  if (!ss) ss = SpreadsheetApp.create(SPREADSHEET_NAME);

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

function ensureStructure_(ss) {
  ensureLancamentos_(ss);
  ensureCategorias_(ss);
  ensureResumo_(ss);

  // Remove a aba vazia que o Google cria junto. O nome muda com o idioma da
  // conta: Sheet1, Planilha1 ou Página1. Só sai vazia e se não for a única.
  ss.getSheets().forEach(function (sh) {
    const name = sh.getName();
    if ((name === 'Sheet1' || name === 'Planilha1' || name === 'Página1') &&
        sh.getLastRow() === 0 && ss.getSheets().length > 1) {
      ss.deleteSheet(sh);
    }
  });
}

function ensureLancamentos_(ss) {
  let sheet = ss.getSheetByName(SHEET_LANC);
  if (sheet) return sheet;

  sheet = ss.insertSheet(SHEET_LANC, 0);
  sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);

  const rows = sheet.getMaxRows() - 1;
  sheet.getRange(2, COL.ID + 1, rows, 1).setNumberFormat('@');
  sheet.getRange(2, COL.DATA + 1, rows, 1).setNumberFormat('dd/mm/yyyy');
  sheet.getRange(2, COL.MES + 1, rows, 1).setNumberFormat('@'); // texto, p/ "2026-11" não virar data
  sheet.getRange(2, COL.VALOR + 1, rows, 1).setNumberFormat('R$ #,##0.00');

  sheet.setColumnWidth(COL.ID + 1, 80);
  sheet.setColumnWidth(COL.DATA + 1, 90);
  sheet.setColumnWidth(COL.MES + 1, 70);
  sheet.setColumnWidth(COL.TIPO + 1, 80);
  sheet.setColumnWidth(COL.CATEGORIA + 1, 190);
  sheet.setColumnWidth(COL.SUBCATEGORIA + 1, 190);
  sheet.setColumnWidth(COL.DESCRICAO + 1, 220);
  sheet.setColumnWidth(COL.VALOR + 1, 110);
  sheet.setColumnWidth(COL.FORMA + 1, 130);
  return sheet;
}

function ensureCategorias_(ss) {
  let sheet = ss.getSheetByName(SHEET_CAT);
  if (sheet) return sheet;

  sheet = ss.insertSheet(SHEET_CAT);
  sheet.getRange(1, 1, 1, 3)
    .setValues([['Tipo', 'Categoria', 'Subcategorias (separadas por |)']])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);
  sheet.getRange(2, 1, SEED_CATEGORIES.length, 3).setValues(SEED_CATEGORIES);

  sheet.setColumnWidth(1, 80);
  sheet.setColumnWidth(2, 220);
  sheet.setColumnWidth(3, 620);
  return sheet;
}

function ensureResumo_(ss) {
  let sheet = ss.getSheetByName(SHEET_RES);
  if (sheet) return sheet;

  sheet = ss.insertSheet(SHEET_RES);
  sheet.getRange(1, 1, 1, 4)
    .setValues([['Mês', 'Receitas', 'Despesas', 'Resultado']])
    .setFontWeight('bold')
    .setBackground('#f0efec');
  sheet.setFrozenRows(1);

  // Uma linha por mês que tiver lançamento, calculada automaticamente.
  const L = "'" + SHEET_LANC + "'";
  sheet.getRange('A2').setFormula(
    '=IFERROR(SORT(UNIQUE(FILTER(' + L + '!C2:C,' + L + '!C2:C<>""))),"")');
  sheet.getRange('B2').setFormula(
    '=ARRAYFORMULA(IF($A$2:$A$500="","",SUMIFS(' + L + '!$H:$H,' + L + '!$C:$C,$A$2:$A$500,' + L + '!$D:$D,"Receita")))');
  sheet.getRange('C2').setFormula(
    '=ARRAYFORMULA(IF($A$2:$A$500="","",SUMIFS(' + L + '!$H:$H,' + L + '!$C:$C,$A$2:$A$500,' + L + '!$D:$D,"Despesa")))');
  sheet.getRange('D2').setFormula(
    '=ARRAYFORMULA(IF($A$2:$A$500="","",$B$2:$B$500-$C$2:$C$500))');

  sheet.getRange('B2:D500').setNumberFormat('R$ #,##0.00');
  sheet.setColumnWidth(1, 90);
  sheet.setColumnWidths(2, 3, 120);
  return sheet;
}

/* ============================================================
   Opções do formulário (lidas da aba Categorias)
   ============================================================ */

function getBootstrap() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_CAT);
  const lastRow = sheet.getLastRow();

  const receitas = [];
  const despesas = [];
  const formas = [];

  if (lastRow >= 2) {
    const rows = sheet.getRange(2, 1, lastRow - 1, 3).getValues();
    rows.forEach(function (r) {
      const tipo = String(r[0] || '').trim();
      const categoria = String(r[1] || '').trim();
      if (!tipo || !categoria) return;

      const subs = String(r[2] || '')
        .split('|')
        .map(function (s) { return s.trim(); })
        .filter(function (s) { return s !== ''; });

      if (tipo === 'Forma') formas.push(categoria);
      else if (tipo === 'Receita') receitas.push({ nome: categoria, subs: subs });
      else if (tipo === 'Despesa') despesas.push({ nome: categoria, subs: subs });
    });
  }

  return {
    Receita: receitas,
    Despesa: despesas,
    formas: formas,
    sheetUrl: ss.getUrl()
  };
}

/* ============================================================
   Lançamentos: criar / listar / excluir
   ============================================================ */

function addEntry(entry) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_LANC);

  const tipo = entry.tipo === 'Receita' ? 'Receita' : 'Despesa';
  const valor = Number(entry.valor);
  if (!(valor > 0)) throw new Error('Valor inválido.');
  if (!entry.categoria) throw new Error('Escolha uma categoria.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entry.data || ''))) throw new Error('Data inválida.');

  const parts = String(entry.data).split('-');
  const dataDate = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const mes = parts[0] + '-' + parts[1];
  // Prefixo "L" para a planilha nunca tratar o ID como número.
  const id = 'L' + Utilities.getUuid().slice(0, 8);

  const row = new Array(HEADERS.length).fill('');
  row[COL.ID]           = id;
  row[COL.DATA]         = dataDate;
  row[COL.MES]          = mes;
  row[COL.TIPO]         = tipo;
  row[COL.CATEGORIA]    = entry.categoria;
  row[COL.SUBCATEGORIA] = entry.subcategoria || '';
  row[COL.DESCRICAO]    = entry.descricao || '';
  row[COL.VALOR]        = valor;
  row[COL.FORMA]        = entry.forma || '';

  const targetRow = nextRow_(sheet);
  sheet.getRange(targetRow, 1, 1, HEADERS.length).setValues([row]);

  return { ok: true, id: id };
}

function getEntries() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_LANC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];

  const values = sheet.getRange(2, 1, lastRow - 1, HEADERS.length).getValues();
  const tz = ss.getSpreadsheetTimeZone();
  const out = [];

  values.forEach(function (row) {
    const tipo = String(row[COL.TIPO] || '').trim();
    const dataVal = row[COL.DATA];
    if (!tipo || !(dataVal instanceof Date)) return; // pula linhas em branco ou incompletas

    const data = Utilities.formatDate(dataVal, tz, 'yyyy-MM-dd');
    out.push({
      id: String(row[COL.ID] || ''),
      data: data,
      mes: data.slice(0, 7),
      tipo: tipo,
      categoria: String(row[COL.CATEGORIA] || ''),
      subcategoria: String(row[COL.SUBCATEGORIA] || ''),
      descricao: String(row[COL.DESCRICAO] || ''),
      valor: Number(row[COL.VALOR]) || 0,
      forma: String(row[COL.FORMA] || '')
    });
  });

  return out;
}

/**
 * Próxima linha livre da aba, aumentando a aba quando ela enche.
 *
 * Uma aba nova nasce com 1000 linhas, e getRange fora do tamanho da aba lança
 * erro — sem isto, o lançamento 1000 quebraria. Agora o prontuário também
 * grava receitas aqui, então esse limite chegaria mais cedo. As linhas novas
 * copiam a formatação da última (ID e mês como texto, data, moeda).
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

function deleteEntry(id) {
  if (!id) return { ok: false, error: 'Lançamento sem ID.' };

  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(SHEET_LANC);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: false, error: 'Não encontrado.' };

  const ids = sheet.getRange(2, COL.ID + 1, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Não encontrado.' };
}

/* ============================================================
   Exportação: CSV (para analisar em planilha) e PDF (para ler
   ou mandar para o contador).

   Os arquivos são gravados numa pasta do Drive dela e o app
   devolve o link. Isso funciona melhor no celular do que baixar
   direto: o arquivo fica guardado, abre no app do Sheets e dá
   para compartilhar por WhatsApp ou e-mail.
   ============================================================ */

const EXPORT_FOLDER = 'Exportações — Consultório';

function getExportFolder_() {
  const found = DriveApp.getFoldersByName(EXPORT_FOLDER);
  return found.hasNext() ? found.next() : DriveApp.createFolder(EXPORT_FOLDER);
}

// period: 'M:2026-11' (um mês), 'Y:2026' (um ano) ou 'ALL' (tudo)
function filterByPeriod_(entries, period) {
  if (!period || period === 'ALL') return entries;
  const kind = period.slice(0, 1);
  const key = period.slice(2);
  return entries.filter(function (e) {
    return kind === 'M' ? e.mes === key : e.data.slice(0, 4) === key;
  });
}

const MESES_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
                  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function periodLabel_(period) {
  if (!period || period === 'ALL') return 'Todo o período';
  const key = period.slice(2);
  if (period.slice(0, 1) === 'Y') return 'Ano de ' + key;
  const p = key.split('-');
  const nome = MESES_PT[Number(p[1]) - 1];
  return nome.charAt(0).toUpperCase() + nome.slice(1) + ' de ' + p[0];
}

function periodSlug_(period) {
  if (!period || period === 'ALL') return 'tudo';
  return period.slice(2);
}

function brDate_(iso) {
  const p = iso.split('-');
  return p[2] + '/' + p[1] + '/' + p[0];
}

function brMoney_(v) {
  const neg = v < 0;
  const s = Math.abs(v).toFixed(2).split('.');
  const int = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + 'R$ ' + int + ',' + s[1];
}

/* ---------------------- CSV ---------------------- */

// Ponto e vírgula como separador e vírgula no decimal: é assim que o
// Excel em português abre o arquivo já nas colunas certas. O BOM no
// começo evita que os acentos saiam trocados.
function buildCsv_(rows) {
  const SEP = ';';
  const header = ['Data', 'Mês', 'Tipo', 'Categoria', 'Subcategoria',
                  'Descrição', 'Valor', 'Forma'];

  function cell(v) {
    const s = String(v == null ? '' : v);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  const lines = [header.map(cell).join(SEP)];
  rows.forEach(function (e) {
    lines.push([
      brDate_(e.data),
      e.mes,
      e.tipo,
      e.categoria,
      e.subcategoria,
      e.descricao,
      e.valor.toFixed(2).replace('.', ','),
      e.forma
    ].map(cell).join(SEP));
  });

  return '﻿' + lines.join('\r\n');
}

/* ---------------------- PDF ---------------------- */

function groupSum_(rows, keyFn) {
  const map = {};
  rows.forEach(function (e) {
    const k = keyFn(e) || '(sem classificação)';
    map[k] = (map[k] || 0) + e.valor;
  });
  return Object.keys(map)
    .map(function (k) { return { nome: k, valor: map[k] }; })
    .sort(function (a, b) { return b.valor - a.valor; });
}

function esc_(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildPdfHtml_(rows, period) {
  const receitas = rows.filter(function (e) { return e.tipo === 'Receita'; });
  const despesas = rows.filter(function (e) { return e.tipo === 'Despesa'; });
  const totalR = receitas.reduce(function (s, e) { return s + e.valor; }, 0);
  const totalD = despesas.reduce(function (s, e) { return s + e.valor; }, 0);
  const resultado = totalR - totalD;

  const tz = Session.getScriptTimeZone();
  const hoje = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');

  // Paleta da marca, igual à do app
  const GOLD = '#AC7730', TEAL = '#009A7C', INK = '#303030', MUTED = '#8A8378';
  const LINE = '#E1DDD5', CREAM = '#FBF8F1';

  function secao(titulo, itens, total, cor) {
    if (!itens.length) return '';
    let h = '<h2 style="font-size:13px;color:' + INK + ';margin:22px 0 8px;' +
            'border-bottom:1px solid ' + LINE + ';padding-bottom:4px;">' + titulo + '</h2>' +
            '<table style="width:100%;border-collapse:collapse;font-size:11px;">';
    itens.forEach(function (it) {
      const pct = total > 0 ? Math.round((it.valor / total) * 100) : 0;
      h += '<tr>' +
           '<td style="padding:3px 0;color:' + INK + ';">' + esc_(it.nome) + '</td>' +
           '<td style="padding:3px 0;text-align:right;white-space:nowrap;color:' + cor +
             ';font-weight:bold;">' + brMoney_(it.valor) + '</td>' +
           '<td style="padding:3px 0 3px 10px;text-align:right;width:36px;color:' + MUTED +
             ';">' + pct + '%</td>' +
           '</tr>';
      // subcategorias, quando a categoria tiver mais de uma
      if (it.subs && it.subs.length > 1) {
        it.subs.forEach(function (s) {
          h += '<tr>' +
               '<td style="padding:1px 0 1px 16px;color:' + MUTED + ';">' + esc_(s.nome) + '</td>' +
               '<td style="padding:1px 0;text-align:right;white-space:nowrap;color:' + MUTED +
                 ';">' + brMoney_(s.valor) + '</td>' +
               '<td></td></tr>';
        });
      }
    });
    h += '</table>';
    return h;
  }

  function comSubs(itens, fonte) {
    return itens.map(function (it) {
      const dentro = fonte.filter(function (e) { return e.categoria === it.nome; });
      it.subs = groupSum_(dentro, function (e) { return e.subcategoria; });
      if (it.subs.length === 1 && !it.subs[0].nome) it.subs = [];
      return it;
    });
  }

  let html = '<html><head><meta charset="utf-8"></head>' +
    '<body style="font-family:Helvetica,Arial,sans-serif;color:' + INK + ';margin:28px 30px;">';

  html += '<div style="border-bottom:2px solid ' + GOLD + ';padding-bottom:10px;">' +
          '<div style="font-size:19px;letter-spacing:0.04em;color:' + GOLD +
            ';font-weight:bold;">DUO VITTA</div>' +
          '<div style="font-size:12px;color:' + MUTED + ';margin-top:2px;">' +
            'Receitas e despesas · ' + esc_(periodLabel_(period)) + '</div>' +
          '</div>';

  html += '<table style="width:100%;border-collapse:collapse;margin-top:16px;' +
          'background:' + CREAM + ';"><tr>' +
          '<td style="padding:12px;width:33%;">' +
            '<div style="font-size:10px;color:' + MUTED + ';">RECEITAS</div>' +
            '<div style="font-size:17px;font-weight:bold;color:' + GOLD + ';">' +
              brMoney_(totalR) + '</div></td>' +
          '<td style="padding:12px;width:33%;">' +
            '<div style="font-size:10px;color:' + MUTED + ';">DESPESAS</div>' +
            '<div style="font-size:17px;font-weight:bold;color:' + TEAL + ';">' +
              brMoney_(totalD) + '</div></td>' +
          '<td style="padding:12px;width:33%;">' +
            '<div style="font-size:10px;color:' + MUTED + ';">' +
              (resultado < 0 ? 'FALTOU' : 'SOBROU') + '</div>' +
            '<div style="font-size:17px;font-weight:bold;color:' +
              (resultado < 0 ? '#C0392B' : GOLD) + ';">' + brMoney_(resultado) + '</div>' +
            (totalR > 0 ? '<div style="font-size:10px;color:' + MUTED + ';">' +
              Math.round((resultado / totalR) * 100) + '% da receita</div>' : '') +
          '</td></tr></table>';

  html += secao('Receitas por origem',
                comSubs(groupSum_(receitas, function (e) { return e.categoria; }), receitas),
                totalR, GOLD);
  html += secao('Despesas por categoria',
                comSubs(groupSum_(despesas, function (e) { return e.categoria; }), despesas),
                totalD, TEAL);

  // Lançamentos
  html += '<h2 style="font-size:13px;color:' + INK + ';margin:22px 0 8px;' +
          'border-bottom:1px solid ' + LINE + ';padding-bottom:4px;">' +
          'Lançamentos (' + rows.length + ')</h2>';
  html += '<table style="width:100%;border-collapse:collapse;font-size:10px;">' +
          '<tr style="color:' + MUTED + ';">' +
          '<th style="text-align:left;padding:3px 0;">Data</th>' +
          '<th style="text-align:left;">Categoria</th>' +
          '<th style="text-align:left;">Descrição</th>' +
          '<th style="text-align:right;">Valor</th></tr>';

  rows.slice().sort(function (a, b) { return a.data < b.data ? -1 : (a.data > b.data ? 1 : 0); })
    .forEach(function (e) {
      const cor = e.tipo === 'Receita' ? GOLD : TEAL;
      const sinal = e.tipo === 'Receita' ? '+' : '−';
      const cat = e.categoria + (e.subcategoria ? ' · ' + e.subcategoria : '');
      html += '<tr>' +
        '<td style="padding:2px 0;border-top:1px solid ' + LINE + ';white-space:nowrap;">' +
          brDate_(e.data) + '</td>' +
        '<td style="padding:2px 6px;border-top:1px solid ' + LINE + ';">' + esc_(cat) + '</td>' +
        '<td style="padding:2px 6px;border-top:1px solid ' + LINE + ';color:' + MUTED + ';">' +
          esc_(e.descricao) + '</td>' +
        '<td style="padding:2px 0;border-top:1px solid ' + LINE + ';text-align:right;' +
          'white-space:nowrap;color:' + cor + ';">' + sinal + ' ' + brMoney_(e.valor) + '</td>' +
        '</tr>';
    });
  html += '</table>';

  html += '<div style="margin-top:22px;font-size:9px;color:' + MUTED + ';">' +
          'Gerado em ' + hoje + '</div>';
  html += '</body></html>';
  return html;
}

/* ---------------------- Função chamada pelo app ---------------------- */

function exportEntries(period, format) {
  const rows = filterByPeriod_(getEntries(), period);
  if (!rows.length) return { ok: false, error: 'Nenhum lançamento neste período.' };

  const slug = periodSlug_(period);
  const nome = 'consultorio-' + slug + (format === 'pdf' ? '.pdf' : '.csv');

  let blob;
  if (format === 'pdf') {
    blob = Utilities
      .newBlob(buildPdfHtml_(rows, period), MimeType.HTML, nome)
      .getAs(MimeType.PDF)
      .setName(nome);
  } else {
    blob = Utilities.newBlob(buildCsv_(rows), 'text/csv', nome);
  }

  const folder = getExportFolder_();

  // Refazer a exportação do mesmo período substitui o arquivo anterior,
  // para a pasta não encher de cópias.
  const antigos = folder.getFilesByName(nome);
  while (antigos.hasNext()) antigos.next().setTrashed(true);

  const file = folder.createFile(blob);
  return {
    ok: true,
    name: nome,
    url: file.getUrl(),
    count: rows.length,
    folder: EXPORT_FOLDER,
    label: periodLabel_(period)
  };
}
