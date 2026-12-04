# Estado do projeto — Prontuário Duo Vitta

Documento de passagem. Escrito para um Claude sem contexto desta conversa,
para continuar exatamente daqui. Última atualização: 4 de dezembro de 2026
(ajustes pós-teste: WhatsApp abre aba nova, obs expandível no histórico,
integração com Google Calendar — seções 4, 6, 7 e 10).
**Nunca leu este documento antes? Seção 0.**

---

## 0. Comece por aqui

Se você é um Claude novo nesta pasta, leia esta seção inteira antes de agir.
Ela diz onde o projeto está hoje; o resto do documento diz por quê.

**O que é.** Dois web apps em Google Apps Script para o consultório de uma
dentista: prontuário com fotos e odontograma, e controle de receitas e
despesas. O Lorenzo desenvolve, a Beatriz é a cliente. Tudo em português.

**Onde está o trabalho.** Esta pasta é a árvore de um repositório **privado**:
`github.com/LorenzoLemaRique/Prontuario-Controle-Financeiro`. Fechar tarefa
inclui `commit` e `push` (seção 9). Privado é decisão, não acidente (seção 5).

**O que está pronto.** Os dois apps, inteiros, revisados três vezes, com os
achados das três revisões corrigidos. As 11 suítes de verificação passam
(`sh "_verificacao/rodar-tudo.sh"`), e os 4 arquivos de código compilam.

**O que NÃO está pronto, e é o fato mais importante deste documento:**

> **Nada neste projeto nunca foi executado no Apps Script.** Nenhuma linha.
> Toda a verificação é estática ou em dublês, rodando em Node. O Lorenzo sabe
> disso e valoriza a honestidade sobre isso — não suavize.

**O próximo passo é dele, não seu.** O Lorenzo vai instalar os dois apps na
**conta Google dele** e rodar o roteiro de 48 itens
(`PRIMEIRO TESTE.md`, ou a página `claude.ai/artifact/ND8vbdYBvtDa82WU5FP6QD`).
É a primeira vez que o código roda. **Enquanto ele não voltar com o resultado,
não há tarefa de código em aberto.** Se ele voltar com falhas, trate cada uma
como achado novo: reproduza no código atual antes de corrigir.

Depois disso: vídeo chamada com a Beatriz para instalar na conta dela
(roteiro em `claude.ai/artifact/1Z4nLYR3m7Gt19ZtuXbDcj`, código com botão de
copiar em `claude.ai/artifact/TvAzoYWFAudMk9wrS5xK6x`). Ordem completa na
seção 8.

**Quatro regras que não se negociam** (as outras estão na seção 9):

1. **Nunca fale com a Beatriz diretamente.** Tudo passa pelo Lorenzo.
2. **Só corrija depois do "Sim" dele.** Achado vira relatório, não vira commit.
3. **O financeiro na conta dela se ATUALIZA, nunca se reinstala.** Reinstalar
   cria uma segunda planilha e o histórico financeiro dela fica de fora
   (seção 10).
4. **O WhatsApp sai desligado na entrega** — `lembrete_preparado` nasce `não`.
   Não "conserte" isso (seção 7).

**Uma coisa deliberadamente pela metade:** a seção 9 do manual da Beatriz
descreve o lembrete de WhatsApp, que a instalação dela não vai ter. Ficou
assim de propósito, esperando a decisão dele depois do teste. Não mexa sem o
"Sim" (seção 8, "Bloqueado de propósito").

---

## 1. Quem é quem

- **Lorenzo** é o usuário desta sessão. Ele desenvolve. Fala português.
- **Beatriz Baldassari** é a cliente, dentista. Ela não é técnica. Nunca
  interaja com ela diretamente: tudo passa pelo Lorenzo.
- **"Gi"** aparece na conversa: foi para quem o Lorenzo fez o app original de
  gastos da casa, que virou base do financeiro.
- O consultório onde ela atende se chama **Duo Vitta Odontologia**
  (duovittaodontologia.com.br). Daí vêm as cores e as fontes dos apps.

O pedido original veio num áudio de WhatsApp
(`Prontuário + Atendimento/WhatsApp Ptt 2026-11-25 at 20.21.45.ogg`), que o
Lorenzo transcreveu na conversa. **Não é possível ouvir áudio**, e a máquina
não tem ffmpeg nem whisper. Se precisar do conteúdo, peça a transcrição.

Ela pediu três coisas: prontuário por paciente (com fotos e caneta do iPad),
agenda com confirmação por WhatsApp 24h antes, e planilha de receitas e
despesas. E avisou que já tentou muitos programas e não se adaptou a nenhum,
por estética, por dificuldade de visualizar e por informação demais na tela.
**Isso é requisito, não desabafo:** telas enxutas, poucas opções por vez.

---

## 2. Arquitetura, e por que ela é essa

**Google Apps Script + Google Sheets, dentro da conta Google dela.** Dois apps
separados que compartilham dados pela planilha. Custo zero, sem servidor.

Houve uma recomendação inicial de Next.js + Supabase que foi **descartada**
depois de descobrir que o financeiro já existia em Apps Script. Não volte
atrás nessa decisão sem motivo novo: o Apps Script ganhou porque tem gatilho
de horário nativo (o robô do lembrete roda de graça), porque a planilha já
era a base do financeiro, e porque não tem mensalidade de infraestrutura.

Limites aceitos conscientemente: não funciona offline, cada salvamento leva
1 a 2 segundos, as fotos consomem os 15 GB grátis do Drive, e não há
assinatura digital ICP-Brasil.

### Decisão: dois apps, não um

- `Controle Financeiro Consultorio/` — receitas e despesas. **Já existia**,
  feito pelo Lorenzo antes desta conversa. Continua funcionando igual.
- `Prontuário + Atendimento/` — prontuário, agenda e lembrete. **Construído
  nesta conversa.**

Fundir os dois foi considerado e rejeitado: obrigaria a reescrever o que já
funciona, e acrescentaria navegação — justo a reclamação dela sobre os outros
programas. Dois ícones no iPad, dois contextos de uso (prontuário no
atendimento, financeiro no fim do dia).

### O encaixe entre eles

O prontuário grava a receita direto na aba `Lançamentos` da planilha do
financeiro, no mesmo formato de 9 colunas que o app de lá usa, inclusive o ID
com prefixo `L` (sem isso, o botão de excluir do painel do financeiro não acha
a linha). **O app financeiro não precisou de nenhuma alteração para isso.**

Funcionou porque as subcategorias de receita que já existiam no financeiro
(`Code.gs:38-40` de lá) são exatamente a lista de procedimentos de dentista.
Coincidência aproveitada, não planejada.

Mapeamento: Categoria = origem do paciente · Subcategoria = procedimento ·
Descrição = nome do paciente.

---

## 3. A regra de negócio mais importante: regime de caixa

**Decisão do Lorenzo, confirmada explicitamente:** "O que importa é a receita
contabilizada na conta dela."

