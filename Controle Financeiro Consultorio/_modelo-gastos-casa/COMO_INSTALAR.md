# Gastos da Casa — app web ligado à sua planilha

Este app roda como um "Google Apps Script" vinculado à planilha **Gastos casa 2026**.
Ele lê e escreve direto na aba **Lançamentos** que já existe — nenhum dado é duplicado
ou movido para fora do Google. Isso significa: zero custo, zero servidor pra manter,
e continua 100% dentro da conta Google de vocês.

O app tem duas telas:
- **Adicionar**: formulário rápido pra lançar um gasto (pensado pra celular).
- **Painel**: total do mês, quem pagou quanto, quem deve pra quem, gasto por
  categoria e evolução dos últimos 12 meses.

## Passo a passo (uns 5 minutos, só precisa fazer uma vez)

1. Abra a planilha **Gastos casa 2026** no navegador (é a mesma de sempre).
2. No menu, vá em **Extensões → Apps Script**. Isso abre o editor de scripts,
   já vinculado a essa planilha.
3. Vai abrir um arquivo padrão chamado `Código.gs` (ou `Code.gs`) — apague todo
   o conteúdo dele e cole o conteúdo do arquivo [`Code.gs`](Code.gs) deste projeto.
4. No editor, clique no **+** ao lado de "Arquivos" → **Criar arquivo HTML** e
   nomeie exatamente `Index`. Apague o conteúdo padrão e cole o de [`Index.html`](Index.html).
5. Repita para mais dois arquivos HTML, nomeados exatamente `Stylesheet` e
   `JavaScript`, colando o conteúdo de [`Stylesheet.html`](Stylesheet.html) e
   [`JavaScript.html`](JavaScript.html) respectivamente.
   (Os nomes precisam ser exatos, sem `.html` no campo do Apps Script — ele adiciona sozinho.)
6. Salve tudo (ícone de disquete ou Ctrl+S).
7. Clique em **Implantar → Nova implantação**.
   - Tipo: **App da Web**.
   - "Executar como": **Eu** (sua conta).
   - "Quem pode acessar": escolha **Qualquer pessoa com uma Conta Google**
     (assim só quem tem uma conta Google consegue abrir o link — se quiser
     restringir mais, dá pra usar "Somente eu" e a Giovana usaria a mesma conta,
     ou publicar de novo depois de configurar o Drive como compartilhado).
   - Clique em **Implantar** e autorize as permissões pedidas (ele vai avisar
     que o script não é verificado pelo Google — é esperado, pois é seu script
     pessoal; clique em "Avançado" → "Acessar Gastos da Casa (não seguro)").
8. Copie a **URL do app da Web** que aparece. Essa é a URL que vocês vão usar
   no dia a dia.
9. Abra essa URL no celular (de cada um) e escolha **"Adicionar à tela inicial"**
   no navegador — vira um ícone como se fosse um app normal.

## Quando vocês precisarem atualizar o app depois

Se eu (ou você) mudar algum dos arquivos `Code.gs` / `Index.html` / `Stylesheet.html`
/ `JavaScript.html`, é só colar o conteúdo novo por cima do arquivo correspondente
no editor do Apps Script e fazer **Implantar → Gerenciar implantações → editar
(ícone de lápis) → Nova versão → Implantar**. A URL continua a mesma.

## Categorias e pessoas

As categorias (`Mercado`, `Condominio`, `Faxineira`, ...) e as pessoas
(`Lorenzo`, `Giovana`) estão fixas no topo do arquivo `Code.gs`, nas constantes
`CATEGORIES` e `PEOPLE`. Se um dia mudar (nova categoria, ou entrar uma terceira
pessoa), é só editar essas listas ali e reimplantar.

## O que o app NÃO muda na sua planilha

- As abas **Resumo** e o resto da planilha continuam funcionando exatamente
  como antes — o app só adiciona linhas novas na aba Lançamentos, no mesmo
  formato que vocês já usam manualmente.
- Ele adiciona uma coluna **ID** no final da aba Lançamentos (se ainda não
  existir) — é só um identificador único por linha, usado para permitir excluir
  um lançamento específico pelo Painel sem bagunçar os outros. Pode ignorá-la.
