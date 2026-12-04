/**
 * Testes das correções da revisão. Executa as funções de verdade, extraídas
 * do Code.gs, contra dublês das APIs do Apps Script.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const FIN = process.argv[3];
const gs = fs.readFileSync(PRONT + '/Code.gs', 'utf8');
const finGs = fs.readFileSync(FIN + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');
const js = fs.readFileSync(PRONT + '/JavaScript.html', 'utf8');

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
function carrega(src, nome, extras) {
  return new Function(...Object.keys(extras || {}),
    extrai(src, nome) + '\nreturn ' + nome + ';')(...Object.values(extras || {}));
}

/* ============================================================
   1. nextRow_: a aba cresce em vez de estourar na linha 1001
   ============================================================ */
function sheetFake(lastRow, maxRows, maxCols) {
  const log = [];
  return {
    log,
    getLastRow: () => lastRow,
    getMaxRows: () => maxRows,
    getMaxColumns: () => maxCols,
    insertRowsAfter(after, n) { log.push(['insert', after, n]); maxRows += n; },
    getRange(r, c, nr, nc) {
      // getRange de verdade lança erro fora do tamanho da aba
      if (r > maxRows) throw new Error('fora da aba: linha ' + r + ' > ' + maxRows);
      return {
        copyFormatToRange(sh, c1, c2, r1, r2) { log.push(['format', r, c1, c2, r1, r2]); }
      };
    }
  };
}

[['prontuário', gs], ['financeiro', finGs]].forEach(([qual, src]) => {
  console.log('1. nextRow_ no ' + qual);
  const nextRow_ = carrega(src, 'nextRow_');

  let sh = sheetFake(500, 1000, 12);
  ok('aba com folga: devolve a próxima e não mexe', nextRow_(sh) === 501 && sh.log.length === 0);

  sh = sheetFake(999, 1000, 12);
  ok('linha 1000 ainda cabe', nextRow_(sh) === 1000 && sh.log.length === 0);

  sh = sheetFake(1000, 1000, 12);
  const t = nextRow_(sh);
  ok('aba cheia: devolve 1001', t === 1001);
  ok('aba cheia: acrescenta 500 linhas depois da 1000',
     JSON.stringify(sh.log[0]) === JSON.stringify(['insert', 1000, 500]));
  ok('copia a formatação da linha 1000 para 1001–1500 (todas as colunas)',
     JSON.stringify(sh.log[1]) === JSON.stringify(['format', 1000, 1, 12, 1001, 1500]));
  let escreveu = true;
  try { sh.getRange(t, 1, 1, 9); } catch (e) { escreveu = false; }
  ok('getRange na linha devolvida não estoura mais', escreveu);

  sh = sheetFake(1, 1, 5);
  nextRow_(sh);
  ok('aba só com cabeçalho: cresce sem copiar o negrito do cabeçalho',
     sh.log.length === 1 && sh.log[0][0] === 'insert');
  console.log('');
});

