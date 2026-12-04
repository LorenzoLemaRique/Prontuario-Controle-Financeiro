# Consultório — Receitas e Despesas

App de celular para registrar o dinheiro que entra e sai do consultório.
Roda dentro da conta Google dela: os lançamentos ficam numa planilha do Google
Sheets, e o app é só uma tela bonita por cima dessa planilha. Custo zero,
nenhum servidor para manter, nenhum dado fora do Google.

O app tem duas telas:

- **Lançar** — formulário rápido, pensado para usar com uma mão só: escolhe
  Receita ou Despesa, digita o valor, toca na categoria e salva.
- **Painel** — quanto entrou, quanto saiu, quanto sobrou, de onde vieram as
  receitas, para onde foram as despesas e a evolução mês a mês.

## O que já vem configurado

**Receitas** — as três entradas:

| Origem | Subcategorias (para saber o que rendeu mais) |
|---|---|
| Parceria Smile | instalação de aparelho, manutenção mensal, documentação, reposição / colagem, outros |
| Consultório próprio | avaliação, instalação e manutenção de aparelho, limpeza, restauração, clareamento, extração, documentação ortodôntica |
| Consultório da tia | as mesmas |
| Outras receitas | — |

**Despesas** — Luz, Água, Gás, Condomínio, IPTU, Aluguel, Internet e telefone,
Equipe, Laboratório / protético, Serviços e taxas, Impostos, Cursos e
congressos, Imprevistos, e mais duas com subgrupos:

- **Material de atendimento** → luvas, máscaras e EPI, gaze e algodão,
  anestésico, agulhas, sugadores e descartáveis, resina e restauradores,
  brackets e aparelhos, fios e elásticos, moldeira e alginato, esterilização,
  medicamentos, limpeza e desinfecção, outros materiais.
- **Manutenção de equipamentos** → autoclave, cadeira, compressor, raio-X,
  fotopolimerizador, ultrassom / jato, instrumentais, informática, outros.

É por causa desses subgrupos que, no Painel, dá para tocar em "Material de
atendimento" e ver exatamente em que item o dinheiro está indo — essa categoria
já abre expandida.

## Instalação (uns 5 minutos, só uma vez)

1. Abra <https://script.google.com> **com a conta Google dela** e clique em
   **Novo projeto**.
2. No topo, clique no nome "Projeto sem título" e troque para
   `Consultório — Receitas e Despesas`.
3. Vai estar aberto um arquivo `Código.gs`. Apague tudo que está dentro dele e
   cole o conteúdo de [`Code.gs`](Code.gs).
4. Clique no **+** ao lado de "Arquivos" → **HTML** e crie quatro arquivos com
   estes nomes exatos (o editor acrescenta o `.html` sozinho — não digite a
   extensão):

   | Nome do arquivo | Cole o conteúdo de |
   |---|---|
   | `Index` | [`Index.html`](Index.html) |
   | `Stylesheet` | [`Stylesheet.html`](Stylesheet.html) |
   | `JavaScript` | [`JavaScript.html`](JavaScript.html) |
   | `Logo` | [`Logo.html`](Logo.html) |

   ⚠️ Confira depois que cada arquivo recebeu o conteúdo certo — colar no
   arquivo errado é o engano mais comum aqui. A primeira linha de cada um
   tem que ser: `Stylesheet` e `Logo` começam com `<style>`, `JavaScript`
   começa com `<script>`, `Index` começa com `<!DOCTYPE html>`.

   Em cada um, apague o conteúdo padrão antes de colar.
5. Salve tudo (Ctrl+S).
6. **Confira o fuso do projeto, ANTES de rodar o `setup`:** ícone de engrenagem
   à esquerda (**Configurações do projeto**) → **Fuso horário** →
   **(GMT-03:00) São Paulo**.

   A planilha nasce no fuso do projeto, e é ela que guarda a data de cada
   lançamento. Acertando depois, a planilha já teria nascido no fuso errado — e
   o `setup()` do **prontuário** acusa isso no log, porque os dois apps
   precisam estar no mesmo fuso para a data da receita não cair um dia antes.
