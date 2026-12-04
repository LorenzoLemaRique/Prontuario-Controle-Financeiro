#!/bin/sh
# Roda todas as suítes e a checagem de sintaxe dos quatro arquivos de código.
# Uso (Git Bash):  sh "_verificacao/rodar-tudo.sh"
# O node do Windows não entende /c/...: por isso os caminhos C:/ abaixo.
NODE="/c/Program Files/nodejs/node"
BASE="C:/Users/loren/Desktop/Projeto Automação/Beatriz Baldassari - Dentista [2026]"
P="$BASE/Prontuário + Atendimento"; F="$BASE/Controle Financeiro Consultorio"
V="$BASE/_verificacao"
TMPD=$(mktemp -d)
falhou=0

roda() {
  nome="$1"; shift
  if out=$("$NODE" "$@" 2>&1); then
    echo "PASSA  $nome  ($(echo "$out" | grep -c '^  ok') ok)"
  else
    falhou=1
    echo "FALHA  $nome"; echo "$out" | grep -E 'FALHA|Error' | head -20
  fi
}

roda verify3            "$V/verify3.js" "$P"
roda testes             "$V/testes.js" "$P" "$F"
roda testes-correcoes   "$V/testes-correcoes.js" "$P" "$F"
roda testes-horario     "$V/testes-horario.js" "$P"
roda testes-lembretes   "$V/testes-lembretes.js" "$P"
roda testes-revisao2    "$V/testes-revisao2.js" "$P"
roda testes-revisao3    "$V/testes-revisao3.js" "$P" "$F"
roda testes-robo        "$V/testes-robo.js" "$P"
roda verify-manual      "$V/verify-pagina.js" "$V/paginas/manual-prontuario.html"
roda verify-proposta    "$V/verify-pagina.js" "$V/paginas/proposta-prontuario.html"
roda verify-instalacao  "$V/verify-instalacao.js" "$V/paginas/instalacao" "$P" "$F"

# Sintaxe: o .gs é JavaScript; o JavaScript.html perde a 1a e a última linha
# (<script> e </script>).
for app in "$P" "$F"; do
  tag=$(basename "$app" | tr -cd 'A-Za-z')
  cp "$app/Code.gs" "$TMPD/$tag-Code.js"
  roda "sintaxe $tag/Code.gs" --check "$TMPD/$tag-Code.js"
  sed '1d;$d' "$app/JavaScript.html" > "$TMPD/$tag-JavaScript.js"
  roda "sintaxe $tag/JavaScript.html" --check "$TMPD/$tag-JavaScript.js"
done
rm -rf "$TMPD"
exit $falhou
