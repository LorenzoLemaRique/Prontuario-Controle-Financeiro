/**
 * Transforma a página do artifact num arquivo HTML que abre sozinho.
 *
 * O claude.ai envolve a página num esqueleto na hora de publicar: doctype,
 * <html>, <head> com charset e viewport, e um reset curto. O arquivo cru não
 * tem isso — sem charset os acentos saem trocados, sem viewport o celular
 * abre tudo reduzido, e sem doctype o navegador entra em modo de compatibi-
 * lidade. Aqui esse esqueleto é escrito no próprio arquivo.
 */
const fs = require('fs');

const origem = process.argv[2];
const destino = process.argv[3];
const src = fs.readFileSync(origem, 'utf8');

const corte = src.indexOf('</style>');
if (corte < 0) throw new Error('não achei o fim do <style> em ' + origem);

let cabeca = src.slice(0, corte + '</style>'.length);
const corpo = src.slice(corte + '</style>'.length).trim();

// Meta que só vale dentro do artifact: fora dele não significa nada.
cabeca = cabeca.replace(/^\s*<meta name="claude:viewport-fit-sides"[^>]*>\s*$/m, '').trim();

const titulo = (src.match(/<title>([^<]+)<\/title>/) || [])[1] || 'Documento';

/* O mesmo reset que o esqueleto do artifact aplica, para a página se comportar
   igual à publicada: margem zero, imagem que não estoura, [hidden] obedecido e
   o recuo das áreas seguras do celular (a faixa da câmera, a barra de baixo). */
const reset = `  <style>
    :root {
      color-scheme: light;
      padding-top: env(safe-area-inset-top, 0px);
      padding-bottom: env(safe-area-inset-bottom, 0px);
    }
    body { margin: 0; }
    img { max-width: 100%; }
    [hidden] { display: none !important; }
  </style>`;

const saida = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="description" content="${titulo} — Duo Vitta Odontologia">
${reset}
${cabeca.split('\n').map((l) => (l.trim() ? '  ' + l : l)).join('\n')}
</head>
<body>
${corpo}
</body>
</html>
`;

fs.writeFileSync(destino, saida, 'utf8');

/* ---------- confere o que saiu ---------- */
const s = fs.readFileSync(destino, 'utf8');
const problemas = [];

if (!/^<!doctype html>/i.test(s)) problemas.push('sem doctype');
if (s.indexOf('<meta charset="utf-8">') < 0) problemas.push('sem charset');
if (s.indexOf('name="viewport"') < 0) problemas.push('sem viewport');
if ((s.match(/<title>/g) || []).length !== 1) problemas.push('título duplicado ou ausente');
if ((s.match(/<body>/g) || []).length !== 1) problemas.push('body duplicado');
if (s.indexOf('claude:viewport-fit-sides') > -1) problemas.push('meta do artifact ficou');
if (s.indexOf('<style>') < 0) problemas.push('perdeu o CSS');

// Acentos preservados: a página é toda em português.
['ç', 'ã', 'é', 'í', 'ó', 'â'].forEach(function (c) {
  if (s.indexOf(c) < 0) problemas.push('perdeu o caractere "' + c + '"');
});

// Tags balanceadas no arquivo final. Comentários e doctype saem antes da
// contagem: <!-- --> não é tag, e aceitar "!" no nome fazia o comentário
// entrar na pilha e acusar desequilíbrio que não existe.
const VOID = new Set(['meta', 'link', 'br', 'hr', 'img', 'input', 'source', 'area',
                      'base', 'col', 'embed', 'param', 'track', 'wbr']);
const limpo = s.replace(/<!--[\s\S]*?-->/g, '').replace(/<!doctype[^>]*>/i, '');
const pilha = [];
for (const m of limpo.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*?)(\/?)>/g)) {
  const t = m[2].toLowerCase();
  if (VOID.has(t) || m[4]) continue;
  if (m[1]) {
    const topo = pilha.pop();
    if (topo !== t) { problemas.push('</' + t + '> fechou <' + topo + '>'); break; }
  } else pilha.push(t);
}
if (pilha.length) problemas.push('abertas sem fechar: ' + pilha.join(', '));

// O corpo não pode ter sobrado nada antes do conteúdo
const kb = (s.length / 1024).toFixed(0);
console.log((problemas.length ? 'FALHA  ' : 'ok     ') + destino.split(/[\\/]/).pop() +
            '  (' + kb + ' KB, "' + titulo + '")' +
            (problemas.length ? '\n       ' + problemas.join('; ') : ''));
process.exit(problemas.length ? 1 : 0);