ok('financeiro: addEntry usa nextRow_', /const targetRow = nextRow_\(sheet\);/.test(finGs));
const usosAntigos = (gs.match(/getRange\(Math\.max\(sheet\.getLastRow/g) || []).length;
ok('prontuário: nenhuma gravação calcula a linha na mão', usosAntigos === 0);
const gravacoes = (gs.match(/const target = nextRow_\(sheet\);/g) || []).length;
ok('prontuário: as 5 gravações passam por nextRow_', gravacoes === 5, gravacoes + '');

/* ============================================================
   2. Regime de caixa: só a origem que paga direto vira receita
   ============================================================ */
console.log('');
console.log('2. origensLancam_ (regime de caixa)');
const ORIGENS = ['Consultório próprio', 'Consultório da tia', 'Parceria Smile'];
const origensLancam_ = carrega(gs, 'origensLancam_', { ORIGENS });

const padrao = origensLancam_({ origens_lancam_receita: 'Consultório próprio' });
ok('padrão: só Consultório próprio', JSON.stringify(padrao) === '["Consultório próprio"]');
ok('tia não lança', padrao.indexOf('Consultório da tia') === -1);
ok('Smile não lança', padrao.indexOf('Parceria Smile') === -1);
ok('Config vazia cai no padrão',
   JSON.stringify(origensLancam_({ origens_lancam_receita: '  ' })) === '["Consultório próprio"]');
ok('Config ausente cai no padrão',
   JSON.stringify(origensLancam_({})) === '["Consultório próprio"]');
ok('lista com | e espaços',
   JSON.stringify(origensLancam_({ origens_lancam_receita: 'Consultório próprio | Parceria Smile' }))
   === '["Consultório próprio","Parceria Smile"]');

const seedCfg = gs.match(/\['origens_lancam_receita', '([^']+)'/);
ok('aba Config nasce com "Consultório próprio"', seedCfg && seedCfg[1] === 'Consultório próprio');

// A regra mora em saveAtendimentoTravado_; saveAtendimento virou só a trava
// em volta dela (segunda revisão).
const save = extrai(gs, 'saveAtendimentoTravado_');
ok('saveAtendimento só lança se valor > 0 E origem lançável',
   /if \(valor > 0 && lancavel && a\.lancarFinanceiro !== false\)/.test(save));
ok('saveAtendimento devolve lancavel e origem ao app',
   /lancavel: lancavel,\s*origem: origem/.test(save));

/* ============================================================
   3. Robô: janela de hora em hora e fila de reenvio
   ============================================================ */
console.log('');
console.log('3. Robô do lembrete');
const dentroDaJanela_ = carrega(gs, 'dentroDaJanela_');
const precisaLembrete_ = carrega(gs, 'precisaLembrete_');

const D = (dia, h, m) => new Date(2026, 11, dia, h, m || 0);

// O caso que quebrava: consulta amanhã às 11h.
// Antes (só às 10h): hoje 10h fora da janela, amanhã 10h = 1h antes.
// Agora (de hora em hora): entra na rodada de hoje às 11h = 24h antes.
const consulta = D(2, 11);
const rodadas = [];
for (let h = 0; h < 48; h++) {
  const agora = new Date(D(1, 0).getTime() + h * 3600 * 1000);
  if (dentroDaJanela_(consulta, agora, 24)) { rodadas.push(agora); break; }
}
const antecedencia = (consulta - rodadas[0]) / 3600000;
ok('consulta amanhã 11h: primeira rodada que pega é hoje às 11h',
   rodadas[0].getDate() === 1 && rodadas[0].getHours() === 11);
ok('lembrete sai 24h antes (antes da correção: 1h)', antecedencia === 24, antecedencia + 'h');

// Varre o dia inteiro: toda consulta recebe entre 23h e 24h de antecedência.
let pior = 99, melhor = 0;
for (let hc = 7; hc <= 20; hc++) {
  for (const min of [0, 15, 30, 45]) {
    const c = D(10, hc, min);
    for (let h = 0; h < 72; h++) {
      const agora = new Date(D(8, 0).getTime() + h * 3600 * 1000);
      if (dentroDaJanela_(c, agora, 24)) {
        const ant = (c - agora) / 3600000;
        pior = Math.min(pior, ant); melhor = Math.max(melhor, ant);
        break;
      }
    }
  }
}
ok('consultas das 7h às 20h45: antecedência sempre entre 23h e 24h',
   pior >= 23 && melhor <= 24, 'de ' + pior.toFixed(2) + 'h a ' + melhor.toFixed(2) + 'h');

ok('consulta que já passou não entra', !dentroDaJanela_(D(1, 9), D(1, 10), 24));
ok('consulta daqui a 30h ainda não entra', !dentroDaJanela_(D(2, 16), D(1, 10), 24));

ok('sem marca: precisa', precisaLembrete_('Marcado', ''));
ok('já enviado: não repete', !precisaLembrete_('Marcado', '01/12 11:00'));
ok('"sem telefone" volta para a fila', precisaLembrete_('Marcado', 'sem telefone'));
ok('erro volta para a fila', precisaLembrete_('Marcado', 'erro: HTTP 500'));
ok('cancelado: não manda', !precisaLembrete_('Cancelado', ''));
ok('atendido: não manda', !precisaLembrete_('Atendido', ''));

ok('instalarRobo usa everyHours(1)', /\.everyHours\(1\)/.test(extrai(gs, 'instalarRobo')));
const robo = extrai(gs, 'enviarConfirmacoes');
ok('robô lê o telefone do cadastro atual',
   /normalizePhone_\(atual \? atual\.tel : row\[C_AGENDA\.TEL\]\)/.test(robo));

/* ============================================================
   4. Fotos e cliente
   ============================================================ */
console.log('');
console.log('4. Fotos e telas');
ok('nenhum <img> aponta para o Drive', !/thumbnail\?id=/.test(js) &&
   !/'https:\/\/drive\.google\.com\/thumbnail/.test(gs));
ok('upload gera foto (1600px) e miniatura (320px) numa leitura só',
   /\[\{ max: 1600, q: 0\.82 \}, \{ max: 320, q: 0\.7 \}\]/.test(js));
ok('addFoto grava a miniatura na coluna nova', /row\[C_FOTOS\.THUMB\]\s+= thumbId;/.test(gs));
ok('deleteFoto manda foto e miniatura para a lixeira', /\[fileId, thumbId\]\.forEach/.test(gs));
const H_FOTOS = gs.match(/const H_FOTOS = \[([\s\S]*?)\];/)[1].split(',').map((s) => s.trim());
const C_FOTOS_THUMB = Number(gs.match(/THUMB: (\d+)/)[1]);
ok('THUMB aponta para a coluna "Miniatura ID"', H_FOTOS[C_FOTOS_THUMB] === "'Miniatura ID'",
   H_FOTOS[C_FOTOS_THUMB]);

ok('agenda diz "lembrete enviado", não "confirmado"',
   /'lembrete enviado ' \+/.test(js) && !/confirmado em/.test(js));
ok('voltar do atendimento aberto pela agenda vai para a agenda',
   /state\.atend\.agendaId \? 'view-hoje' : 'view-ficha'/.test(js));
ok('rabisco exporta pelo bitmap, não pela área visível',
   /if \(!canvas\.width \|\| !canvas\.height\) return '';/.test(js) &&
   !/if \(!rect\.width\) return '';/.test(js));
ok('troca de procedimento sobrescreve só valor vindo da tabela',
   /var podeTrocar = !campo\.value\.trim\(\) \|\| state\.atend\.valorAuto;/.test(js));
ok('digitar no valor desliga a troca automática',
   /addEventListener\('input', function \(\) \{\s*state\.atend\.valorAuto = false;/.test(js));

/* ---------- simula a troca de procedimento ---------- */
const procs = [{ nome: 'Limpeza / profilaxia', valor: 500 },
               { nome: 'Restauração', valor: 350 },
               { nome: 'Avaliação', valor: 0 }];
function simula(passos) {
  const campo = { value: '' };
  const st = { valorAuto: false };
  passos.forEach((p) => {
    if (p.digita !== undefined) { campo.value = p.digita; st.valorAuto = false; return; }
    const achado = procs.find((x) => x.nome === p.proc);
    const podeTrocar = !campo.value.trim() || st.valorAuto;
    if (achado && achado.valor > 0) {
      if (podeTrocar) { campo.value = achado.valor.toFixed(2).replace('.', ','); st.valorAuto = true; }
    } else if (podeTrocar) { campo.value = ''; st.valorAuto = false; }
  });
  return campo.value;
}
ok('Limpeza → Restauração = 350 (antes ficava 500)',
   simula([{ proc: 'Limpeza / profilaxia' }, { proc: 'Restauração' }]) === '350,00');
ok('Limpeza → Avaliação (sem preço) = campo vazio',
   simula([{ proc: 'Limpeza / profilaxia' }, { proc: 'Avaliação' }]) === '');
ok('digitou 420 e trocou de procedimento = continua 420',
   simula([{ proc: 'Limpeza / profilaxia' }, { digita: '420' }, { proc: 'Restauração' }]) === '420');

console.log('');
console.log(falhas === 0 ? '>>> TODOS OS TESTES PASSARAM' : '>>> ' + falhas + ' FALHA(S)');
process.exit(falhas === 0 ? 0 : 1);
