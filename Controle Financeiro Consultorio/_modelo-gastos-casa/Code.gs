/**
 * Gastos da Casa — app web vinculado à planilha "Gastos casa 2026".
 * Lê e escreve diretamente na aba "Lançamentos" existente.
 */

const SHEET_NAME = 'Lançamentos';

// Edite estas listas se as categorias ou as pessoas mudarem.
const CATEGORIES = ['Mercado', 'Condominio', 'Faxineira', 'Cozinheira', 'Luz', 'Vivo', 'Investimentos', 'Imprevistos', 'IPTU'];
const PEOPLE = ['Lorenzo', 'Giovana'];

function doGet() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Gastos da Casa')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getSheet_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Aba "' + SHEET_NAME + '" não encontrada.');
  return sheet;
}

function headerMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headers.forEach((h, i) => {
    const key = h && h.toString().trim();
    if (key) map[key] = i;
  });
  return map;
}

// Garante uma coluna "ID" no final, usada para permitir excluir um lançamento específico depois.
function ensureIdColumn_(sheet, map) {
  if (map['ID'] === undefined) {
    const col = sheet.getLastColumn() + 1;
    sheet.getRange(1, col).setValue('ID');
    map['ID'] = col - 1;
  }
  return map;
}

function getFormOptions() {
  return { categories: CATEGORIES, people: PEOPLE };
}

// Última linha com conteúdo na coluna "Tipo" — usado em vez de getLastRow(),
// porque a planilha tem uma fórmula (fim de mês) pré-preenchida centenas de
// linhas abaixo dos lançamentos reais, o que faria appendRow() jogar o novo
// lançamento longe do resto da lista.
function lastDataRow_(sheet, colIndexZeroBased) {
  const numRows = sheet.getLastRow();
  if (numRows < 2) return 1;
  const values = sheet.getRange(2, colIndexZeroBased + 1, numRows - 1, 1).getValues();
  for (let i = values.length - 1; i >= 0; i--) {
    if (values[i][0] !== '') return i + 2; // +2: base 1 + linha de cabeçalho
  }
  return 1;
}

function addExpense(entry) {
  const sheet = getSheet_();
  let map = headerMap_(sheet);
  map = ensureIdColumn_(sheet, map);

  const targetRow = lastDataRow_(sheet, map['Tipo']) + 1;

  const dataDate = new Date(entry.data + 'T00:00:00');
  const fimMes = new Date(dataDate.getFullYear(), dataDate.getMonth() + 1, 0);
  const id = Utilities.getUuid();

  if (map['Tipo'] !== undefined) sheet.getRange(targetRow, map['Tipo'] + 1).setValue(entry.tipo);
  if (map['Descrição'] !== undefined) sheet.getRange(targetRow, map['Descrição'] + 1).setValue(entry.descricao);
  if (map['Valor (R$)'] !== undefined) sheet.getRange(targetRow, map['Valor (R$)'] + 1).setValue(Number(entry.valor));
  if (map['Data'] !== undefined) sheet.getRange(targetRow, map['Data'] + 1).setValue(dataDate);
  if (map['Quem pagou?'] !== undefined) sheet.getRange(targetRow, map['Quem pagou?'] + 1).setValue(entry.quemPagou);
  if (map['Data fim mês'] !== undefined) {
    const cell = sheet.getRange(targetRow, map['Data fim mês'] + 1);
    if (!cell.getFormula()) cell.setValue(fimMes); // não sobrescreve fórmula já existente
  }
  sheet.getRange(targetRow, map['ID'] + 1).setValue(id);

  return { ok: true, id: id };
}

function getExpenses() {
  const sheet = getSheet_();
  let map = headerMap_(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  map = ensureIdColumn_(sheet, map);

  const numCols = sheet.getLastColumn();
  const range = sheet.getRange(2, 1, lastRow - 1, numCols);
  const values = range.getValues();
  const tz = Session.getScriptTimeZone();
  const idCol = map['ID'];

  // Lançamentos antigos (de antes da coluna ID existir) ganham um ID único
  // aqui, para que o botão de excluir no painel sempre acerte a linha certa.
  let idsChanged = false;

  const out = [];
  values.forEach(row => {
    const tipo = map['Tipo'] !== undefined ? row[map['Tipo']] : '';
    if (!tipo) return; // pula linhas em branco/legado no fim da planilha

    if (!row[idCol]) {
      row[idCol] = Utilities.getUuid();
      idsChanged = true;
    }

    const dataVal = map['Data'] !== undefined ? row[map['Data']] : null;
    out.push({
      id: row[idCol],
      tipo: tipo,
      descricao: map['Descrição'] !== undefined ? row[map['Descrição']] : '',
      valor: map['Valor (R$)'] !== undefined ? (Number(row[map['Valor (R$)']]) || 0) : 0,
      data: dataVal instanceof Date ? Utilities.formatDate(dataVal, tz, 'yyyy-MM-dd') : dataVal,
      quemPagou: map['Quem pagou?'] !== undefined ? row[map['Quem pagou?']] : ''
    });
  });

  if (idsChanged) range.setValues(values);
  return out;
}

function deleteExpense(id) {
  const sheet = getSheet_();
  const map = headerMap_(sheet);
  if (map['ID'] === undefined) return { ok: false, error: 'Sem coluna ID nesta planilha.' };

  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return { ok: false, error: 'Não encontrado.' };

  const ids = sheet.getRange(2, map['ID'] + 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (ids[i][0] === id) {
      sheet.deleteRow(i + 2);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Não encontrado.' };
}
