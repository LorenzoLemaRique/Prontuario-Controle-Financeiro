/**
 * Testa a lógica que pode errar calada: o encaixe das colunas com a planilha
 * do financeiro, o parse de dinheiro, o telefone pro WhatsApp e a dentição.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const FIN = process.argv[3];

const gs = fs.readFileSync(PRONT + '/Code.gs', 'utf8');
const js = fs.readFileSync(PRONT + '/JavaScript.html', 'utf8');
const finGs = fs.readFileSync(FIN + '/Code.gs', 'utf8');

let falhas = 0;
function ok(nome, cond, extra) {
  console.log((cond ? '  ok   ' : '  FALHA') + ' ' + nome + (extra ? ' — ' + extra : ''));
  if (!cond) falhas++;
}

/* ============================================================
   1. A linha de receita cai nas colunas certas do financeiro?
   ============================================================ */
console.log('1. Encaixe com a planilha do financeiro');

// Ordem real das colunas, lida do Code.gs do app financeiro.
const mHeaders = finGs.match(/const HEADERS = \[([^\]]+)\]/);
const headersFin = mHeaders[1].split(',').map((s) => s.trim().replace(/^'|'$/g, ''));

// Ordem que o prontuário escreve, lida do comentário + do array em lancarReceita_
const mRow = gs.match(/const row = \[\s*\n([\s\S]*?)\n\s*\];/);
const campos = mRow[1].split('\n')
  .map((l) => l.trim().replace(/,$/, ''))
  .filter((l) => l && !l.startsWith('//'));

const esperado = [
  'id',                                    // ID
  'new Date(',                             // Data
  "p[0] + '-' + p[1]",                     // Mês
  "'Receita'",                             // Tipo
  'r.origem',                              // Categoria
  'r.procedimento',                        // Subcategoria
  'r.paciente',                            // Descrição
  'r.valor',                               // Valor
  "r.forma || ''"                          // Forma
];

ok('financeiro tem 9 colunas', headersFin.length === 9, headersFin.join(' | '));
ok('prontuário escreve 9 valores', campos.length === 9, campos.length + ' encontrados');

headersFin.forEach((h, i) => {
  const campo = campos[i] || '(vazio)';
  ok('col ' + (i + 1) + ' "' + h + '" <- ' + campo,
     campo.indexOf(esperado[i]) === 0 || campo.startsWith(esperado[i]));
});

// O ID tem que levar o prefixo "L", senão o botão de excluir do financeiro
// não acha a linha (lá o ID é texto, nunca número).
ok('ID da receita usa o prefixo L do financeiro',
   /const id = 'L' \+ Utilities\.getUuid/.test(gs));

/* ============================================================
   2. Procedimentos do prontuário = subcategorias de receita do financeiro
   ============================================================ */
console.log('');
console.log('2. Procedimentos batem com as subcategorias de receita');

const seedPront = gs.match(/const SEED_PRECOS = \[([\s\S]*?)\n\];/)[1];
const procsPront = [...seedPront.matchAll(/\['([^']+)',/g)].map((m) => m[1]);

const seedFin = finGs.match(/'Receita', 'Consultório próprio', '([^']+)'/)[1];
const subsFin = seedFin.split('|');

ok('prontuário tem ' + procsPront.length + ' procedimentos', procsPront.length > 0);
const foraDoFin = procsPront.filter((p) => !subsFin.includes(p));
ok('todo procedimento existe como subcategoria no financeiro',
   foraDoFin.length === 0,
   foraDoFin.length ? 'sobrando: ' + foraDoFin.join(', ') : subsFin.length + ' subcategorias');

/* ============================================================
   3. parseMoney (copiado do JavaScript.html)
   ============================================================ */
console.log('');
console.log('3. parseMoney');

const parseMoneySrc = js.match(/function parseMoney\(raw\) \{[\s\S]*?\n  \}/)[0];
const parseMoney = new Function('return (' + parseMoneySrc.replace('function parseMoney', 'function') + ')')();

[['500', 500], ['500,00', 500], ['1.250', 1250], ['1.250,50', 1250.5],
 ['148,90', 148.9], ['148.90', 148.9], ['R$ 350', 350],
 ['  2.000,00  ', 2000], ['0', 0],
 // Campo vazio e zero de verdade: atendimento sem cobrar.
 ['', 0]
].forEach(([entrada, esperadoV]) => {
  const got = parseMoney(entrada);
  ok('"' + entrada + '" -> ' + esperadoV, got === esperadoV, 'deu ' + got);
});