| Origem do paciente | Vira receita no financeiro? | Por quê |
|---|---|---|
| Consultório próprio | **Sim**, ao salvar o atendimento | o paciente paga direto a ela |
| Consultório da tia | **Não.** Fica só no prontuário | o dinheiro chega no pagamento semanal da tia |
| Parceria Smile (SouSmile) | **Não.** Fica só no prontuário | o dinheiro chega no depósito mensal da Smile |

Para tia e Smile, ela lança o **depósito** no financeiro quando cair na conta.
Se o prontuário também lançasse cada atendimento, o mesmo dinheiro seria
contado duas vezes e o lucro do mês sairia errado.

Implementado na aba `Config`, chave `origens_lancam_receita` (valor inicial
`Consultório próprio`, várias separadas por `|`). A função é
`origensLancam_()` em `Code.gs`. Ela pode mudar sem mexer em código.

A tela de atendimento avisa qual é o caso antes de salvar
(`renderLancaHint()` no `JavaScript.html`).

---

## 4. O que está construído

### `Prontuário + Atendimento/` — 6 arquivos

| Arquivo | Conteúdo |
|---|---|
| `Code.gs` | backend: 6 abas, fotos no Drive, export PDF, lembrete preparado e robô do WhatsApp — **os dois construídos e os dois desligados na entrega** (seção 7) |
| `Index.html` | 6 telas |
| `Stylesheet.html` | paleta Duo Vitta, tema claro e escuro |
| `JavaScript.html` | odontograma, canvas da caneta, compressão de foto no aparelho |
| `Logo.html` | copiado do financeiro |
| `COMO_INSTALAR.md` | **guia para o Lorenzo instalar**, técnico, 11 passos |

**Planilha `Prontuário — Duo Vitta`**, criada pelo `setup()`, com as abas:
`Pacientes`, `Procedimentos`, `Fotos`, `Agenda`, `Preços`, `Config`.

**API entre cliente e servidor** (14 funções, todas verificadas nos dois
sentidos): `getBootstrap`, `getFicha`, `getAgenda`, `getMiniaturas`,
`savePaciente`, `saveAtendimento`, `deleteAtendimento`, `addFoto`,
`deleteFoto`, `saveAgendamento`, `deleteAgendamento`, `exportProntuario`,
`getLembretes`, `marcarLembrete`.

A lista fica declarada também em `_verificacao/verify3.js` (`const API`): uma
função nova no servidor sem entrar lá faz o verificador acusar, de propósito.

**Chaves da aba `Config`:** `origens_lancam_receita`, `antecedencia_horas`,
`forma_padrao`, `whatsapp_ativo`, `lembrete_preparado` (**nasce `não`** desde
03/12), `lembrete_texto` (o texto da mensagem, com `{nome}`, `{data}`, `{hora}`
e `{procedimento}`), `calendar_ativo` (**nasce `sim`** desde 04/12) e
`calendar_duracao` (60 minutos, duração dos eventos no Google Calendar).

**Funções só para rodar no editor do Apps Script:** `setup`, `ligarFinanceiro`,
`configurarWhatsApp`, `instalarRobo`, `desinstalarRobo`, `enviarConfirmacoes`,
`testarWhatsApp`, `setStatusAgenda`.

**Telas:** abas Hoje (agenda) e Pacientes; e dentro delas Ficha, Atendimento e
cadastro de paciente. Odontograma FDI clicável (32 permanentes, 20 decíduos,
abre em Criança sozinho se o paciente tem menos de 13 anos). Rabisco à mão com
pressão da Apple Pencil. Fotos Antes/Depois/Registro.

### `Controle Financeiro Consultorio/` — alterado

Duas mudanças, só no `Code.gs` (os quatro HTML continuam iguais):
- `nextRow_`, usado pelo `addEntry`: corrige o estouro da linha 1000;
- `getSpreadsheet_` nunca cria planilha quando há ID salvo
  (`abrirPlanilhaSalva_`, terceira revisão, seção 6).

**Precisa ser republicado** na conta dela: colar o `Code.gs` novo no projeto
que já existe → salvar → Gerenciar implantações → Nova versão.

### Documentos

| O quê | Onde |
|---|---|
| Guia de instalação (para o Lorenzo) | `Prontuário + Atendimento/COMO_INSTALAR.md` |
| Roteiro do primeiro teste (para o Lorenzo) | `Prontuário + Atendimento/PRIMEIRO TESTE.md` |
| **Instalar os dois apps** (21 passos, botão de copiar por arquivo, e a conferência de que a receita atravessa) | artifact `https://claude.ai/artifact/L5R8WC1KxEDRBW2J7HsDCQ` |
| — só o prontuário (anterior, substituída pela de cima) | artifact `https://claude.ai/artifact/1HaDbpfTeFcfF8JtxeSTnB` |
| — só o financeiro (idem) | artifact `https://claude.ai/artifact/KbPLcfBGgJXXmeCDRtrLH6` |
| **Atualizar o financeiro** na conta dela (sem reinstalar) | artifact `https://claude.ai/artifact/2tnzeZU7EXueKNKEhhgzWz` |
| **Guia do Prontuário** — o `COMO_INSTALAR.md` em página, 10 seções, índice, os 5 arquivos com botão de copiar em dois lugares (instalar e atualizar) | artifact `https://claude.ai/artifact/TvAzoYWFAudMk9wrS5xK6x` |
| **Primeiro Teste** — o `PRIMEIRO TESTE.md` em página, 48 itens de marcar, progresso salvo no navegador, botão ✗ por item e filtro "Só falhas" | artifact `https://claude.ai/artifact/ND8vbdYBvtDa82WU5FP6QD` |
| **Roteiro da Chamada** — o que falar na vídeo chamada com ela, minuto a minuto | artifact `https://claude.ai/artifact/1Z4nLYR3m7Gt19ZtuXbDcj` |
| Proposta (para a Beatriz aprovar) | artifact `https://claude.ai/artifact/9CeVbA1RKeVEuCDEv9qfh4` |
| Manual de uso (para a Beatriz consultar) | artifact `https://claude.ai/artifact/UbQK3yC72k7k4qvKFVnaij` (v2) |
| Esses dois como HTML autônomo | `Documentos para a Beatriz/` |
| Fonte das páginas | `_verificacao/paginas/` (fragmentos) e `_verificacao/paginas/instalacao/` |

As páginas de instalação carregam os `.gs` e `.html` como arquivos publicados
ao lado delas e os buscam por `fetch`, em vez de embutidos. **Mexeu no código?
Elas servem a cópia do dia em que foram publicadas** — republique passando a
`url` e os `files` de novo, senão a instalação usa código velho.

**Três páginas servem o código do prontuário com botão de copiar:** a
unificada, a só do prontuário e o guia novo. Mudança no código exige republicar
as três. O `verify-instalacao.js` acusa "N linhas" velho, mas **não** sabe se
alguém republicou. Vale decidir com o Lorenzo se as duas antigas ainda fazem
sentido depois do guia.

Republicadas em 29/11 (versão 2 das três), com o código da terceira revisão.
O guia novo saiu em 03/12. Os sha256 dos arquivos servidos foram conferidos
contra os locais em cada publicação.

