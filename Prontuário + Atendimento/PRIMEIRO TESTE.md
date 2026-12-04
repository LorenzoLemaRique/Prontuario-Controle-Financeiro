# Primeiro teste — roteiro

Para o Lorenzo, antes de instalar na conta da Beatriz. Uns 40 minutos.

**Instale na sua conta Google, não na dela.** Você acha os erros antes de ela
ver, não precisa marcar hora, e ela não leva o susto da tela de permissões. No
fim, vale **guardar** essa instalação: fica um lugar para testar mudança futura
sem tocar nos dados reais dela.

**Nada disto foi executado no Apps Script até hoje.** Toda a verificação até
agora foi estática ou em dublês (9 suítes em `../_verificacao/`). Este roteiro é
a primeira execução de verdade. Trate cada ✗ como achado novo, não como
regressão.

---

## Parte 0 — preparar (10 min)

1. **Instale o financeiro primeiro**, na sua conta, seguindo o
   `COMO_INSTALAR.md` da pasta `Controle Financeiro Consultorio`. Sem ele, o
   prontuário funciona mas não lança receita, e você não testa o encaixe — que
   é a parte mais importante.

   Já use o `Code.gs` novo (com o `nextRow_`).

   Abra a planilha que o `setup` criou: as abas têm de ser `Lançamentos`,
   `Categorias` e `Resumo`, **sem** uma aba vazia de fábrica sobrando
   (`Página1`, `Planilha1` ou `Sheet1`). Se sobrar alguma, anote o nome exato.

2. **Instale o prontuário** seguindo o `COMO_INSTALAR.md` desta pasta, passos 1
   a 8. Dois pontos que erram com mais frequência:

   - **Passo 4, colar no arquivo errado.** Confira a primeira linha de cada um:
     `Index` começa com `<!DOCTYPE html>`, `Stylesheet` e `Logo` com `<style>`,
     `JavaScript` com `<script>`.
   - **Passo 6, o fuso.** Tem que ficar `(GMT-03:00) São Paulo` **antes** de
     rodar o `setup`.

3. No log do `setup`, confira as três linhas:
   - o link da planilha `Prontuário — Duo Vitta`;
   - `Financeiro encontrado e ligado: ...`;
   - `Fusos ok: America/Sao_Paulo.`

   Qualquer **ATENÇÃO** aqui: resolva antes de seguir. É o que faz data de
   atendimento cair no dia errado.

   Na planilha do prontuário, mesma conferência: as seis abas do app e
   nenhuma `Página1`/`Planilha1`/`Sheet1` vazia sobrando.

4. **Ligue o lembrete nesta instalação.** Ele nasce desligado, porque a
   instalação dela vai sem ele até ela decidir o número. Aqui você quer testar:

   - abra a planilha → aba **Config**;
   - na linha `lembrete_preparado`, troque `não` por **`sim`**;
   - recarregue o app.

   Não precisa republicar. A configuração é por planilha, então ligar aqui
   **não liga nada na conta dela**.

5. Abra a URL do app da Web **no computador**. A maior parte do roteiro é mais
   rápida assim.

---

## Parte 1 — no computador (15 min)

### 1.1 Abertura
- [ ] A tela abre na aba **Hoje**, no dia de hoje, com "Nenhum horário neste dia".
- [ ] O logo e as cores aparecem (creme e dourado), não um HTML cru.
      Se saiu cru, o `Stylesheet` foi colado no arquivo errado.
- [ ] O link **planilha** no topo abre a planilha certa.

### 1.2 Paciente e regime de caixa — o teste central
Cadastre **três** pacientes pela aba Pacientes → **Novo paciente**, um de cada
origem, todos com telefone:

| Nome | Origem | Telefone |
|---|---|---|
| Teste Proprio | Consultório próprio | o seu celular |
| Teste Tia | Consultório da tia | o seu celular |
| Teste Smile | Parceria Smile | o seu celular |

⚠️ **Digite o telefone com DDD**, como `(11) 98888-1234`. O app monta o link do
WhatsApp a partir dos dígitos: com DDD ele vira `55` + 11 dígitos. **Sem DDD
são 9 dígitos, o app recusa e mostra "falta o telefone"** no cartão — parece
bug, é a validação funcionando. Número fixo (10 dígitos) também monta link, mas
aí o WhatsApp vai dizer que o número não existe.

Em cada um, **Novo atendimento** → marque um dente → procedimento
**Restauração** → valor 350 → salvar. Depois confira:

- [ ] **Teste Proprio:** o aviso antes de salvar diz "Entra como receita no
      financeiro (Consultório próprio)". Depois de salvar, o toast diz
      `Salvo · R$ 350,00 no financeiro`.
- [ ] **Teste Tia** e **Teste Smile:** o aviso diz que o valor fica registrado
      aqui mas não entra no financeiro, e o toast diz
      `Salvo · valor só no prontuário`.
