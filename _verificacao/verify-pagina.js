/** Confere uma página de artifact: âncoras, tags, tokens e o contrato. */
const fs = require('fs');
const s = fs.readFileSync(process.argv[2], 'utf8');

let falhas = 0;
function ok(nome, cond, extra) {
  console.log((cond ? '  ok   ' : '  FALHA') + ' ' + nome + (extra ? ' — ' + extra : ''));
  if (!cond) falhas++;
}

const hrefs = [...s.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
const ids = [...s.matchAll(/<section id="([^"]+)"/g)].map((m) => m[1]);

console.log('Âncoras (' + hrefs.length + ' links, ' + ids.length + ' seções)');
const quebrados = hrefs.filter((h) => !ids.includes(h));
ok('todo link do índice tem seção', quebrados.length === 0, quebrados.join(', '));
const fora = ids.filter((i) => !hrefs.includes(i));
ok('toda seção está no índice', fora.length === 0, fora.join(', '));
const RESERVADOS = ['settings', 'sidebar', 'customize', 'upgrade', 'downloads'];
ok('nenhum nome reservado pelo claude.ai',
   !hrefs.some((h) => RESERVADOS.includes(h) || h.indexOf('comment-') === 0));

console.log('');
console.log('Marcação');
const VOID = new Set(['meta', 'link', 'br', 'hr', 'img', 'input', 'source', 'area',
                      'base', 'col', 'embed', 'param', 'track', 'wbr']);
const pilha = [];
let erro = null;
for (const m of s.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
  const t = m[2].toLowerCase();
  if (VOID.has(t) || m[4]) continue;
  if (m[1]) {
    const topo = pilha.pop();
    if (topo !== t) { erro = '</' + t + '> fechou <' + topo + '>'; break; }
  } else pilha.push(t);
}
ok('tags balanceadas', !erro && pilha.length === 0,
   erro || (pilha.length ? 'abertas: ' + pilha.join(', ') : ''));

console.log('');
console.log('Contrato da página');
ok('tem <title>', /<title>[^<]+<\/title>/.test(s));
ok('sem <html>/<head>/<body> próprios', !/<(html|head|body)[\s>]/i.test(s));
ok('meta viewport-fit-sides', s.indexOf('name="claude:viewport-fit-sides"') > -1);
ok('gutter esquerdo com max()',
   s.indexOf('padding-left: max(16px, env(safe-area-inset-left, 0px))') > -1);
ok('gutter direito com max()',
   s.indexOf('padding-right: max(16px, env(safe-area-inset-right, 0px))') > -1);
ok('body tem fundo de token', /body \{[\s\S]*?background: var\(--page\)/.test(s));
ok('tema escuro por prefers-color-scheme',
   /@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\)/.test(s));
ok('tema escuro por data-theme', /:root\[data-theme="dark"\] \{/.test(s));
ok('color-scheme: dark nos dois blocos',
   (s.match(/color-scheme: dark;/g) || []).length === 2);

// Tokens definidos no :root base (4 espaços de indentação)
const def = [...s.matchAll(/^ {4}--([\w-]+):/gm)].map((m) => m[1]);
const usados = [...new Set([...s.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1]))];
const semDef = usados.filter((t) => def.indexOf(t) === -1);
ok('todo token usado é definido no :root base', semDef.length === 0, semDef.join(', '));

/**
 * Recorta o bloco que começa no texto dado, contando chaves. Regex com
 * indentação fixa erra: dentro de @media o fecho tem recuo diferente.
 */
function blocoTokens(inicio) {
  const i = s.indexOf(inicio);
  if (i < 0) return null;
  let j = s.indexOf('{', i), prof = 0;
  for (; j < s.length; j++) {
    if (s[j] === '{') prof++;
    else if (s[j] === '}' && --prof === 0) break;
  }
  return [...s.slice(i, j + 1).matchAll(/--([\w-]+):/g)].map((x) => x[1]);
}
const escuro1 = blocoTokens('@media (prefers-color-scheme: dark)');
const escuro2 = blocoTokens(':root[data-theme="dark"]');
ok('os dois blocos escuros foram encontrados', !!escuro1 && !!escuro2,
   'media=' + (escuro1 ? escuro1.length : 'nao achei') +
   ' data-theme=' + (escuro2 ? escuro2.length : 'nao achei'));
ok('bloco escuro (media) só redefine',
   escuro1.every((t) => def.indexOf(t) > -1), escuro1.filter((t) => def.indexOf(t) === -1).join(', '));
ok('bloco escuro (data-theme) só redefine',
   escuro2.every((t) => def.indexOf(t) > -1), escuro2.filter((t) => def.indexOf(t) === -1).join(', '));
ok('os dois blocos escuros definem os mesmos tokens',
   escuro1.slice().sort().join() === escuro2.slice().sort().join());

ok('nenhum recurso externo fora do Google Fonts',
   [...s.matchAll(/https?:\/\/([^\/"']+)/g)]
     .map((m) => m[1])
     .every((h) => h === 'fonts.googleapis.com' || h === 'fonts.gstatic.com'));

const temScript = s.indexOf('<script') > -1;
console.log('  nota  ' + (temScript ? 'tem script' : 'página estática, sem script'));
if (temScript) {
  const js = s.slice(s.lastIndexOf('<script>') + 8, s.lastIndexOf('</script>'));
  let bom = true;
  try { new Function(js); } catch (e) { bom = false; erro = e.message; }
  ok('script compila', bom, bom ? '' : erro);
}

console.log('');
console.log(falhas === 0 ? '>>> PAGINA OK' : '>>> ' + falhas + ' PENDENCIA(S)');
process.exit(falhas === 0 ? 0 : 1);