Como republicar:
- **Fonte das páginas:** `_verificacao/paginas/instalacao/`, com as sete:
  `instalar-os-dois.html`, `instalar-financeiro.html`,
  `instalar-prontuario.html`, `atualizar-financeiro.html`,
  `guia-prontuario.html`, `primeiro-teste.html` e `roteiro-chamada.html`.
  Antes ficavam só no scratchpad e se perderam. Foram recuperadas das versões
  publicadas; agora **salve a fonte aí antes de publicar**.
- `primeiro-teste.html` e `roteiro-chamada.html` **não servem código** e por
  isso ficam fora do `verify-instalacao.js`, de propósito e comentado lá.
- Copie as páginas e o código para uma pasta no scratchpad, porque a `root`
  tem que estar dentro dos diretórios permitidos. Estrutura:
  `inst/instalar-*.html` mais `inst/src/financeiro/*` e `inst/src/prontuario/*`.
- Caminhos servidos: na unificada, `src/financeiro/<arq>` e
  `src/prontuario/<arq>`; nas separadas e no guia, `src/<arq>`.
- `contentType` tem de ser exatamente `text/plain`. Com `; charset=utf-8`, o
  artifact recusa.
- Mande só os arquivos que mudaram. Os que ficam de fora são mantidos.
- Atualize o "N linhas" de cada botão. `verify-instalacao.js` confere isso.
- Antes de publicar, a ferramenta exige ler a URL sem `path`.

**Todos os artifacts nascem privados.** Para a Beatriz ver a proposta e o
manual, o Lorenzo precisa usar o menu Compartilhar de cada página; não há como
fazer isso por ferramenta. As páginas de instalação, o guia, o roteiro da
chamada e a do primeiro teste são dele e **não** devem ser compartilhadas: têm
código e linguagem técnica.

A pasta `Documentos para a Beatriz/` tem os HTML que abrem sozinhos (com
doctype, charset e viewport), gerados por `_verificacao/exportar.js` a partir
dos fragmentos. Os fragmentos **não** abrem direto no navegador: o claude.ai
monta o esqueleto na publicação.

---

## 5. Como verificar o trabalho

### O projeto agora está no GitHub

**`https://github.com/LorenzoLemaRique/Prontuario-Controle-Financeiro`**, e o
repositório é **PRIVADO**. Desde 04/12 a pasta é um repositório git de verdade,
com os 46 arquivos (o áudio do pedido original incluído).

Três coisas decididas na hora de subir, que não devem ser desfeitas sem o
Lorenzo:

- **Privado, não público.** O repositório nasceu público e foi **trocado para
  privado antes do primeiro push**, porque a pasta tem o nome completo da
  Beatriz, a marca Duo Vitta com o domínio real, a proposta com valores, o
  áudio da voz dela e as anotações francas sobre ela deste documento. A regra
  dele, dita em 29/11: *"não queria que ela tivesse acesso ao código e nenhuma
  outra pessoa"*. Público → privado não desfaz clone nem indexação; se algum
  dia for para abrir, tire primeiro o que identifica a cliente.
- **Commits com o e-mail oculto do GitHub**
  (`LorenzoLemaRique@users.noreply.github.com`, configurado só neste
  repositório). O git global dele usa o e-mail do trabalho, que não tem nada a
  ver com um projeto pessoal.
- **`.gitattributes` com `* text=auto eol=lf`**, para o repositório guardar LF
  mesmo trabalhando no Windows, e o `.ogg` marcado como binário.

Não há segredo no repositório — foi conferido: nenhum token, nenhum e-mail, e
os telefones no código são todos de exemplo. O token do WhatsApp mora nas
propriedades do script, por desenho.

Comandos do dia a dia:

```bash
git add -A && git commit -m "..." && git push
```

### Nada nunca rodou no Apps Script

**Nada nunca foi executado no Apps Script.** Não há como fazer isso daqui.
Toda a verificação é estática ou em dublês. Seja honesto sobre isso com o
Lorenzo; ele valoriza isso e já foi informado várias vezes.

A máquina tem **node** (`/c/Program Files/nodejs/node`) e **python**. Não tem
ffmpeg nem whisper.

⚠️ **O node no Windows não entende caminho `/c/...` do MSYS.** Passe
`C:/Users/...` nos argumentos, senão dá `ENOENT` com `c:\c\Users\...`.

As suítes estão em `_verificacao/` (foram copiadas do scratchpad, que é
temporário). **Rodar todas de uma vez** (suítes e sintaxe):

```bash
sh "_verificacao/rodar-tudo.sh"     # sai com 1 se qualquer uma falhar
```

Ou uma a uma:

```bash
BASE="C:/Users/loren/Desktop/Projeto Automação/Beatriz Baldassari - Dentista [2026]"
P="$BASE/Prontuário + Atendimento"; F="$BASE/Controle Financeiro Consultorio"
V="$BASE/_verificacao"

node "$V/verify3.js" "$P"                    # ligações: ids, API, selectors, CSS
node "$V/testes.js" "$P" "$F"                # colunas do financeiro, dinheiro, telefone, FDI
node "$V/testes-correcoes.js" "$P" "$F"      # as correções da revisão
node "$V/testes-horario.js" "$P"             # cadastro no formulário de horário
node "$V/testes-lembretes.js" "$P"           # o cartão de lembretes da tela Hoje
node "$V/testes-revisao2.js" "$P"            # as correções da segunda revisão
node "$V/testes-robo.js" "$P"                # o robô do WhatsApp (desligado, mas grava)
node "$V/testes-revisao3.js" "$P" "$F"       # terceira revisão: planilha do financeiro, Página1
node "$V/verify-pagina.js" "$V/paginas/manual-prontuario.html"
node "$V/verify-pagina.js" "$V/paginas/proposta-prontuario.html"
node "$V/verify-instalacao.js" "$V/paginas/instalacao" "$P" "$F"   # linhas anunciadas = arquivos
```

Sintaxe (o `.gs` é JavaScript):

```bash
node --check <copia do Code.gs com extensao .js>
# JavaScript.html: tire a primeira e a ultima linha (<script> e </script>) antes
```

**Estado em 04/12/2026: as 11 verificações passam (10, 50, 52, 66, 87, 87, 25,
38, 19, 20, 33 ok) e os 4 arquivos de código (os dois `Code.gs` e os dois
`JavaScript.html`) compilam.**

Exportar os HTML de novo depois de mexer nas páginas:

```bash
node "$V/exportar.js" "$V/paginas/manual-prontuario.html" "$BASE/Documentos para a Beatriz/Manual de Uso.html"
```

### Aviso sobre os verificadores

Vários "erros" encontrados durante a conversa eram dos próprios verificadores,
não do código. Antes de mexer no app por causa de uma falha, confirme que o
teste está certo. Os tropeços já corrigidos, para não repetir:

- heredoc do bash comendo `\\b` e virando caractere de backspace;
- lookahead negativo depois de `[\w$]+` fazendo backtracking e inventando
  nomes truncados (`bac` de `back`);
- varrer `.alguma(` no JS pegando métodos de array de dentro dos callbacks
  como se fossem chamadas de backend;