- [ ] Na planilha do **financeiro**, aba `Lançamentos`: **uma linha só**, a do
      Teste Proprio. Confira as 9 colunas:
      ID começa com `L` · Data de hoje · Mês `2026-11` · Tipo `Receita` ·
      Categoria `Consultório próprio` · Subcategoria `Restauração` ·
      Descrição `Teste Proprio` · Valor 350 · Forma `Pix`.
- [ ] Abra o **app financeiro** e veja se o lançamento aparece no painel dele,
      com categoria e subcategoria reconhecidas (não "sem classificação").

Se as duas últimas passarem, o encaixe entre os dois apps está certo. É o que
mais importa.

### 1.3 Valor e preços
- [ ] Na planilha do prontuário, aba `Preços`, ponha 350 em Restauração e 500 em
      Limpeza. Feche e reabra o app.
- [ ] Novo atendimento: toque **Limpeza** (campo vira 500), depois
      **Restauração** → o campo vira **350**, não fica 500.
- [ ] Digite 420 à mão e troque de procedimento → continua **420**.
- [ ] Digite `abc` no valor e salve → aparece "Não entendi o valor. Use só
      números…" e **não salva**. (Antes isso salvava como R$ 0 em silêncio.)

### 1.4 Homônimos
- [ ] Cadastre um segundo **Teste Proprio**, com outro telefone.
- [ ] Aba Hoje → **Marcar horário** → digite `Teste Proprio`. Devem aparecer
      **os dois**, cada um com o telefone embaixo, e o recado "Há 2 pacientes com
      esse nome". O app **não** deve escolher sozinho.
- [ ] Digite `Teste Tia` (nome único) → escolhe sozinho **e** aparece
      "+ Cadastrar outra pessoa com este nome".

### 1.5 Agenda e cartão de lembretes

Precisa do `lembrete_preparado = sim` do passo 4. Se o quadro não aparecer de
jeito nenhum, é a chave: confira a aba Config antes de procurar outro culpado.

**O horário tem que ser para amanhã.** O quadro mostra de agora até o fim do dia
de amanhã. Consulta de hoje não entra, e isso parece bug quando não é.

**Mandando para você mesmo:** o link abre a conversa com o seu próprio número —
no WhatsApp é a "Mensagem para você mesmo". Normalmente funciona e o texto vem
preenchido. Se o seu WhatsApp recusar conversa consigo mesmo, use um segundo
número que você tenha acesso. De todo jeito, o que este teste prova é que **o
link abre o WhatsApp, o texto está certo, e marcar/desfazer funciona** — isso
não depende de quem recebe.

- [ ] **Marcar horário** para **amanhã**, 10:00, Teste Tia.
- [ ] Volte para Hoje. Acima da navegação de dia deve aparecer o quadro dourado
      **Lembretes para enviar**, com Teste Tia, "amanhã", e o botão **enviar**.
- [ ] Vá para a agenda de amanhã: embaixo de Teste Tia aparece
      **lembrete pendente**. Marque outro horário para **daqui a uma semana** →
      esse **não** mostra "lembrete pendente" (ainda não está no quadro).
      Volte para hoje.
- [ ] Toque **enviar**. No computador abre o `web.whatsapp.com` com a mensagem
      escrita. Confira o texto: tem de trazer o primeiro nome, a data de amanhã
      em dd/mm e `10:00`. Como é para você mesmo, pode enviar de verdade — é
      assim que você vê como a mensagem chega.
- [ ] Volte ao app: a linha agora mostra **desfazer**. Toque em **desfazer** →
      o paciente volta para a fila com o botão enviar.
- [ ] Toque **enviar** de novo e, desta vez, deixe marcado. Na agenda de amanhã,
      embaixo do nome, deve aparecer **lembrete enviado** com a hora.
- [ ] Marque um horário para alguém **sem telefone** (cadastre um 4º paciente sem
      telefone) para amanhã → no quadro aparece "falta o telefone" e o botão
      **ficha**.

### 1.6 Apagar, e o que vai junto
- [ ] Na agenda de amanhã, toque **atender** no Teste Tia, salve o atendimento →
      o horário fica **atendido**.
- [ ] Na ficha, apague esse atendimento (✕ no histórico) → o toast diz
      "O horário voltou para a agenda", e na agenda o botão **atender** volta.
- [ ] Apague o atendimento do **Teste Proprio** (o de 350) → a confirmação avisa
      do valor, e a linha correspondente **sai** da aba `Lançamentos` do
      financeiro.

### 1.7 Salvar duas vezes
- [ ] Abra um atendimento, preencha, e clique **Salvar** duas vezes bem rápido.
      Tem de entrar **um** atendimento e **uma** receita, não dois.

### 1.8 PDF
- [ ] Na ficha, **Exportar PDF** → abre e o arquivo se chama
      `prontuario-<nome> (<ID>).pdf`. Com os dois homônimos, são **dois**
      arquivos diferentes na pasta `Prontuários — PDF`.