7. **Crie a planilha:** na barra de cima, no seletor de função, escolha `setup`
   e clique em **Executar**. O Google vai pedir autorização:
   **Revisar permissões → escolher a conta → Avançado → Acessar
   Consultório (não seguro) → Permitir**. O aviso de "não verificado" é normal:
   é um script pessoal, não publicado na loja do Google.
   Quando terminar, aparece no registro de execução o link da planilha
   **Consultório — Receitas e Despesas**, criada no Drive dela.
8. **Publique o app:** **Implantar → Nova implantação** → engrenagem → **App da
   Web**.
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Somente eu**. Como é o controle financeiro pessoal
     dela, ninguém mais precisa de acesso — e assim nem a planilha nem o link
     abrem para outra conta, mesmo que o endereço vaze.
   - **Implantar** e copiar a **URL do app da Web**.
9. **No celular dela:** abra essa URL no Chrome (Android) ou Safari (iPhone) e
   use **Adicionar à tela de início**. Vira um ícone igual a qualquer app, abre
   em tela cheia, sem barra de navegador.

## O dia a dia

- **Lançar um gasto ou um recebimento:** abre o app, toca em Receita ou
  Despesa, digita o valor, toca na categoria (e na subcategoria, quando
  aparecer), confere a data e salva. Depois de salvar, a categoria continua
  marcada — dá para lançar vários seguidos sem reconfigurar nada.
- **Errou?** Logo abaixo do botão aparece "Salvo: ... **Desfazer**". No Painel,
  cada lançamento também tem um **✕** para excluir.
- **Painel:** o seletor no topo troca entre cada mês e o ano inteiro.
  "Resultado" é quanto sobrou (verde) ou faltou (vermelho) no período.
- **Planilha:** o link `planilha` no canto superior direito abre a planilha
  completa. A aba **Resumo** já soma receitas, despesas e resultado por mês
  automaticamente.
- **Exportar:** no fim do Painel tem o cartão **Exportar**, com duas opções:
  - **CSV** — a base de dados crua, uma linha por lançamento, com data, mês,
    tipo, categoria, subcategoria, descrição, valor e forma de pagamento. É o
    formato para ela cruzar os dados do jeito dela: tabela dinâmica, gráfico,
    o que quiser. Já sai com `;` de separador e vírgula no decimal, que é como
    o Excel em português abre direto nas colunas certas, sem bagunçar acento.
  - **PDF** — um relatório pronto: cabeçalho com a marca, resumo do período,
    receitas por origem, despesas por categoria (com os subgrupos abertos) e a
    lista completa de lançamentos. É o que ela manda para o contador.

  Dá para exportar só o período escolhido no seletor do topo ou tudo de uma
  vez. O arquivo é gravado numa pasta **Exportações — Consultório** no Drive
  dela e o link aparece ali embaixo. Guardar no Drive em vez de baixar direto
  é de propósito: no celular, arquivo baixado some na pasta Downloads, e assim
  ela abre no Sheets ou compartilha por WhatsApp com dois toques. Exportar o
  mesmo período de novo substitui o arquivo anterior, para a pasta não encher.

## Mudar categorias sem mexer no código

Abra a planilha, aba **Categorias**. Cada linha é uma categoria:

| Tipo | Categoria | Subcategorias (separadas por \|) |
|---|---|---|
| Despesa | Material de atendimento | Luvas\|Gaze e algodão\|Anestésico |
| Receita | Consultório próprio | Avaliação\|Clareamento |
| Forma | Pix | |

- **Tipo** aceita só três valores: `Receita`, `Despesa` ou `Forma`
  (forma de pagamento).
- Para criar uma categoria nova, acrescente uma linha no fim.
- Para acrescentar um subgrupo, escreva mais um item na terceira coluna,
  separado por `|`.
- Deixar a terceira coluna vazia significa "sem subcategoria".

O app lê essa aba toda vez que abre — é só fechar e abrir o app no celular que
as mudanças aparecem. **Não renomeie categorias que já têm lançamentos**, senão
o histórico fica dividido em dois nomes no Painel.

## Atualizar o app depois