- regex com indentação fixa para recortar bloco `@media` (use contagem de
  chaves);
- aceitar `!` no nome da tag e passar a contar `<!-- -->` como tag;
- procurar a palavra `preventDefault` no JS para provar que o clique não
  cancela a navegação — e casar com o comentário que dizia "sem
  preventDefault". Procure a chamada (`\.preventDefault\(`), não a palavra;
- de novo o mesmo erro, na segunda revisão: conferir com `indexOf` que
  `conferirDia()` vem antes de `state.boot.hoje` — e achar `state.boot.hoje`
  no comentário logo acima da chamada. **Regra geral, que valeu duas vezes:
  teste de texto procura a linha de código inteira, nunca uma palavra solta,
  porque os comentários deste projeto citam o código que explicam.**

---

## 6. Revisão já feita, e o que ela corrigiu

O Lorenzo pediu uma revisão do trabalho e mandou corrigir tudo. Está feito.
Não precisa refazer. O que foi corrigido:

1. **Abas estouravam na linha 1000.** `getRange` fora do tamanho da aba lança
   erro. Criado `nextRow_`, que cresce a aba de 500 em 500 copiando a
   formatação. Aplicado nos **dois** apps.
2. **Fotos provavelmente não apareceriam no iPad.** O `<img>` apontava para
   `drive.google.com/thumbnail`, e o Safari não manda o cookie do Google para
   outro domínio dentro do iframe do Apps Script. Agora a miniatura (320px) é
   gerada no aparelho no upload e servida pelo próprio script como data URL,
   via `getMiniaturas()`, com cache de 6h.
3. **Regime de caixa** (seção 3 acima).
4. **Valor errado em silêncio.** Trocar de procedimento mantinha o preço
   anterior. Agora o valor da tabela acompanha a troca; valor digitado por ela
   nunca é sobrescrito (`state.atend.valorAuto`).
5. **Lembrete podia sair 1h antes.** Rodava uma vez por dia às 10h com janela
   de 24h, então a consulta das 11h de amanhã caía fora. Agora o gatilho é
   `everyHours(1)` e a antecedência fica entre 23h e 24h.
6. **Telefone congelado.** O robô lia a cópia feita ao marcar. Agora lê o
   cadastro atual. `sem telefone` e `erro:` voltam para a fila.
7. **"Confirmado" era mentira.** A coluna guarda a hora do envio, não resposta
   do paciente. Trocado para "lembrete enviado".
8. **Fusos.** O `setup()` confere os três (projeto, planilha do prontuário,
   planilha do financeiro), acerta o do prontuário e avisa no log.
9. **Menores:** voltar de um atendimento aberto pela agenda ia para a ficha de
   outro paciente; o rabisco se perdia ao fechar a seção; o guia errava sobre
   quando as permissões são pedidas.

Depois da revisão, mais uma melhoria pedida e entregue: **cadastrar paciente
novo dentro do formulário de horário**, em vez de mandar ela para a aba
Pacientes. Trocou também o `<datalist>` (irregular no Safari do iPad) por uma
lista de sugestões própria.

### Segunda revisão (28/11, Opus 5.5), e o que ela corrigiu

Feita lendo o código inteiro. Os três bugs de servidor abaixo foram
**reproduzidos no código antigo** antes de corrigir, com os mesmos dublês dos
testes. A suíte `testes-revisao2.js` cobre os quatro.

1. **Uma falha passageira trocava a planilha por uma vazia.** O
   `getSpreadsheet_()` caía no fluxo de criação quando `openById` dava erro, e
   gravava o ID novo por cima. Agora, com ID salvo, ele tenta duas vezes
   (`abrirPlanilhaSalva_`) e, se não abrir, mostra erro — nunca cria nada.
   Planilha apagada de vez se resolve à mão (ver seção 10).
2. **Salvar de novo depois de um erro duplicava atendimento e receita.** O ID
   do atendimento agora nasce no aparelho (`novoIdAtendimento()`, ao abrir a
   tela) e é o mesmo em toda tentativa; o servidor confere se a linha já
   existe e devolve o que estava gravado (`respostaJaGravado_`). Roda sob
   `LockService`.
3. **Página aberta de um dia para o outro ficava no dia velho** — data do
   atendimento de ontem, cartão de lembretes sem as consultas de amanhã.
   `conferirDia()` roda em `visibilitychange`, `pageshow`, na aba Hoje e ao
   abrir o atendimento; se o dia virou, recarrega agenda e lembretes.
6. **Erro no financeiro impedia o atendimento de ser salvo.** O atendimento
   agora é gravado antes da receita; erro na receita vira `erroFinanceiro` na
   resposta e a tela manda lançar à mão. Se só o vínculo `LANC_ID` falhar, a
   resposta diz que a receita entrou — mandar lançar à mão criaria duplicata.

Achados da mesma revisão que **ficaram para depois** estão na seção 8.

### Terceira revisão (29/11, Opus 5.5), e o que ela corrigiu

O relatório foi entregue e o Lorenzo mandou corrigir. Os dois bugs de código
foram **reproduzidos no código antigo** antes da correção, com 12 falhas na
suíte nova e 3 na seção nova de lembretes.

1. **Financeiro: uma falha passageira trocava a planilha por uma vazia.** Era
   o mesmo bug nº 1 da segunda revisão, agora no `getSpreadsheet_` do app que
   guarda o histórico financeiro dela. Quando o `openById` falhava, o código
   caía em `create(...)` e gravava o ID novo por cima. Num projeto vinculado,
   trocava pela planilha vinculada. Agora o app usa `abrirPlanilhaSalva_`,
   cópia da do prontuário: tenta duas vezes e, se não abrir, mostra "Não
   consegui abrir a planilha agora…" sem criar nada. Sem ID salvo, o
   comportamento é o de antes (vinculada ou nova). Testes em
   `testes-revisao3.js`, seção 1. O guia do financeiro ganhou como recuperar
   uma planilha apagada de vez.
2. **"Lembrete pendente" aparecia em linha errada.** Bastava o lembrete
   preparado estar ligado, e naquela data ele nascia ligado (desde 03/12 nasce
   desligado, seção 7). Por isso o rótulo saía em
   horário atendido, cancelado, de ontem e de semana que vem. Agora a decisão
   fica em `lembretePendente(h)` no `JavaScript.html`:
   - com o robô ligado, conta todo horário futuro e marcado, porque o robô
     manda sozinho;
   - só com o preparado, vale a lista do cartão (`state.lembretes`), sem os
     já tocados;
   - cancelado ou atendido nunca conta.
   Recarregar os lembretes redesenha a agenda. Testes em
   `testes-lembretes.js`, seção 9. O manual não mudou: a frase "quem ainda
   não recebeu aparece como lembrete pendente" fica na lista sobre o cartão,
   e a regra agora é a do cartão.
3. **A página de instalação unificada pulava o salvar.** No atalho "já tenho
   o financeiro", o texto dizia "passo 3 e direto para o passo 8". Agora diz
   "passo 3, salve (passo 5), nova versão (passo 8), depois siga do 10".