/* Texto que nao da numero devolve NaN, e nao 0: devolver 0 salvava o
   atendimento sem receita, em silencio, e o mes fechava faltando dinheiro.
   Quem chama avisa e devolve o foco para o campo. */
// 'R$' sozinho nao entra aqui: sem digito nenhum, e o mesmo que campo
// em branco, e campo em branco e zero de verdade (o teste logo abaixo).
['abc', '12,34,56', '-', 'trezentos', '3x350'].forEach((entrada) => {
  ok('"' + entrada + '" -> NaO e numero (NaN)', isNaN(parseMoney(entrada)),
     'deu ' + parseMoney(entrada));
});
ok('"R$" sozinho vale como campo em branco', parseMoney('R$ ') === 0,
   'deu ' + parseMoney('R$ '));
ok('a tela avisa em vez de salvar com zero',
   /isNaN\(valor\)/.test(js) && /Não entendi o valor/.test(js));
ok('e devolve o foco para o campo do valor',
   /isNaN\(valor\)[\s\S]{0,200}\$\('atend-valor'\)\.focus\(\)/.test(js));

/* ============================================================
   4. normalizePhone_ (copiado do Code.gs)
   ============================================================ */
console.log('');
console.log('4. normalizePhone_ (formato que a API do WhatsApp exige)');

const phoneSrc = gs.match(/function normalizePhone_\(raw\) \{[\s\S]*?\n\}/)[0];
const normalizePhone = new Function(
  'return (' + phoneSrc.replace('function normalizePhone_', 'function') + ')')();

[['(11) 99999-8888', '5511999998888'],
 ['11999998888', '5511999998888'],
 ['5511999998888', '5511999998888'],
 ['+55 11 99999-8888', '5511999998888'],
 ['1133334444', '551133334444'],
 ['99999-8888', ''],            // sem DDD, não dá para adivinhar
 ['', ''],
 ['123', ''],
 ['4411999998888', '']          // 13 dígitos sem começar em 55
].forEach(([entrada, esperadoV]) => {
  const got = normalizePhone(entrada);
  ok('"' + entrada + '" -> "' + esperadoV + '"', got === esperadoV, 'deu "' + got + '"');
});

/* ============================================================
   5. Dentição FDI
   ============================================================ */
console.log('');
console.log('5. Dentição (notação FDI)');

const dentesSrc = js.match(/var DENTES = \{[\s\S]*?\n  \};/)[0];
const DENTES = new Function(dentesSrc + ' return DENTES;')();

function todos(d) {
  return [].concat(d.cima[0], d.cima[1], d.baixo[0], d.baixo[1]);
}
const adultos = todos(DENTES.adulto);
const criancas = todos(DENTES.crianca);

ok('adulto tem 32 dentes', adultos.length === 32, adultos.length + '');
ok('adulto sem repetido', new Set(adultos).size === 32);
ok('criança tem 20 dentes', criancas.length === 20, criancas.length + '');
ok('criança sem repetido', new Set(criancas).size === 20);

// Quadrantes FDI: 1x/2x/3x/4x no permanente, 5x/6x/7x/8x no decíduo.
const quadAdulto = new Set(adultos.map((n) => Math.floor(n / 10)));
ok('adulto usa os quadrantes 1,2,3,4',
   [...quadAdulto].sort().join(',') === '1,2,3,4', [...quadAdulto].sort().join(','));
const quadCrianca = new Set(criancas.map((n) => Math.floor(n / 10)));
ok('criança usa os quadrantes 5,6,7,8',
   [...quadCrianca].sort().join(',') === '5,6,7,8', [...quadCrianca].sort().join(','));

// Cada dente vai de 1 a 8 (permanente) ou 1 a 5 (decíduo)
ok('adulto: posição de 1 a 8', adultos.every((n) => n % 10 >= 1 && n % 10 <= 8));
ok('criança: posição de 1 a 5', criancas.every((n) => n % 10 >= 1 && n % 10 <= 5));

// A ficha decide mostrar dentição decídua se achar dente entre 51 e 85.
ok('faixa do decíduo (51-85) não pega dente de adulto',
   adultos.every((n) => n < 51 || n > 85));

console.log('');
console.log(falhas === 0 ? '>>> TODOS OS TESTES PASSARAM' : '>>> ' + falhas + ' FALHA(S)');
process.exit(falhas === 0 ? 0 : 1);