Se algum dos cinco arquivos mudar, cole o conteúdo novo por cima do arquivo
correspondente no editor e faça **Implantar → Gerenciar implantações → ícone de
lápis → Versão: Nova versão → Implantar**. A URL continua a mesma e os dados
não são afetados.

Enquanto estiver mexendo, use **Implantar → Testar implantações** e abra a URL
terminada em **`/dev`**: ela roda sempre o código salvo mais recente, sem
precisar criar versão nova a cada ajuste. A `/exec` é a definitiva, a que fica
no celular dela.

⚠️ **Se a exportação der erro de autorização.** A exportação precisa gravar
arquivos no Drive, uma permissão a mais do que o app pedia antes. Quando uma
permissão nova entra, o Google exige autorizar de novo — senão o app dá erro
na hora de exportar. Para resolver: no editor, selecione a função `setup`,
clique em **Executar**, autorize na tela que aparecer, e só então publique a
nova versão.

## Identidade visual

É um app pessoal, mas as cores e as fontes saíram do site
**duovittaodontologia.com.br** (kit global do tema), para ficar no mesmo clima
visual do consultório onde ela atende:

| Papel | Claro | Escuro |
|---|---|---|
| Ouro institucional | `#AC7730` | `#D9A85C` |
| Fundo / cartão | `#FBF8F1` / `#FDFBF6` | `#141210` / `#1E1B17` |
| Tinta do texto | `#303030` | `#F5F1EA` |
| Receitas (gráficos) | `#AC7730` | `#C28614` |
| Despesas (gráficos) | `#009A7C` | `#00A389` |

Fontes: **Lustria** nos títulos e **DM Sans** no resto — as mesmas do site.

O **logotipo** fica no arquivo `Logo.html`, embutido na própria página (não é
um link para o site), então ele carrega na hora e continua funcionando mesmo
que o site saia do ar ou mude de endereço. Usei a versão compacta da marca —
monograma + "DUO VITTA" — porque a linha "ODONTOLOGIA E ESTÉTICA OROFACIAL"
ficaria com uns 5 pixels de altura num cabeçalho de celular. Como sobrou só o
dourado, a mesma imagem serve para o tema claro e o escuro.

As duas cores dos gráficos não podiam ser dois tons de dourado: ficariam
indistinguíveis para quem tem daltonismo. O verde-petróleo foi escolhido por
cálculo, não por gosto — é o tom que combina com o dourado da marca e ao mesmo
tempo passa nos testes de separação de cor (protanopia e deuteranopia) nos dois
temas. Além da cor, cada série tem nome na legenda e rótulo no gráfico, então a
leitura nunca depende só da cor.

Para trocar qualquer cor depois, edite só o bloco `:root` no começo do arquivo
`Stylesheet.html` — o resto do app usa essas variáveis.

## Detalhes técnicos

- A planilha tem três abas: **Lançamentos** (uma linha por registro),
  **Categorias** (as listas do formulário) e **Resumo** (totais por mês, por
  fórmula).
- O app pede duas permissões: **planilhas** (para ler e gravar os lançamentos)
  e **Drive** (para salvar os arquivos de exportação). Nada sai da conta dela.
- A coluna **ID** da aba Lançamentos é o identificador que o botão de excluir
  usa para achar a linha certa. Não mexa nela.
- **O app nunca troca a planilha por outra.** Com o ID salvo nas propriedades
  do script, uma falha ao abrir (o Google às vezes devolve "serviço
  indisponível") faz o app tentar de novo e, se não abrir, mostrar "Não
  consegui abrir a planilha agora". Antes ele criava uma planilha vazia em
  silêncio e passava a gravar nela. Se a planilha foi **mesmo** apagada de
  vez: **Configurações do projeto → Propriedades do script** → apague
  `SPREADSHEET_ID` → rode `setup()`, que cria uma nova.
- Dá para digitar o valor como `148,90` ou `148.90`; `1.250` é entendido como
  mil duzentos e cinquenta.
- O app acompanha o tema do celular (claro ou escuro) sozinho.
- A pasta [`_modelo-gastos-casa/`](_modelo-gastos-casa/) guarda o app original
  de gastos da casa, que serviu de base — não é usada por este projeto.