4. **Aba de fábrica "Página1".** Conta em pt-BR provavelmente cria
   `Página1`, e a limpeza só conhecia `Sheet1` e `Planilha1`. Os dois apps
   agora incluem `Página1`. Continua apagando só aba vazia e que não seja a
   única, então é seguro mesmo que esse nome não apareça. **Ainda não foi
   confirmado** qual nome o Google usa: o `PRIMEIRO TESTE.md`, Parte 0, manda
   anotar se sobrar alguma aba.

### O que foi feito em 03/12 (sem revisão nova)

Nenhuma revisão nova. O dia foi a decisão da seção 7 e a documentação dela.

1. **`lembrete_preparado` passa a nascer `não`** no `SEED_CONFIG`, com o
   comentário da própria aba `Config` explicando por que e como ligar. O
   `testes-lembretes.js` ganhou a asserção que prova que nasce desligado.
2. **`PRIMEIRO TESTE.md`** (277 linhas): passo 4 novo na Parte 0 (ligar o
   lembrete na instalação de teste), o aviso do DDD, as notas do teste com o
   número dele mesmo, a seção 2.3 "envie de verdade", a nota de limpeza e uma
   tabela nova, "O que decidir depois do teste".
3. **`COMO_INSTALAR.md`** (461 linhas): a seção do WhatsApp virou "dois
   caminhos, e os dois desligados na entrega"; a instrução de mostrar/esconder
   foi invertida; duas linhas velhas corrigidas (a que dizia "que vem ligado",
   e o passo 11, que citava só o `nextRow_` no financeiro e agora cita também
   o `abrirPlanilhaSalva_` e o aviso de nunca reinstalar).
4. **Quatro páginas novas** (seção 4): `Roteiro da Chamada`,
   `Guia do Prontuário`, `Primeiro Teste` e, de 29/11,
   `Atualizar o Financeiro`.
5. **`verify-instalacao.js`** passou a conferir o guia novo (33 ok, com as 10
   linhas de arquivo dele), e `rodar-tudo.sh` roda as 11 suítes mais o
   `node --check` dos 4 arquivos de código.

### Ajustes pós-teste (04/12, após o primeiro teste na conta do Lorenzo)

O Lorenzo rodou o primeiro teste e pediu três ajustes:

1. **Link do WhatsApp abre aba nova.** O `<a>` do cartão de lembretes usava
   `target="_top"`, que saía do iframe mas navegava a mesma aba — perdia o app.
   Agora é `target="_blank"`: abre aba nova e ela volta ao app. O teste em
   `testes-lembretes.js` foi atualizado.
2. **Observações expandem no histórico.** A obs do atendimento antes aparecia
   comprimida na mesma linha do meta. Agora a linha mostra "obs" como indicador
   e o toque expande/recolhe o texto completo (`lrow-obs`, toggle por
   `obs-open`). CSS novo em `Stylesheet.html`.
3. **Integração com Google Calendar.** Cada agendamento marcado cria um evento
   no Google Calendar da conta dela; editar atualiza, cancelar ou apagar remove.
   - Nova coluna `Calendar Event ID` no fim de `H_AGENDA` (índice 10, não mexe
     nos anteriores).
   - Novas chaves na aba `Config`: `calendar_ativo` (nasce `sim`) e
     `calendar_duracao` (60 minutos).
   - Funções: `criarEventoCalendar_`, `atualizarEventoCalendar_`,
     `removerEventoCalendar_`, todas com `try/catch` que loga e segue — falha
     no Calendar nunca impede o agendamento.
   - Hooks em `saveAgendamento` (cria ou atualiza), `setStatusAgenda` (remove
     ao cancelar), `deleteAgendamento` (remove ao apagar).
   - **Adiciona o escopo `calendar`** na tela de autorização. O título do
     evento é "Nome — Procedimento", a duração vem da config.
   - Para desligar: `calendar_ativo = não` na aba `Config`.

As páginas de instalação (`instalar-os-dois.html`, `instalar-prontuario.html`,
`guia-prontuario.html`) tiveram os "N linhas" atualizados para 1930/893/2037.
**Precisam ser republicadas** para servir o código novo.

---

## 7. O WhatsApp: decidido para a entrega, aberto para depois

### A decisão de 03/12: entregar sem o lembrete

O Lorenzo falou com a Beatriz e combinou **instalar tudo na conta Google dela,
numa vídeo chamada**. E decidiu entregar **tudo menos a mensagem de WhatsApp**.

Não é corte de escopo nem código removido: **o `lembrete_preparado` passou a
nascer `não`** no `SEED_CONFIG`. O cartão de lembretes continua construído e
testado; simplesmente não aparece na tela Hoje dela. Ligar depois é **trocar
um valor na aba `Config` e recarregar o app** — sem reinstalar, sem republicar,
sem colar código. A `getConfig_` lê a aba a cada chamada, sem cache, e é por
isso que funciona assim.

Por que desligado: ele quer **testar o WhatsApp com o próprio número antes**,
e o cartão na mão dela sem esse teste é um link que pode abrir o WhatsApp com
o texto errado na frente de um paciente.

Consequência prática, e o motivo de a `Config` ser por planilha: a instalação
de teste dele e a dela podem ter o **mesmo `Code.gs` e comportamento
diferente**. Não é bug; é o desenho.

⚠️ **A permissão do Google aparece de qualquer jeito.** O Google deriva os
escopos de OAuth lendo o código, não a configuração. Como o `Code.gs` tem
`UrlFetchApp.fetch` (linha 1670) e `ScriptApp.newTrigger` (linha 1475), a tela
de autorização vai pedir "conectar a um serviço externo" e "executar quando
você não estiver presente" **mesmo com tudo desligado**. Ela vai ler isso na
frente dele, na chamada. O `Roteiro da Chamada` tem a frase pronta para
explicar antes de ela ver. Não tente "resolver" apagando essas chamadas: elas
são o caminho automático inteiro.

### Correção de rota que já aconteceu

A primeira afirmação na conversa foi que o número usado na API não pode mais
ser usado no app do WhatsApp. **Isso está desatualizado.** Existe a
**coexistência** da Meta: o mesmo número funciona no WhatsApp Business e na
API ao mesmo tempo.

Mas pesquisando a fundo: a coexistência **não é self-service**. A Meta aprova
cada fornecedor manualmente (na 360dialog está em beta aberto), então o
caminho prático é entrar por um parceiro (360dialog, Zenvia, Wati), que cobra
mensalidade. E **não foi possível confirmar a disponibilidade no Brasil** na
documentação oficial — só em blogs de fornecedores brasileiros.

Custo por mensagem no Brasil: as fontes divergem entre R$ 0,04 e R$ 0,38.
Não foi possível confirmar. Qualquer número dito à Beatriz deve vir como faixa.

### Os quatro caminhos, e a recomendação

