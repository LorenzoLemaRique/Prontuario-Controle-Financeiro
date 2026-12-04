/**
 * Testes do robô de confirmação (enviarConfirmacoes).
 *
 * O robô está DESLIGADO no app. Estes testes existem porque ele grava na
 * planilha e precisa estar certo antes de alguém ligar.
 *
 * O caso central: a rodada é lenta (cada envio é uma chamada HTTP), e nesse
 * tempo ela pode apagar um horário na agenda. As linhas de baixo sobem. Gravar
 * pela posição lida no começo fazia a marca de "enviado" cair em outro
 * paciente — que ficava sem lembrete, enquanto o verdadeiro recebia de novo na
 * hora seguinte.
 *
 * Executa a função de verdade, extraída do Code.gs, contra dublês. Nada roda
 * no Apps Script.
 */
const fs = require('fs');

const PRONT = process.argv[2];
const gs = fs.readFileSync(PRONT + '/Code.gs', 'utf8').replace(/\r\n/g, '\n');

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

const K = new Function(
  gs.slice(0, gs.indexOf('function doGet()')).replace(/^\/\*[\s\S]*?\*\//, '') +
  '\nreturn { SHEET_AGENDA, SHEET_PAC, H_AGENDA, C_AGENDA, H_PAC, C_PAC };'
)();

const RealDate = Date;
function relogio(iso) {
  const parado = new RealDate(iso);
  const F = function (...a) { return a.length ? new RealDate(...a) : new RealDate(parado); };
  return F;
}
const Utilities = {
  formatDate(d, tz, fmt) {
    const p2 = (n) => String(n).padStart(2, '0');
    if (fmt === 'dd/MM HH:mm') {
      return p2(d.getDate()) + '/' + p2(d.getMonth() + 1) + ' ' +
             p2(d.getHours()) + ':' + p2(d.getMinutes());
    }
    throw new Error('formato não dublado: ' + fmt);
  }
};

function linha(o) {
  const r = new Array(K.H_AGENDA.length).fill('');
  r[K.C_AGENDA.ID] = o.id;
  r[K.C_AGENDA.PAC_ID] = o.pacId || ('PAC-' + o.id);
  r[K.C_AGENDA.PAC_NOME] = o.nome || ('Paciente ' + o.id);
  r[K.C_AGENDA.TEL] = o.tel == null ? '(11) 98888-0000' : o.tel;
  r[K.C_AGENDA.DATA] = o.data || '2026-12-03';
  r[K.C_AGENDA.HORA] = o.hora || '10:00';
  r[K.C_AGENDA.PROC] = 'Restauração';
  r[K.C_AGENDA.STATUS] = o.status || 'Marcado';
  r[K.C_AGENDA.CONFIRM] = o.confirm || '';
  return r;
}
function linhaPac(id, nome, tel) {
  const r = new Array(K.H_PAC.length).fill('');
  r[K.C_PAC.ID] = id; r[K.C_PAC.NOME] = nome; r[K.C_PAC.TEL] = tel;
  return r;
}

/**
 * Aba de mentira que se comporta como a de verdade: getRange lê e grava nas
 * linhas que existem AGORA, e apagar uma linha sobe as de baixo.
 */
function abaAgenda(linhas) {
  const rows = linhas.map((l) => l.slice());
  return {
    rows,
    getLastRow: () => (rows.length ? rows.length + 1 : 1),
    deleteRow(r) { rows.splice(r - 2, 1); },
    getRange(r, c, nr, nc) {
      nr = nr || 1; nc = nc || 1;
      return {
        getValues() {
          const out = [];
          for (let i = 0; i < nr; i++) {
            const row = rows[r - 2 + i] || new Array(K.H_AGENDA.length).fill('');
            out.push(row.slice(c - 1, c - 1 + nc));
          }
          return out;
        },
        setValue(v) {
          // Como a aba de verdade: ela nasce com 1000 linhas, então gravar
          // numa linha vazia abaixo dos dados não dá erro — só deixa um valor
          // solto. É o que o código antigo fazia quando as linhas subiam.
          if (r - 2 >= 1000) throw new Error('gravou fora da aba: linha ' + r);
          while (rows.length <= r - 2) rows.push(new Array(K.H_AGENDA.length).fill(''));
          rows[r - 2][c - 1] = v;
        }
      };
    },
    soltas() {
      return rows.filter((l) => !String(l[K.C_AGENDA.ID] || '').trim() &&
                                String(l[K.C_AGENDA.CONFIRM] || '').trim()).length;
    },
    confirmDe(id) {
      const l = rows.filter((x) => x[K.C_AGENDA.ID] === id)[0];
      return l ? String(l[K.C_AGENDA.CONFIRM] || '') : '(apagado)';
    }
  };
}

/** Monta o robô. onEnvio(fone, vars, nEnvio) pode mexer na aba no meio. */
function roda(linhas, pacientes, opcoes) {
  opcoes = opcoes || {};
  const agenda = abaAgenda(linhas);
  const pac = {
    getLastRow: () => (pacientes.length ? pacientes.length + 1 : 1),
    getRange: (r, c, nr) => ({
      getValues: () => pacientes.slice(r - 2, r - 2 + (nr || 1))
    })
  };
  const ss = {
    getSheetByName: (n) => (n === K.SHEET_AGENDA ? agenda : n === K.SHEET_PAC ? pac : null),
    getSpreadsheetTimeZone: () => 'America/Sao_Paulo'
  };
  const enviados = [];
  const logs = [];
  let n = 0;
  const m = carregaVarias(gs, [
    'enviarConfirmacoes', 'linhaAgendaPorId_', 'findRowById_', 'precisaLembrete_',
    'dentroDaJanela_', 'cadastroAtual_', 'cellIso_', 'cellHora_', 'normalizePhone_',
    'lembretePreparado_'
  ], {
    getSpreadsheet_: () => ss,
    getConfig_: () => Object.assign(
      { whatsapp_ativo: 'sim', antecedencia_horas: 24, lembrete_preparado: 'não' },
      opcoes.cfg || {}),
    waConfigured_: () => opcoes.waConfigured !== false,
    enviarWhatsApp_(fone, vars) {
      n++;
      enviados.push({ fone: fone, nome: vars.nome, hora: vars.hora });
      if (opcoes.onEnvio) opcoes.onEnvio(agenda, n);
      return opcoes.respostas && opcoes.respostas[n - 1]
        ? opcoes.respostas[n - 1] : { ok: true };
    },
    Logger: { log: (m2) => logs.push(String(m2)) },
    Utilities: Utilities,
    Date: relogio(opcoes.agora || '2026-12-02T12:00:00'),
    SHEET_AGENDA: K.SHEET_AGENDA, SHEET_PAC: K.SHEET_PAC,
    H_AGENDA: K.H_AGENDA, C_AGENDA: K.C_AGENDA,
    H_PAC: K.H_PAC, C_PAC: K.C_PAC
  });
  m.enviarConfirmacoes();
  return { agenda, enviados, logs };
}

const PACS = [
  linhaPac('PAC-H1', 'Ana Primeira', '(11) 91111-1111'),
  linhaPac('PAC-H2', 'Bruno Segundo', '(11) 92222-2222'),
  linhaPac('PAC-H3', 'Carla Terceira', '(11) 93333-3333')
];

/* ============================================================
   1. O bug: horário apagado no meio da rodada
   ============================================================ */
console.log('1. um horário apagado no meio da rodada');
{
  // Três consultas de amanhã, todas dentro da janela de 24h. Durante o
  // primeiro envio, ela apaga H1 na agenda — as linhas de H2 e H3 sobem.
  const r = roda([
    linha({ id: 'H1', hora: '10:30' }),
    linha({ id: 'H2', hora: '11:00' }),
    linha({ id: 'H3', hora: '11:30' })
  ], PACS, {
    onEnvio(agenda, n) {
      if (n === 1) agenda.deleteRow(2);   // apaga H1, a linha de cima
    }
  });

  ok('os três receberam a mensagem', r.enviados.length === 3,
     r.enviados.map((e) => e.nome).join(', '));
  ok('H2 ficou marcado na linha DELE, não na de outro',
     /^\d{2}\/\d{2} \d{2}:\d{2}$/.test(r.agenda.confirmDe('H2')),
     'H2 = "' + r.agenda.confirmDe('H2') + '"');
  ok('H3 ficou marcado na linha DELE',
     /^\d{2}\/\d{2} \d{2}:\d{2}$/.test(r.agenda.confirmDe('H3')),
     'H3 = "' + r.agenda.confirmDe('H3') + '"');
  ok('nenhuma linha ficou sem marca (ninguém recebe de novo na hora seguinte)',
     r.agenda.rows.every((l) => String(l[K.C_AGENDA.CONFIRM] || '').trim() !== ''),
     r.agenda.rows.map((l) => l[K.C_AGENDA.ID] + '="' + l[K.C_AGENDA.CONFIRM] + '"').join(' '));
  ok('o horário apagado saiu da aba', r.agenda.confirmDe('H1') === '(apagado)');
  ok('nenhuma marca sobrou numa linha vazia', r.agenda.soltas() === 0);
}
console.log('');

console.log('1c. o dano silencioso: horário distante marcado sem receber');
{
  /* H1 e H2 são de amanhã e entram na rodada. H3 é da semana que vem e NÃO
     entra. Apagando H1 durante o primeiro envio, as linhas sobem: no código
     antigo a marca de H2 caía na linha de H3, que ficava "lembrete enviado"
     sem nunca ter recebido — e nunca receberia, porque a marca tira da fila. */
  const r = roda([
    linha({ id: 'H1', hora: '10:30' }),
    linha({ id: 'H2', hora: '11:00' }),
    linha({ id: 'H3', data: '2026-12-09', hora: '10:00' })
  ], PACS, {
    onEnvio(agenda, n) {
      if (n === 1) agenda.deleteRow(2);
    }
  });

  ok('a consulta da semana que vem NÃO recebeu mensagem',
     r.enviados.length === 2, r.enviados.map((e) => e.nome).join(', '));
  ok('e NÃO ficou marcada: continua na fila para a rodada dela',
     r.agenda.confirmDe('H3') === '', 'H3 = "' + r.agenda.confirmDe('H3') + '"');
  ok('quem recebeu ficou marcado',
     /^\d{2}\/\d{2}/.test(r.agenda.confirmDe('H2')), 'H2 = "' + r.agenda.confirmDe('H2') + '"');
  ok('nenhuma marca sobrou numa linha vazia', r.agenda.soltas() === 0);
}
console.log('');

console.log('1b. o horário que recebeu é apagado antes de ser marcado');
{
  const r = roda([
    linha({ id: 'H1', hora: '10:30' }),
    linha({ id: 'H2', hora: '11:00' })
  ], PACS, {
    onEnvio(agenda, n) {
      if (n === 1) agenda.deleteRow(2);   // apaga o próprio H1, que acabou de receber
    }
  });
  ok('não quebra, e o outro é marcado certo',
     r.enviados.length === 2 && /^\d{2}\/\d{2}/.test(r.agenda.confirmDe('H2')),
     'H2 = "' + r.agenda.confirmDe('H2') + '"');
  ok('o envio órfão fica registrado no log',
     r.logs.some((l) => /H1.*apagado/.test(l)),
     r.logs.join(' | '));
  ok('a conta de enviados inclui o órfão',
     r.logs.some((l) => /enviadas: 2/.test(l)), r.logs.join(' | '));
}
console.log('');

/* ============================================================
   2. Corrida com o cartão da tela Hoje
   ============================================================ */
console.log('2. ela envia pela mão enquanto o robô roda');
{
  // Durante o envio de H1, ela toca "enviar" no cartão e H2 é marcado.
  const r = roda([
    linha({ id: 'H1', hora: '10:30' }),
    linha({ id: 'H2', hora: '11:00' })
  ], PACS, {
    onEnvio(agenda, n) {
      if (n === 1) agenda.rows[1][K.C_AGENDA.CONFIRM] = '02/12 11:58';
    }
  });
  ok('o robô NÃO manda segunda mensagem para quem ela já avisou',
     r.enviados.length === 1 && r.enviados[0].nome === 'Ana',
     r.enviados.map((e) => e.nome).join(', '));
  ok('a marca dela é preservada', r.agenda.confirmDe('H2') === '02/12 11:58');
  ok('o log conta o que foi ignorado',
     r.logs.some((l) => /1 já não precisavam/.test(l)), r.logs.join(' | '));
}

console.log('');
console.log('2b. a consulta é cancelada durante a rodada');
{
  const r = roda([
    linha({ id: 'H1', hora: '10:30' }),
    linha({ id: 'H2', hora: '11:00' })
  ], PACS, {
    onEnvio(agenda, n) {
      if (n === 1) agenda.rows[1][K.C_AGENDA.STATUS] = 'Cancelado';
    }
  });
  ok('cancelada no meio da rodada não recebe mensagem', r.enviados.length === 1);
  ok('e não ganha marca de enviado', r.agenda.confirmDe('H2') === '');
}
console.log('');

/* ============================================================
   3. O que já funcionava continua
   ============================================================ */
console.log('3. o resto do comportamento');
{
  let r = roda([linha({ id: 'H1', hora: '10:30' })], PACS);
  ok('consulta dentro da janela recebe', r.enviados.length === 1);
  ok('a marca é a hora do envio, no formato dd/MM HH:mm',
     r.agenda.confirmDe('H1') === '02/12 12:00', r.agenda.confirmDe('H1'));
  ok('o telefone vai normalizado com o país',
     r.enviados[0].fone === '5511911111111', r.enviados[0].fone);
  ok('a mensagem leva só o primeiro nome', r.enviados[0].nome === 'Ana');

  // Telefone do cadastro atual, não da cópia congelada na agenda.
  r = roda([linha({ id: 'H1', hora: '10:30', tel: '' })],
           [linhaPac('PAC-H1', 'Ana Primeira', '(11) 95555-4444')]);
  ok('telefone vem do cadastro atual', /5511955554444/.test(r.enviados[0].fone),
     r.enviados[0].fone);

  r = roda([linha({ id: 'H1', hora: '10:30', tel: '' })],
           [linhaPac('PAC-H1', 'Ana Primeira', '')]);
  ok('sem telefone: não envia e marca "sem telefone"',
     r.enviados.length === 0 && r.agenda.confirmDe('H1') === 'sem telefone');

  r = roda([linha({ id: 'H1', hora: '10:30' })], PACS,
           { respostas: [{ ok: false, error: 'HTTP 500' }] });
  ok('falha de envio fica como "erro: ..." e volta para a fila',
     r.agenda.confirmDe('H1') === 'erro: HTTP 500');

  r = roda([linha({ id: 'H1', data: '2026-12-04', hora: '10:00' })], PACS);
  ok('consulta fora da janela (depois de amanhã) não recebe', r.enviados.length === 0);

  r = roda([linha({ id: 'H1', data: '2026-12-02', hora: '11:00' })], PACS);
  ok('consulta que já passou não recebe', r.enviados.length === 0);

  r = roda([linha({ id: 'H1', hora: '10:30', status: 'Atendido' }),
            linha({ id: 'H2', hora: '11:00', status: 'Cancelado' }),
            linha({ id: 'H3', hora: '11:30', confirm: '01/12 10:00' })], PACS);
  ok('atendido, cancelado e já enviado ficam de fora', r.enviados.length === 0);

  r = roda([linha({ id: 'H1', hora: '10:30' })], PACS, { cfg: { whatsapp_ativo: 'não' } });
  ok('whatsapp_ativo = não: não faz nada', r.enviados.length === 0);

  r = roda([linha({ id: 'H1', hora: '10:30' })], PACS, { waConfigured: false });
  ok('sem token configurado: não faz nada e avisa no log',
     r.enviados.length === 0 && r.logs.some((l) => /não configurado/.test(l)));

  r = roda([], PACS);
  ok('agenda vazia não quebra', r.enviados.length === 0);

  // Linha sem ID: não há como gravar com segurança, então é ignorada.
  const semId = linha({ id: 'H1', hora: '10:30' });
  semId[K.C_AGENDA.ID] = '';
  r = roda([semId], PACS);
  ok('linha sem ID é ignorada em vez de gravada pela posição',
     r.enviados.length === 0);

  // Os dois caminhos ligados ao mesmo tempo: avisa, mas funciona.
  r = roda([linha({ id: 'H1', hora: '10:30' })], PACS,
           { cfg: { lembrete_preparado: 'sim' } });
  ok('cartão e robô ligados juntos: avisa no log para desligar o cartão',
     r.logs.some((l) => /lembrete_preparado = não/.test(l)), r.logs.join(' | '));
  ok('e o robô continua mandando', r.enviados.length === 1);
}
console.log('');

/* ============================================================
   4. Nenhuma gravação pela posição sobrou no código
   ============================================================ */
console.log('4. o código não grava mais pela posição');
{
  const fn = extrai(gs, 'enviarConfirmacoes');
  ok('não existe mais getRange(i + 2, ...)', fn.indexOf('i + 2') === -1);
  ok('a linha da gravação vem de findRowById_ ou linhaAgendaPorId_',
     /findRowById_\(sheet, id, C_AGENDA\.ID\)/.test(fn) &&
     /linhaAgendaPorId_\(sheet, id\)/.test(fn));
  ok('grava na coluna pelo índice C_AGENDA.CONFIRM',
     fn.indexOf('C_AGENDA.CONFIRM + 1') > -1);
  const posicoes = fn.match(/getRange\(([^,]+),/g) || [];
  ok('todo getRange de gravação usa variável de linha achada pelo ID',
     posicoes.every((g) => /getRange\((2|semTel|depois|antes\.row)/.test(g)),
     posicoes.join(' '));
}
console.log('');

console.log(falhas ? '>>> ' + falhas + ' FALHA(S)' : '>>> TODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
