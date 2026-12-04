/**
 * Confere as três páginas de instalação contra o código do projeto:
 * o número de linhas e o começo anunciados em cada botão de copiar têm de
 * bater com o arquivo que a página serve.
 *
 * Uso: node verify-instalacao.js "<pasta das páginas>" "<prontuário>" "<financeiro>"
 *
 * As páginas servem uma CÓPIA do código, publicada ao lado delas. Este teste
 * confere a página contra o código local; depois de republicar, confira os
 * sha256 da listagem de arquivos do artifact contra os arquivos locais.
 */
const fs = require('fs');
const path = require('path');
const [DIR, PRONT, FIN] = process.argv.slice(2);
let falhas = 0;

const paginas = {
  'instalar-os-dois.html': { 'fin/': FIN, 'pro/': PRONT },
  'instalar-financeiro.html': { '': FIN },
  'instalar-prontuario.html': { '': PRONT },
  // Página da atualização do financeiro na conta dela (29/11).
  'atualizar-financeiro.html': { '': FIN },
  // Guia técnico do prontuário (03/12). Serve os 5 arquivos em DOIS lugares:
  // instalação e "atualizar o app depois" — por isso 10 linhas de arquivo.
  'guia-prontuario.html': { '': PRONT }
};
// primeiro-teste.html e roteiro-chamada.html não servem código, então não
// entram aqui: não têm botão de copiar para conferir.

for (const [pag, mapa] of Object.entries(paginas)) {
  const html = fs.readFileSync(path.join(DIR, pag), 'utf8');
  const re = /data-arq="([^"]+)">\s*<div class="arq-nome">[^<]*<\/div>\s*<div class="arq-meta">(\d+) linhas · começa com <b>([^<]+)<\/b>/g;
  let m, n = 0;
  while ((m = re.exec(html))) {
    n++;
    const chave = m[1];
    const pref = Object.keys(mapa).find((p) => p && chave.startsWith(p)) || '';
    const txt = fs.readFileSync(path.join(mapa[pref], chave.slice(pref.length)), 'utf8');
    const linhas = txt.split('\n').length - (txt.endsWith('\n') ? 1 : 0);
    const inicio = m[3].replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    const okL = linhas === Number(m[2]);
    const okI = txt.startsWith(inicio);
    if (!okL || !okI) falhas++;
    console.log((okL && okI ? '  ok   ' : '  FALHA') + ` ${pag} ${chave}: anuncia ${m[2]}, tem ${linhas}` +
                (okI ? '' : ' (começo errado)'));
  }
  if (!n) { falhas++; console.log('  FALHA ' + pag + ': nenhum botão de arquivo encontrado'); }
}

// Achado 3 da terceira revisão: o atalho da conta que já tem o financeiro
// não pode pular o salvar (passo 5).
const dois = fs.readFileSync(path.join(DIR, 'instalar-os-dois.html'), 'utf8');
const okAtalho = !/direto para o passo 8/.test(dois) &&
                 /\(passo 3\), <strong>salve<\/strong> \(passo 5\)/.test(dois);
if (!okAtalho) falhas++;
console.log((okAtalho ? '  ok   ' : '  FALHA') + ' o atalho "já tenho o financeiro" passa pelo salvar');

console.log(falhas ? '>>> ' + falhas + ' FALHA(S)' : '>>> TODOS OS TESTES PASSARAM');
process.exit(falhas ? 1 : 0);