| Caminho | Número | Automático | Custo | Resposta do paciente |
|---|---|---|---|---|
| **Lembrete preparado** ← recomendado | o dela | ela toca enviar | zero | ela vê normal |
| Coexistência via fornecedor | o dela | sim | mensalidade + mensagens | ela vê normal |
| Chip novo + Cloud API | novo | sim | chip + mensagens | ninguém vê |
| API não oficial | o dela | sim | quase zero | ela vê normal |

A última foi recomendada **contra**: viola os termos da Meta e o risco é o
número do consultório ser banido.

**O "lembrete preparado" foi a recomendação, a proposta o oferece desde 28/11,
e desde 28/11 ele está CONSTRUÍDO — mas desligado na entrega desde 03/12.** De manhã o app mostra na tela
Hoje quem tem consulta amanhã, com a mensagem pronta num link `wa.me`. Ela
toca, o WhatsApp abre com o texto preenchido, ela aperta enviar. Zero custo,
número dela, zero risco de banimento — e resolve a resposta do paciente, que
no caminho automático com template iria para um webhook que o app não lê.

**Isso não dispensa a resposta dela à pergunta 1.** Hoje a entrega vai com os
dois desligados. Se ela escolher o preparado, é `lembrete_preparado = sim` na
aba `Config`; se escolher um dos automáticos, o trabalho é configurar a Meta e
deixar o preparado em `não`.

O `<base target="_top">` já está no `Index.html`, o que faz o link `wa.me`
abrir fora do iframe. Funciona melhor no celular, onde o WhatsApp está
instalado.

### O que existe hoje no código

**Os dois caminhos construídos, e os dois desligados na entrega.**

O **preparado**: `listLembretes_()` monta a lista e o link, `getLembretes()`
a entrega ao cliente, `marcarLembrete(id, enviado)` grava a hora na coluna
`Confirmação enviada`, e `renderLembretes()` desenha o cartão. A lista já vem
no `getBootstrap`, para a abertura não custar duas idas ao servidor.

Três coisas desse código que parecem erro e não são:

- **A janela não é a do robô.** O robô roda de hora em hora, e 24h justas
  pegam cada consulta entre 23 e 24h antes. Ela abre o app uma vez por dia:
  com a janela justa, às 8h da manhã a consulta das 10h de amanhã ainda não
  teria entrado. Então aqui a janela vai **de agora até o fim de amanhã**.
  Há teste que prova a diferença nos dois sentidos.
- **"Enviado" é uma aposta.** O app sabe que ela tocou no link, não que ela
  apertou enviar dentro do WhatsApp. Por isso a marcação é otimista (ela já
  está saindo da tela, não pode esperar 2 segundos) e existe **desfazer**.
- **O botão é um `<a>`, não um `<button>`.** Dentro do iframe do Apps Script o
  Safari bloqueia janela aberta por script, mas respeita o toque num link.
  Não troque por `window.open`, e não ponha `preventDefault` nesse clique.

O caminho **automático pela Cloud API da Meta**, pronto e **desligado**.
Para ligar: `configurarWhatsApp(token, phoneNumberId, template)`,
`instalarRobo()`, e `whatsapp_ativo = sim` na aba `Config`. Há também
`testarWhatsApp('11999998888')`. Sem configurar, `enviarConfirmacoes()` não
faz nada e nada quebra.

Os dois leem e gravam a **mesma coluna** `Confirmação enviada` e a mesma
`precisaLembrete_()`, então o paciente nunca recebe dois lembretes. Mas ligar
o automático sem desligar o preparado deixa o cartão pedindo um toque que o
robô vai dar sozinho na hora seguinte.

O template sugerido no guia diz "responda esta mensagem". **Se ela escolher o
chip novo, esse texto está errado** — ninguém veria a resposta. Precisa pedir
para o paciente chamar no número do consultório.

---

## 8. Próximos passos, em ordem

### Esperando a Beatriz — mas já não bloqueia a entrega

A proposta tem três perguntas para ela, com um botão que copia a resposta.
**Desde 03/12 nenhuma delas trava a instalação:** a entrega vai sem o
lembrete, e a resposta da pergunta 1 virou um valor na aba `Config` para
depois (seção 7).

1. **Por qual número os lembretes saem?** Reescrita em 28/11, a pedido do
   Lorenzo. A pergunta 1 agora oferece as **três** opções, com o lembrete
   preparado em primeiro lugar, ocupando a linha inteira da grade (classe
   `.opt.destaque`) e marcado "Minha recomendação". Para a página não se
   contradizer, a seção do WhatsApp também mudou: custo, momento do envio,
   resposta do paciente e aprovação da Meta agora distinguem o caminho
   recomendado dos automáticos. **Falta a resposta dela** — e agora ela pode
   responder depois de já estar usando o app, o que é melhor: ela vai ter
   sentido na prática quanto o lembrete importa.
2. **Dentição mista.** Criança de 6 a 12 anos tem molar permanente junto com
   dente de leite, e hoje a vista Criança mostra só os 20 decíduos. Alternar
   entre Adulto e Criança resolve (a seleção é mantida), mas mostrar as duas
   juntas é mais completo. Decisão clínica, dela.
3. **Preços de cada procedimento.** Não bloqueia nada: os 9 procedimentos já
   vieram da modelagem do financeiro, e os valores ela edita na aba `Preços`.

### Achados da segunda revisão — todos corrigidos, com resíduos anotados

- ~~Homônimos no formulário de horário~~ — **corrigido em 28/11** (o bug foi
  reproduzido no código antigo antes). O app só escolhe sozinho quando há um
  único paciente com o nome; com dois ou mais, lista todos com telefone, idade
  e origem (`detalheHomonimo`) e espera o toque. A escolha automática vem com
  o atalho "+ Cadastrar outra pessoa com este nome", porque quem chama no
  WhatsApp pode ser um homônimo novo — e sem ele o app escolheria o antigo.
  Testes em `testes-horario.js`, seção 2b. **Resíduo:** a agenda, o cartão de
  lembretes e a lista de Pacientes ainda mostram só o nome; dois homônimos no
  mesmo dia aparecem iguais na agenda.
- ~~PDF de homônimo vai para a lixeira~~ — **corrigido em 28/11** (reproduzido
  no código antigo antes). O arquivo agora é `prontuario-<nome> (<ID>).pdf`,
  como a pasta de fotos; reexportar substitui só o PDF do próprio paciente.
  Testes em `testes-revisao2.js`, seção 5. Paciente renomeado deixa o PDF com
  o nome antigo na pasta (é dele mesmo, nada se perde).
- ~~Robô grava a marca pela posição da linha~~ — **corrigido em 28/11**
  (reproduzido no código antigo antes: uma consulta da semana seguinte ficou
  marcada como "lembrete enviado" sem receber nada, e nunca receberia). Toda
  gravação acha a linha pelo ID (`linhaAgendaPorId_`, `findRowById_`), e o
  estado é reconferido na linha de agora antes de cada envio — o que também
  evita segunda mensagem quando ela acabou de enviar pelo cartão da tela Hoje,
  ou quando a consulta foi cancelada no meio da rodada. Sem `LockService` de
  propósito: a rodada leva segundos e travaria o app na mão dela. Testes em
  `testes-robo.js`. **Resíduo:** se ela tocar "enviar" no cartão no mesmo
  segundo em que o robô está enviando para o mesmo paciente, saem as duas
  mensagens. A janela é a duração de uma chamada HTTP, e o jeito certo de
  fechá-la é desligar um dos dois caminhos, como o guia manda.