---

## Parte 2 — no iPad (10 min)

Adicione o app à Tela de Início (passo 9 do guia). **Esta parte é a que não dá
para verificar de outro jeito.**

### 2.1 Foto — o maior risco em aberto
A correção da miniatura foi feita por conhecimento da plataforma, não por
execução. Se algo falhar em todo o projeto, a chance maior é aqui.

- [ ] Na ficha de um paciente, escolha **Antes** → **Escolher foto** → tire uma
      foto qualquer.
- [ ] A miniatura aparece na grade (não um quadro cinza).
- [ ] **Saia da ficha, volte** → a miniatura aparece de novo.
- [ ] Feche o app por completo, abra e volte na ficha → aparece de novo.
- [ ] Toque na miniatura → abre a foto inteira no Drive, numa aba nova.

Se o quadro ficar cinza: é o problema do cookie de terceiro no Safari dentro do
iframe. Me diga e eu investigo — é o risco técnico nº 1 do projeto.

### 2.2 Caneta
- [ ] No atendimento, toque os dentes com a Apple Pencil: marca em dourado.
- [ ] **Rabiscar à mão**: o traço engrossa quando você aperta.
- [ ] A palma apoiada na tela **não** desenha.
- [ ] **Desfazer traço** e **Apagar tudo** funcionam.
- [ ] Salve e confira que o PNG do rabisco foi para a pasta do paciente no Drive.

### 2.3 Lembrete no aparelho certo
- [ ] No **celular** (onde o WhatsApp está instalado), toque **enviar** no quadro
      de lembretes → o **aplicativo** do WhatsApp abre na conversa, com o texto
      pronto. É o teste que importa: no iPad sem WhatsApp, abre a versão web.
- [ ] **Envie de verdade** para o seu número e olhe como a mensagem chega: é
      exatamente o que o paciente dela vai ler. Se o texto não te agradar, ele
      sai da chave `lembrete_texto` da aba Config e dá para reescrever sem
      mexer em código.
- [ ] Volte ao app: a linha tem de mostrar **desfazer**, não o botão enviar.

### 2.4 Formulário no Safari
- [ ] **Marcar horário** → digitar nome: as sugestões aparecem como botões
      (o `<datalist>` foi trocado por causa do Safari do iPad).
- [ ] Os campos de data e hora abrem o seletor do iOS.
- [ ] Nenhum campo dá zoom automático ao receber o toque.

---

## Parte 3 — a virada do dia

Não dá para apressar: **deixe o app aberto no iPad hoje à noite** e, amanhã de
manhã, sem fechar nem recarregar:

- [ ] O quadro de lembretes mostra as consultas de **amanhã** (não as de ontem).
- [ ] Abrindo um atendimento novo, a data já é a de **hoje**.

É a correção que impede a receita de cair no mês errado no dia 1º.

---

## Parte 4 — limpeza

- [ ] Apague os pacientes de teste pela planilha (aba `Pacientes`) e as linhas de
      teste nas abas `Procedimentos`, `Agenda` e `Fotos`.
- [ ] Apague a linha de teste da aba `Lançamentos` do financeiro, se sobrou.
- [ ] As fotos de teste ficam na lixeira do Drive por 30 dias; esvazie se quiser.

- [ ] O `lembrete_preparado` pode ficar como você quiser **nesta** instalação.
      A dela nasce `não` sozinha, porque isso vem do código — não há risco de
      a sua escolha aqui vazar para lá.

**Guarde a instalação.** Da próxima vez que mexermos no código, é aqui que se
testa antes de chegar perto dos dados dela.

---

## O que decidir depois do teste

O lembrete é a única função que a gente deixou de fora da entrega dela, e a
decisão é sua, com o que você viu funcionando:

| Decisão | O que acontece |
|---|---|
| **Entregar sem**, ligar na semana 2 | É o plano atual. Nada a fazer. A seção 9 do manual dela vira um aviso curto de "existe e será ligado depois". |
| **Entregar com** | Eu troco o seed de volta para `sim`, republico as páginas, e a seção 9 do manual fica como está hoje. |
| **Mudar o texto** da mensagem | Só a chave `lembrete_texto`. Me manda o texto novo e eu ajusto o padrão. |

Me diz qual, e principalmente: **como a mensagem chegou no seu WhatsApp**. É o
único trecho deste projeto que um paciente dela vai ler.

---

## O que anotar para mim

Para cada item que falhar: **o que você fez**, **o que apareceu** e, se houver,
o texto do erro. No Apps Script, **Execuções** (ícone de relógio à esquerda)
mostra o erro completo de cada chamada — é o que mais ajuda.

Dois avisos esperados, que **não** são erro:
- "não verificado pelo Google" na autorização: é script pessoal.
- Se você pular o passo 0.1, a tela de atendimento avisa em vermelho que não
  achou a planilha do financeiro. É o comportamento correto.
