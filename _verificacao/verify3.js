/**
 * Confere se o app do prontuário está "ligado". Não roda o app: cruza
 * Index.html, JavaScript.html e Code.gs.
 *
 * A checagem do backend é feita contra a API declarada aqui embaixo, porque
 * varrer ".alguma(" no JS pega métodos de array de dentro dos callbacks.
 */
const fs = require('fs');

const dir = process.argv[2];
const js = fs.readFileSync(dir + '/JavaScript.html', 'utf8');
const html = fs.readFileSync(dir + '/Index.html', 'utf8');
const gs = fs.readFileSync(dir + '/Code.gs', 'utf8');

/** As funções que o app chama no servidor. */
const API = [
  'getBootstrap', 'getFicha', 'getAgenda',
  'savePaciente', 'saveAtendimento', 'deleteAtendimento',
  'addFoto', 'deleteFoto',
  'saveAgendamento', 'deleteAgendamento',
  'exportProntuario', 'getMiniaturas',
  'getLembretes', 'marcarLembrete'
];

/** Rodadas só no editor do Apps Script, nunca pelo app. */
const SO_NO_EDITOR = [
  'doGet', 'include', 'setup', 'ligarFinanceiro', 'configurarWhatsApp',
  'instalarRobo', 'desinstalarRobo', 'enviarConfirmacoes', 'testarWhatsApp',
  'setStatusAgenda'
];

const uniq = (a) => [...new Set(a)].sort();
function grab(s, re, g = 1) {
  const out = [];
  const r = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  let m;
  while ((m = r.exec(s)) !== null) out.push(m[g]);
  return out;
}

let problemas = 0;
function reporta(titulo, lista) {
  if (lista.length) {
    problemas += lista.length;
    console.log('  FALHA ' + titulo + ': ' + lista.join(', '));
  } else {
    console.log('  ok    ' + titulo);
  }
}

/* ============ 1. ids ============ */
// O JS alcança um id por $('x') ou passando o nome para renderPills /
// renderOdonto / showView, então vale qualquer string literal do arquivo.
const idsPorDollar = uniq(grab(js, /\$\('([^']+)'\)/));
const todasStrings = new Set(grab(js, /'([^'\n]+)'/));
const idsNoHtml = uniq(grab(html, /\sid="([^"]+)"/));

console.log('1. ids  (' + idsPorDollar.length + ' por $(), ' +
            idsNoHtml.length + ' no Index.html)');
reporta('$(id) sem elemento no HTML',
        idsPorDollar.filter((i) => !idsNoHtml.includes(i)));
reporta('elemento no HTML que o JS nunca menciona',
        idsNoHtml.filter((i) => js.indexOf(i) === -1 &&
          !/^(foto-input|day-input)$/.test(i)));

/* ============ 2. backend ============ */
const definidas = uniq(grab(gs, /^function\s+([A-Za-z_$][\w$]*)/m));
const publicas = definidas.filter((f) => !f.endsWith('_'));

console.log('');
console.log('2. backend  (' + definidas.length + ' funções no Code.gs, ' +
            publicas.length + ' públicas, API do app: ' + API.length + ')');

reporta('API declarada sem função no Code.gs',
        API.filter((f) => !definidas.includes(f)));
reporta('API declarada que o JS nunca chama',
        API.filter((f) => js.indexOf('.' + f + '(') === -1));
reporta('pública no Code.gs fora da API e fora da lista de editor',
        publicas.filter((f) => !API.includes(f) && !SO_NO_EDITOR.includes(f)));

// Toda cadeia google.script.run tem que terminar numa função da API.
const chunks = js.split('google.script.run').slice(1);
const cadeiasSemApi = [];
chunks.forEach((pedaco, i) => {
  const ate = pedaco.split('google.script.run')[0];
  if (!API.some((f) => ate.indexOf('.' + f + '(') > -1)) {
    cadeiasSemApi.push('cadeia #' + (i + 1));
  }
});
console.log('  nota  ' + chunks.length + ' cadeias google.script.run encontradas');
reporta('cadeia sem nenhuma função da API', cadeiasSemApi);

// Nenhuma função privada (_) pode ser chamada do cliente.
reporta('privada do Code.gs chamada pelo cliente',
        definidas.filter((f) => f.endsWith('_') && js.indexOf('.' + f + '(') > -1));

/* ============ 3. selectors ============ */
const selectors = uniq(grab(js, /querySelector(?:All)?\('([^']+)'\)/));
const classesNoHtml = new Set();
grab(html, /\sclass="([^"]+)"/).forEach((lista) => {
  lista.trim().split(/\s+/).forEach((c) => classesNoHtml.add(c));
});
const faltamClasses = [];
selectors.forEach((sel) => {
  grab(sel, /\.([\w-]+)/).forEach((c) => {
    if (!classesNoHtml.has(c)) faltamClasses.push(sel + ' (.' + c + ')');
  });
  grab(sel, /#([\w-]+)/).forEach((id) => {
    if (!idsNoHtml.includes(id)) faltamClasses.push(sel + ' (#' + id + ')');
  });
});

console.log('');
console.log('3. selectors  (' + selectors.length + ')');
reporta('selector apontando para o que não existe', uniq(faltamClasses));

/* ============ 4. data-* lidos (não os escritos pelo JS) ============ */
const citados = uniq(grab(js, /\.dataset\.([\w$]+)/));
const escritos = new Set(grab(js, /\.dataset\.([\w$]+)\s*=/));
const dataNoHtml = new Set(grab(html, /\sdata-([\w-]+)=/));
const kebab = (s) => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

console.log('');
console.log('4. data-*  (citados: ' + citados.join(', ') +
            ' · escritos pelo JS: ' + [...escritos].join(', ') + ')');
reporta('data-* lido sem existir no HTML nem ser criado pelo JS',
        citados.filter((d) => !dataNoHtml.has(kebab(d)) && !escritos.has(d)));

/* ============ 5. CSS: classes usadas existem na folha? ============ */
const css = fs.readFileSync(dir + '/Stylesheet.html', 'utf8') +
            fs.readFileSync(dir + '/Logo.html', 'utf8');
const classesNoJs = uniq(grab(js, /className\s*=\s*'([^']*)'/)
  .concat(grab(js, /classList\.(?:add|toggle|remove)\('([^']+)'/))
  .join(' ').trim().split(/\s+/).filter((c) => c && !c.includes('+')));
const todasClasses = uniq([...classesNoHtml].concat(classesNoJs));
const semEstilo = todasClasses.filter((c) => css.indexOf('.' + c) === -1);

console.log('');
console.log('5. CSS  (' + todasClasses.length + ' classes entre HTML e JS)');
reporta('classe sem nenhuma regra no CSS', semEstilo);

console.log('');
console.log(problemas === 0 ? '>>> TUDO LIGADO' : '>>> ' + problemas + ' PENDENCIA(S)');
process.exit(problemas === 0 ? 0 : 1);