- ~~Menores~~ — **os quatro corrigidos em 28/11** (todos reproduzidos no
  código antigo antes; testes em `testes-revisao2.js`, seção 7, e no
  `testes.js` para o valor):
  - **Miniaturas acima de 60 fotos.** O cliente manda em lotes de 40, um
    depois do outro (`buscarMiniaturas`); o corte no servidor
    (`MINIATURAS_POR_CHAMADA`) passou a ser rede de segurança. Lote que falha
    não leva os outros, e trocar de ficha no meio para a fila.
  - **Horário preso em "Atendido".** A aba `Procedimentos` ganhou a coluna
    `Horário ID` **no fim** (`C_PROC.AGENDA_ID`, índice 12 — acrescentar no
    fim não mexe em nenhum índice anterior). Apagar o atendimento devolve o
    horário a "Marcado", mas só se ele estiver "Atendido": horário cancelado
    depois fica cancelado.
  - **`ensureStructure_` em toda chamada.** Memo por planilha dentro da
    execução (`estruturaConferida_`) e uma leitura só de `getSheets()` em vez
    de um `getSheetByName` por aba. Continua consertando aba que falte, porque
    o memo morre com a execução.
  - **Valor que não é número.** `parseMoney` devolve `NaN` em vez de 0, e a
    tela avisa ("Use só números, como 350 ou 350,50") e devolve o foco ao
    campo. Campo em branco continua valendo zero de verdade, e `R$` sem dígito
    nenhum conta como branco.

### O plano combinado em 03/12, em ordem

4. **Primeiro teste, na conta do PRÓPRIO Lorenzo** — não na dela. Página:
   `Primeiro Teste` (artifact `ND8vbdYBvtDa82WU5FP6QD`), fonte em
   `PRIMEIRO TESTE.md`. Instala os dois apps na conta dele, roda os testes no
   computador (regime de caixa, encaixe com o financeiro, homônimos, cartão de
   lembretes, duplicata) e depois os do iPad (foto, caneta, wa.me). Uns 40
   minutos. **Nada do projeto foi executado no Apps Script até aqui**, e este é
   o momento em que isso muda: trate cada falha como achado novo. Guardar essa
   instalação depois vale a pena — vira o lugar de testar mudança futura sem
   tocar nos dados dela.
   - **Parte 0, passo 4:** na instalação DELE, ligar `lembrete_preparado = sim`
     na aba `Config`. Sem isso a Parte 1.5 inteira (o cartão) parece quebrada,
     porque agora o padrão é desligado.
   - **O teste do WhatsApp é com o número dele mesmo**, cadastrado como
     paciente. Ele toca o link e confere o texto que chega no próprio WhatsApp.
5. **Vídeo chamada com a Beatriz, instalando na conta dela.** Roteiro pronto:
   artifact `1Z4nLYR3m7Gt19ZtuXbDcj`. O código vem do `Guia do Prontuário`
   (artifact `TvAzoYWFAudMk9wrS5xK6x`), com botão de copiar por arquivo. Só
   depois do passo 4. Entra **sem** o lembrete (seção 7), e com a frase das
   permissões pronta antes de ela ver a tela de autorização.
6. **Testar a foto no iPad dela**, na mesma chamada. É o maior risco técnico
   em aberto e o único que não dá para verificar daqui. Suba uma foto, confira
   a miniatura na grade, feche e reabra a ficha e confira de novo.
7. **Atualizar o app financeiro** da conta dela com o `Code.gs` novo (647
   linhas). Página pronta: artifact `2tnzeZU7EXueKNKEhhgzWz`. **Atualiza-se o
   projeto que já existe; nunca se reinstala** — o motivo está na seção 10.
8. **Compartilhar os artifacts** com ela (menu Compartilhar de cada um): a
   proposta e o manual. As páginas de instalação e o roteiro são dele.
9. **Fechar o manual dela** (seção 9 do manual) — **de propósito ainda não
   feito**, ver abaixo.
10. **Decidir sobre as páginas antigas de instalação** (só financeiro, só
    prontuário, e a unificada agora que existe o guia). Todas continuam no ar
    e atualizadas, e cada mudança de código custa republicar todas. Só apague
    com confirmação do Lorenzo.

### Bloqueado de propósito: a seção 9 do manual dela

O manual (artifact `UbQK3yC72k7k4qvKFVnaij`) tem uma **seção 9 inteira sobre
o lembrete no WhatsApp**, escrita em 28/11, quando ele ia ligado. Com a decisão
de 03/12, ela descreve um recurso que a instalação dela não vai ter.

**Não foi mexida, e isso foi combinado.** Se o teste do passo 4 der certo e ele
decidir entregar o lembrete ligado, a seção fica como está e dá zero trabalho.
Se decidir manter desligado, aí se tira. Fazer agora é apagar para repor.

Se for para tirar, o que precisa acontecer (em
`_verificacao/paginas/manual-prontuario.html`):
- tirar a entrada 9 do índice;
- tirar a `<section id="lembrete">`;
- corrigir a referência cruzada perto da linha 318, que aponta para ela;
- renumerar as seções 10 a 13 → 9 a 12;
- reexportar `Documentos para a Beatriz/Manual de Uso.html` com o
  `_verificacao/exportar.js`;
- republicar o artifact passando a `url`;
- rodar `verify-pagina.js` no manual: ele confere índice contra seções.

### Se o lembrete preparado for aprovado

8. ~~Construir o cartão de lembretes na tela Hoje.~~ **Feito em 28/11**, antes
   da aprovação, a pedido do Lorenzo. O `COMO_INSTALAR.md` acompanhou.
9. ~~Atualizar a seção 9 do manual da Beatriz.~~ **Feita em 28/11** — e agora
   **pendente de novo em sentido contrário**, porque a entrega vai sem o
   lembrete (ver "Bloqueado de propósito", acima). A seção
   descreve o lembrete preparado com passo a passo e a tela do cartão. Junto
   foram corrigidos: a entrada 9 do índice ("ainda desligado" → "um toque por
   dia"), uma linha na seção 2 avisando do quadro dourado acima do dia, e duas
   perguntas frequentes que diziam que o lembrete tinha custo por mensagem e
   que era "envio programado por horário". `Manual de Uso.html` reexportado e
   artifact republicado (versão 2). Duas classes de CSS novas na página:
   `.s-card.aviso` e `.s-env`.
10. ~~Reescrever a pergunta 1 da proposta e reexportar os dois HTML.~~
    **Feito em 28/11**, antes da aprovação e de propósito: era o que
    desbloqueava a resposta dela. Só o `Proposta.html` foi reexportado; o
    manual não mudou (continua descrevendo o caminho automático, item 9).

---

## 9. Convenções a respeitar

**Fechar tarefa é commitar e dar push.** Autorizado pelo Lorenzo em 04/12, de
forma permanente: "tudo que fizemos tem que atualizar no git e na pasta local".
Commit por tarefa concluída (não por arquivo tocado), mensagem em português
dizendo o que mudou e por quê, `push` direto na `main`. Branch e pull request
só se ele pedir. Isso **não** dispensa o "Sim" dele antes de mudar código: o
commit vem depois da mudança aprovada, nunca no lugar da aprovação. Página de
artifact republicada conta como trabalho, e a fonte dela
(`_verificacao/paginas/`) entra no mesmo commit. Este documento atualizado é
parte do fechamento, não um extra.

**Código.** Os dois apps seguem o mesmo estilo: ES5 (`var`, `function`), sem
framework, comentários em português explicando **por quê**, não o quê.
Funções privadas do `Code.gs` terminam com `_`. IDs têm prefixo por tipo:
`P` paciente, `A` atendimento, `F` foto, `H` horário, `L` lançamento do
financeiro.

**Nada de hard-code que ela deveria controlar.** Procedimentos, preços,
categorias, origens que lançam receita, antecedência do lembrete: tudo em abas
de planilha que ela edita sozinha. Mantenha esse princípio.

**Identidade visual.** Ouro `#AC7730` (claro) / `#D9A85C` (escuro), creme
`#FBF8F1`/`#FDFBF6`, tinta `#303030`, fontes Lustria (títulos) e DM Sans
(resto), tema claro e escuro acompanhando o aparelho. A área de rabisco é
clara nos dois temas de propósito: o PNG salvo tem fundo branco, então a tela
precisa combinar com o arquivo.

**As páginas para a Beatriz não usam o logo nem o nome Duo Vitta.** É marca
real e as páginas circulam fora do app. Cores e fontes, sim; marca, não.

**Linguagem.** Com o Lorenzo: direto, técnico, sem suavizar problemas. Para a
Beatriz: sem jargão, e o app chama as coisas pelo nome que ela usa. O manual
evita "robô" quando pode, porque dá impressão de IA — e **não há IA nenhuma em
nenhuma parte deste sistema**, o que já foi perguntado e respondido.

---

## 10. Armadilhas conhecidas

- **Apps Script roda num iframe** em `googleusercontent.com`. Cookie de
  terceiro não vai, então imagem privada do Drive não carrega por URL. Foi o
  problema nº 2 da revisão.
- **Sem service worker**, logo sem offline. Não prometa.
- **`google.script.run` só aceita tipos simples.** Imagem vai como data URL.
  Comprima no cliente: uma foto de 4MB viraria 5,5MB em base64.
- **Abas nascem com 1000 linhas.** Sempre grave por `nextRow_`.
- **Coluna ID é como o app acha a linha** ao excluir. Nunca reordene `HEADERS`
  sem ajustar os índices `C_*`.
- **Procedimento renomeado** divide o histórico em dois nomes e os totais param
  de fechar. O nome tem que continuar igual à subcategoria do financeiro.
- **Hora na planilha:** `"10:00"` como texto vira horário de 1899 se a coluna
  não estiver formatada como texto. É por isso que `nextRow_` copia a
  formatação da última linha.
- **Apagar atendimento apaga a receita** no financeiro. É de propósito, e o app
  avisa antes. O caminho inverso não existe.
- **Artifact publica fragmento, não arquivo completo.** Para enviar por
  e-mail, passe pelo `exportar.js`.
- **`getSpreadsheet_()` nunca cria planilha quando há ID salvo.** Se a
  planilha do prontuário for apagada de vez, o app passa a mostrar "não
  consegui abrir a planilha". A saída é apagar a propriedade `SPREADSHEET_ID`
  em Configurações do projeto → Propriedades do script; a próxima chamada cria
  uma nova. Não "conserte" isso voltando a criar no `catch`: era o bug nº 1 da
  segunda revisão.
- **O `getSpreadsheet_()` do financeiro também nunca cria planilha quando há
  ID salvo** (desde a terceira revisão). A recuperação de planilha apagada é
  a mesma do item de cima, no projeto do financeiro.
- **O `getSpreadsheet_()` do FINANCEIRO não procura a planilha pelo nome.**
  Ele usa o ID salvo nas propriedades do script, ou a planilha vinculada, ou
  **cria uma nova**. Num projeto novo não há ID salvo — então rodar `setup()`
  num projeto novo, numa conta que **já tem** o financeiro, cria uma **segunda**
  `Consultório — Receitas e Despesas` e o histórico fica de fora. Pior: o
  prontuário acha a planilha do financeiro **pelo nome**
  (`findFinanceSpreadsheet_`), e com duas iguais pode gravar na vazia.
  Na conta da Beatriz, o financeiro se **atualiza** (colar o `Code.gs` novo no
  projeto existente → Gerenciar implantações → Nova versão), nunca se
  reinstala. As duas páginas de instalação dizem isso; a do financeiro tem um
  bloco só para esse caso.
- **Telefone sem DDD não gera link, e parece bug.** O `normalizePhone_` só
  aceita 10 ou 11 dígitos (aí ele põe o `55`) ou 12 e 13 começando com `55`.
  Qualquer outra coisa volta `''`. Um telefone cadastrado como `99999-9999`,
  sem DDD, **entra no cartão de lembretes sem botão de enviar** (de propósito:
  esconder seria pior) e o robô marca `sem telefone` na coluna
  `Confirmação enviada`. Isso vai acontecer no teste do passo 4 se o Lorenzo
  cadastrar o próprio número sem DDD. Não é erro do cartão.
- **A tela de permissão do Google não obedece à `Config`.** Os escopos saem da
  leitura do código: `UrlFetchApp.fetch` e `ScriptApp.newTrigger` fazem o
  Google pedir "conectar a um serviço externo" e "executar quando você não
  estiver presente" mesmo com o WhatsApp todo desligado. Detalhe e a frase
  para explicar: seção 7.
- **Três páginas servem o mesmo código do prontuário.** Mudou o código? As
  três precisam ser republicadas. O `verify-instalacao.js` acusa o "N linhas"
  velho, mas não tem como saber se alguém republicou.
- **O ID do atendimento vem do aparelho.** `state.atend.id` nasce em
  `abrirAtendimento` e não muda entre tentativas; é ele que impede a
  duplicata. Não gere um ID novo no tratador de falha.
- **Google Calendar adiciona escopo OAuth.** O `CalendarApp.getDefaultCalendar()`
  faz o Google pedir "Ver, editar, compartilhar e excluir permanentemente todos
  os calendários" na tela de autorização, mesmo que `calendar_ativo` esteja
  `não`. É o mesmo caso do WhatsApp (o Google lê o código, não a config).
  Desligar na config não remove a permissão — para remover, tire as chamadas
  ao `CalendarApp` do código.
- **Evento órfão no Calendar.** Se o evento for apagado diretamente no Calendar
  (não pelo app), o app guarda o ID velho e as chamadas de atualizar/remover
  silenciosamente não fazem nada. Não é problema: o agendamento no app continua
  funcionando, e um novo evento será criado se ela remarcar.
