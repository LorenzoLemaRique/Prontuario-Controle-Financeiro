# Prontuário — Duo Vitta

App de prontuário odontológico para iPad e celular. Roda dentro da conta Google
dela: os dados ficam numa planilha do Google Sheets, as fotos no Drive dela, e o
app é uma tela por cima disso. Custo zero, nenhum servidor para manter, nenhum
dado fora do Google.

É o **segundo** app do consultório. O primeiro é o
[Controle Financeiro](../Controle%20Financeiro%20Consultorio/), que continua
exatamente como está. Os dois conversam, mas são instalações separadas: dois
ícones no iPad, cada um com o seu trabalho.

## O que ele faz

**Duas abas na barra de baixo:**

- **Hoje** — a agenda do dia. Navega entre os dias, marca horário, e em cada
  paciente tem o botão **atender**, que já abre o atendimento com o paciente e
  o procedimento preenchidos. Marcando horário, ela digita o nome e toca em
  quem aparecer; se for paciente novo, aparece **+ Cadastrar [nome]** e ela
  resolve ali mesmo, sem sair da tela.
- **Pacientes** — busca e lista. Toca no nome e abre a ficha.

**Dentro da ficha do paciente:**

- Nome, telefone, idade, origem, e um aviso vermelho se tiver alergia.
- Quantos atendimentos e quanto já gerou.
- **Boca** — o odontograma com ponto dourado nos dentes que já foram tratados.
  Toca no dente e ele mostra o que foi feito e quando.
- **Histórico** — cada atendimento com data, dentes, procedimento e valor.
- **Fotos** — antes, depois e registro, com miniatura.
- **Exportar** — o prontuário inteiro em PDF, para guardar ou encaminhar.

**No atendimento:**

- **Odontograma clicável.** Ela toca os dentes com a caneta do iPad; dá para
  marcar vários. Alterna entre **Adulto** (32 dentes) e **Criança** (20 dentes
  decíduos) — e se o paciente tiver menos de 13 anos pela data de nascimento,
  já abre em Criança sozinho.
- Procedimento, valor (já sugerido pela tabela de preços), data, forma de
  recebimento e observações.
- **Rabiscar à mão** — um campo de desenho opcional. A caneta tem pressão: o
  traço engrossa quando ela aperta. Vai salvo junto como imagem.

## O encaixe com o financeiro (o ponto principal)

Quando ela salva um atendimento com valor de um paciente que **paga direto para
ela**, **a receita entra sozinha na planilha do financeiro**. Ela não digita o
mesmo valor duas vezes.

**A regra é regime de caixa: receita é o que cai na conta dela.** Por isso:

| Origem do paciente | O atendimento vira receita? | Por quê |
|---|---|---|
| Consultório próprio | **Sim**, na hora | o paciente paga a ela |
| Consultório da tia | **Não** — o valor fica só no prontuário | o dinheiro chega pelo pagamento semanal da tia |
| Parceria Smile | **Não** — o valor fica só no prontuário | o dinheiro chega pelo depósito mensal da Smile |

Para tia e Smile, ela lança o **depósito** no app financeiro quando ele cair na
conta, como já faria. Se o prontuário também lançasse cada atendimento, o mesmo
dinheiro seria contado duas vezes. A tela de atendimento avisa qual é o caso
logo abaixo do valor, antes de salvar.

Essa lista fica na aba **Config** (`origens_lancam_receita`). Se um dia a tia
passar a cobrar direto do paciente, é escrever
`Consultório próprio | Consultório da tia` ali — sem mexer em código.

O lançamento sai assim:

| Coluna do financeiro | De onde vem |
|---|---|
| Categoria | a **origem do paciente** — Consultório próprio, Consultório da tia ou Parceria Smile |
| Subcategoria | o **procedimento** |
| Descrição | o **nome do paciente** |
| Valor, Data, Forma | o que ela preencheu |

Isso funciona porque as subcategorias de receita que já existiam no app
financeiro são exatamente a lista de procedimentos. Por isso **o app financeiro
não precisou de nenhuma alteração** — ele nem sabe que o prontuário existe, só
vê linhas novas chegando na aba Lançamentos.

Apagar um atendimento no prontuário **também apaga a receita no financeiro**.
O app avisa na confirmação antes de apagar. O caminho inverso não existe: se ela
apagar o lançamento pelo Painel do financeiro, o atendimento continua no
prontuário (o que está certo — o procedimento aconteceu).

A ligação é automática: o script acha a planilha `Consultório — Receitas e
Despesas` pelo nome, no Drive dela. Se não achar, o prontuário funciona
normalmente e avisa na tela que a receita não está sendo lançada.

## Instalação (uns 5 minutos, só uma vez)

1. Abra <https://script.google.com> **com a conta Google dela** e clique em
   **Novo projeto**.
2. No topo, clique no nome "Projeto sem título" e troque para
   `Prontuário — Duo Vitta`.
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
   arquivo errado é o engano mais comum aqui. A primeira linha de cada um tem
   que ser: `Stylesheet` e `Logo` começam com `<style>`, `JavaScript` começa
   com `<script>`, `Index` começa com `<!DOCTYPE html>`.

   Em cada um, apague o conteúdo padrão antes de colar.
5. Salve tudo (Ctrl+S).
6. **Confira o fuso do projeto:** ícone de engrenagem à esquerda
   (**Configurações do projeto**) → **Fuso horário** → **(GMT-03:00) São Paulo**.
   As datas dos atendimentos e o horário dos lembretes dependem disso.
7. **Crie a planilha e ligue no financeiro:** na barra de cima, no seletor de
   função, escolha `setup` e clique em **Executar**. O Google vai pedir
   autorização: **Revisar permissões → escolher a conta → Avançado → Acessar
   Prontuário (não seguro) → Permitir**. O aviso de "não verificado" é normal:
   é um script pessoal, não publicado na loja do Google.

   ⚠️ **A lista de permissões já vem completa nesta primeira vez**, incluindo
   "conectar a um serviço externo" e "executar quando você não estiver
   presente". São do lembrete por WhatsApp: o Google pede tudo o que o código
   *pode* usar, mesmo com o WhatsApp desligado. Avise a Beatriz antes, para ela
   não se assustar. Nada é enviado para fora enquanto o WhatsApp não for
   configurado e ligado.

   No registro de execução vão aparecer dois links: a planilha
   **Prontuário — Duo Vitta**, criada no Drive dela, e a planilha do financeiro
   que ele encontrou. **Se o log disser que não achou o financeiro**, copie o ID
   da planilha (o trecho comprido da URL dela, entre `/d/` e `/edit`) e rode
   `ligarFinanceiro('ID_AQUI')`.

   O log também confere os fusos. Se aparecer **ATENÇÃO** sobre o fuso do
   projeto ou da planilha do financeiro, acerte onde ele indica e rode `setup`
   de novo. O esperado no fim é `Fusos ok: America/Sao_Paulo.`
8. **Publique o app:** **Implantar → Nova implantação** → engrenagem → **App da
   Web**.
   - *Executar como:* **Eu**
   - *Quem pode acessar:* **Somente eu**. Aqui isso não é só conveniência: é
     prontuário, dado de saúde. Com "Somente eu", nem a planilha nem o link
     abrem para outra conta, mesmo que o endereço vaze.
   - **Implantar** e copiar a **URL do app da Web**.
9. **No iPad dela:** abra essa URL no Safari e use **Compartilhar → Adicionar à
   Tela de Início**. Vira um ícone igual a qualquer app, abre em tela cheia, sem
   barra de navegador. Vale repetir no iPhone.
10. **Primeiro teste, no iPad:** cadastre um paciente de teste, suba uma foto e
    confira se a miniatura aparece na grade; feche e abra a ficha de novo e
    confira outra vez. É o ponto que depende do Safari do iPad e não dá para
    testar no computador. Depois apague o paciente de teste na planilha.
11. **Atualize também o app financeiro.** O `Code.gs` dele mudou duas vezes:
    ganhou o `nextRow_`, que faz a aba Lançamentos crescer em vez de quebrar no
    lançamento 1000 (o prontuário agora também grava lá, então esse limite
    chegaria mais cedo), e o `abrirPlanilhaSalva_`, que impede uma falha
    passageira do Google de trocar a planilha dela por uma vazia. No projeto do
    financeiro: cole o `Code.gs` novo por cima → **Implantar → Gerenciar
    implantações → lápis → Nova versão → Implantar**. Não pede permissão nova.

    ⚠️ **Na conta dela, o financeiro se atualiza — nunca se reinstala.** Projeto
    novo criaria uma segunda planilha com o mesmo nome e o histórico dela
    ficaria de fora.

## O dia a dia

- **Atender quem está na agenda:** aba Hoje → toca em **atender** no paciente.
  O atendimento abre com paciente e procedimento prontos; ela marca os dentes,
  confere o valor e salva. O horário fica marcado como *atendido*.
- **Atender quem chegou sem horário:** aba Pacientes → toca no nome →
  **Novo atendimento**.
- **Marcar horário com quem acabou de chamar no WhatsApp:** aba Hoje →
  **Marcar horário** → digita o nome. Paciente já cadastrado aparece na lista,
  é só tocar. Paciente novo: toca em **+ Cadastrar [nome]**, preenche telefone
  e origem, e salva — o cadastro e o horário entram juntos. O resto da ficha
  (nascimento, alergias, observações) ela completa quando o paciente chegar.
- **Paciente novo com a ficha completa:** aba Pacientes → **Novo paciente**.
  O **telefone** importa:
  é por ele que o lembrete vai sair, quando o WhatsApp estiver ligado — e pode
  ser preenchido depois de marcar o horário, o robô usa o cadastro atual. A
  **origem** importa mais ainda: é ela que decide se o atendimento entra como
  receita (consultório próprio) ou fica só no prontuário (tia e Smile).
- **Foto antes/depois:** na ficha, escolhe **Antes**, **Depois** ou **Registro**
  e toca em **Escolher foto**. A imagem é reduzida no próprio aparelho antes de
  subir — é o que mantém o upload rápido no 4G e o Drive longe do limite.
- **Errou um atendimento?** No histórico, cada linha tem um **✕**. Se o
  atendimento tinha valor, a confirmação avisa que a receita também vai sair do
  financeiro.

## Mudar procedimentos e preços sem mexer no código

Abra a planilha **Prontuário — Duo Vitta**, aba **Preços**:

| Procedimento | Valor sugerido (R$) |
|---|---|
| Limpeza / profilaxia | 500,00 |
| Restauração | 350,00 |

- O app sugere esse valor quando ela escolhe o procedimento, e ela pode mudar na
  hora. Valor **0** significa "não sugere nada, ela digita".
- Para criar um procedimento novo, acrescente uma linha.
- ⚠️ **Mantenha os nomes iguais às subcategorias de receita do financeiro**
  (aba Categorias da outra planilha). Se divergirem, a receita continua sendo
  lançada, mas cai numa subcategoria que o Painel do financeiro não reconhece.
  Criou procedimento novo aqui? Crie a subcategoria lá também.

O valor sugerido acompanha a troca de procedimento: se ela tocar em Limpeza
(R$ 500) e depois mudar para Restauração, o campo vira R$ 350. Se ela tiver
digitado um valor à mão, ele fica — o app só troca o que ele mesmo preencheu.

Na aba **Config** ficam os ajustes: quais origens viram receita, antecedência do
lembrete, a forma de recebimento que já vem marcada, se o cartão de lembretes
aparece (`lembrete_preparado`) e o texto da mensagem (`lembrete_texto`).

## WhatsApp: dois caminhos, e os dois desligados na entrega

O app tem dois jeitos de mandar o lembrete de 24 horas, e **nenhum dos dois sai
ligado** na instalação dela. O **preparado** está pronto e testado, e religa com
um valor na aba Config. O **automático** está pronto e desligado, esperando ela
decidir.

**Por que o preparado nasce desligado** (decisão de 03/12): ela ainda não
respondeu por qual número os lembretes saem — pergunta 1 da proposta — e o
primeiro dia dela tem que ter o mínimo de coisa na tela. Entregar ligado
antecipa uma decisão que é dela.

Ligar depois **não exige reinstalar nem republicar**: é trocar
`lembrete_preparado` para `sim` na aba Config e recarregar o app. O
`getConfig_()` lê a planilha a cada chamada, sem cache.

### Preparado: ela toca, o WhatsApp abre escrito (pronto, desligado)

É o caminho recomendado, e o único que funciona sem mais nada configurado.
Com `lembrete_preparado` = **sim**, na tela **Hoje**, acima da agenda, aparece
um cartão dourado com quem tem consulta de agora até o fim de amanhã e ainda
não recebeu lembrete. Cada linha tem um botão **enviar**: ela toca, o WhatsApp
dela abre com o texto já escrito e ela aperta enviar.

Sai do número dela, o paciente responde para ela, custo zero, nada passa pela
Meta e não há template para aprovar. **O app não envia nada sozinho** nesse
caminho: quem envia é ela.

- O texto sai da chave `lembrete_texto` da aba **Config**. As variáveis são
  `{nome}` (primeiro nome), `{data}` (03/12), `{hora}` e `{procedimento}`. Se ela
  escrever o nome de uma variável errado, ele aparece na própria mensagem, em vez
  de virar `undefined` na frente do paciente.
- Para **mostrar** o cartão: `lembrete_preparado` = **sim** na aba Config, e
  recarregar o app. É assim que ele é testado na conta do Lorenzo, e é assim
  que será ligado na dela quando ela decidir. `não` esconde de novo.
- A configuração é **por planilha**, não por código: a instalação de teste pode
  ter o cartão ligado e a dela desligado, com o mesmo `Code.gs` nas duas.
- Tocar em enviar marca a hora na coluna **Confirmação enviada** da aba Agenda,
  no mesmo formato do robô. Ao lado, aparece **desfazer** — porque o app sabe
  que ela tocou no link, não que ela apertou enviar dentro do WhatsApp.
- Paciente sem telefone aparece no cartão do mesmo jeito, com **falta o
  telefone** e um atalho para a ficha. Esconder em silêncio é como o paciente
  fica sem lembrete e ninguém descobre.
- A janela aqui é **de agora até o fim do dia de amanhã**, maior que a do robô de
  propósito: o robô roda de hora em hora e se contenta com 24h justas, mas ela
  abre o app uma vez por dia. Com a janela justa, às 8h da manhã a consulta das
  10h de amanhã ainda não teria entrado e ela não ia ver.
- O link é um `wa.me`, e o `Index.html` tem `<base target="_top">`, que faz ele
  abrir fora do iframe do Apps Script. Funciona melhor no celular, onde o
  WhatsApp está instalado; no iPad sem WhatsApp, abre a versão web.

### Automático pela Meta: pronto e desligado

O código da Cloud API **já está pronto e desligado**. Só vale ligar se ela quiser
o envio sem o toque dela, e tem custo por mensagem.

Sobre o número: existe a **coexistência** da Meta, em que o mesmo número
funciona no WhatsApp Business e na API ao mesmo tempo — então não é verdade que
usar a API queima o número. Mas a coexistência **não é self-service**: a Meta
aprova cada fornecedor, o caminho prático é entrar por um parceiro
(360dialog, Zenvia, Wati) que cobra mensalidade, e **não foi possível confirmar
na documentação oficial** se está disponível no Brasil. A alternativa sem
parceiro é um chip novo, e aí ninguém lê o que o paciente responder.

Quando ela decidir, são três passos:

1. Criar a conta no **WhatsApp Business Platform** (Meta Cloud API), pegar o
   *token* e o *Phone Number ID*, e cadastrar um template de categoria
   **Utility** com três variáveis, nesta ordem — nome, data, hora:

   > Olá, {{1}}! Confirmando sua consulta com a Dra. Beatriz no dia {{2}} às
   > {{3}}. Se precisar remarcar, responda esta mensagem.

   **Se ela escolher o chip novo, troque esse fim.** Ninguém veria a resposta:
   o texto tem que pedir para o paciente chamar no número do consultório.

2. No editor do Apps Script, rodar uma vez:

   ```
   configurarWhatsApp('TOKEN', 'PHONE_NUMBER_ID', 'nome_do_template')
   instalarRobo()
   ```

   `instalarRobo()` cria o gatilho que roda **de hora em hora**. Rodar de novo
   não duplica: ele apaga o gatilho antigo antes.

3. Na aba **Config** da planilha, mudar `whatsapp_ativo` para **sim**.

E **ponha `lembrete_preparado` em não**, senão os dois caminhos aparecem ao
mesmo tempo. Mensagem repetida não sai — os dois respeitam a mesma coluna
**Confirmação enviada** — mas o cartão ficaria pedindo um toque que o robô vai
dar sozinho na hora seguinte.

Para testar antes de soltar nos pacientes: `testarWhatsApp('11999998888')`
manda uma mensagem na hora para o número que você passar.

Como funciona depois de ligado: de hora em hora o robô procura as consultas que
acabaram de entrar na janela de antecedência (24h por padrão), manda o lembrete
e anota a data e hora do envio na coluna **Confirmação enviada** da aba Agenda.
Na prática, cada consulta recebe a mensagem **entre 23 e 24 horas antes**: a das
10h de amanhã sai hoje por volta das 10h, como ela pediu.

Por que de hora em hora: rodando uma vez por dia às 10h, a consulta das 11h de
amanhã ficaria fora da janela de hoje e só entraria na rodada de amanhã — o
lembrete sairia uma hora antes da consulta.

### O que vale para os dois caminhos

- Cada horário recebe **uma única** mensagem. Os dois caminhos acham a linha
  da agenda **pelo ID** na hora de gravar, nunca pela posição: a rodada do robô
  leva segundos, e um horário apagado nesse meio-tempo sobe as linhas de baixo.
  O robô também reconfere a linha antes de cada envio, então não manda mensagem
  para quem ela acabou de avisar pelo cartão, nem para consulta cancelada
  durante a rodada.
- O telefone e o nome vêm do **cadastro atual** do paciente, não da cópia feita
  na hora de marcar. Se ela marcar e só depois completar o telefone, o lembrete
  sai normalmente.
- Paciente sem telefone fica marcado como `sem telefone`, e um envio que falhou
  fica como `erro: ...`. Os dois **voltam para a fila**, enquanto a consulta
  ainda estiver dentro da janela.
- Mudar a data ou a hora de um horário limpa a marca, e ele volta para a fila.
- Horário **Cancelado** ou **Atendido** não recebe lembrete.

Na agenda, o app mostra **"lembrete enviado"** com a hora do envio. Isso não é
confirmação do paciente: o app não lê as respostas. Registrar o "sim, confirmo"
do paciente exigiria um endereço público para a Meta entregar as respostas
(webhook). Isso não combina com o "Somente eu" que protege este app, então teria
que ser um projeto pequeno e separado. As respostas chegam normalmente no
WhatsApp do número usado — no caminho preparado, no WhatsApp dela mesma.

## O que esta arquitetura não faz

Vale ela saber antes de se acostumar:

- **Não funciona offline.** Se a internet do consultório cair, o app não abre.
- **Cada salvamento leva 1 a 2 segundos** — é a latência do Apps Script. O app
  carrega tudo de uma vez ao abrir para ela sentir isso o mínimo possível, mas
  não é instantâneo como app nativo.
- **O Drive dela tem 15 GB no plano grátis.** Com as fotos comprimidas (uns
  400 KB cada), dá anos. Fotografando em alta resolução sem parar, um dia enche.
- **Não tem assinatura digital ICP-Brasil.** Para equivalência jurídica plena ao
  prontuário de papel, o padrão é assinatura com certificado. Muita clínica roda
  sem, mas é decisão dela, tomada sabendo.
- **O suporte é a gente.** É a troca por ter um app que faz exatamente o que ela
  quer, sem as 40 telas dos programas prontos.

## Atualizar o app depois

Se algum dos cinco arquivos mudar, cole o conteúdo novo por cima do arquivo
correspondente no editor e faça **Implantar → Gerenciar implantações → ícone de
lápis → Versão: Nova versão → Implantar**. A URL continua a mesma e os dados não
são afetados.

Enquanto estiver mexendo, use **Implantar → Testar implantações** e abra a URL
terminada em **`/dev`**: ela roda sempre o código salvo mais recente, sem
precisar criar versão nova a cada ajuste. A `/exec` é a definitiva, a que fica
no iPad dela.

⚠️ **Se aparecer erro de autorização depois de uma atualização.** Quando uma
permissão nova entra (Drive, gatilhos, chamadas externas), o Google exige
autorizar de novo. Para resolver: no editor, selecione a função `setup`, clique
em **Executar**, autorize na tela que aparecer, e só então publique a nova
versão.

## Identidade visual

A mesma do app financeiro, de propósito: os dois ícones no iPad têm que parecer
o mesmo sistema. Cores e fontes saíram do site **duovittaodontologia.com.br**.

| Papel | Claro | Escuro |
|---|---|---|
| Ouro institucional | `#AC7730` | `#D9A85C` |
| Fundo / cartão | `#FBF8F1` / `#FDFBF6` | `#141210` / `#1E1B17` |
| Tinta do texto | `#303030` | `#F5F1EA` |
| Alerta de alergia | `#C0392B` | `#E8705F` |

Fontes: **Lustria** nos títulos e **DM Sans** no resto. O app acompanha o tema
do aparelho (claro ou escuro) sozinho.

Uma exceção de propósito: **a área de rabisco é clara nos dois temas.** O traço
é tinta escura e o PNG salvo tem fundo branco, então a tela precisa combinar com
o arquivo — senão, no tema escuro, ela desenharia no invisível.

O logotipo fica no arquivo `Logo.html`, embutido na própria página, então carrega
na hora e continua funcionando mesmo que o site saia do ar.

## Detalhes técnicos

- A planilha tem seis abas: **Pacientes**, **Procedimentos** (um atendimento por
  linha), **Fotos**, **Agenda**, **Preços** e **Config**.
- **Apagar um atendimento que veio da agenda devolve o horário** para
  "Marcado", e o botão atender volta. O vínculo está na coluna **Horário ID**
  da aba Procedimentos. Se ela tiver cancelado o horário nesse meio-tempo, ele
  fica cancelado.
- As colunas **ID** são os identificadores que os botões de excluir usam para
  achar a linha certa. Não mexa nelas. O ID tem prefixo por tipo — `P` paciente,
  `A` atendimento, `F` foto, `H` horário — e a coluna **Lançamento ID** guarda o
  `L...` da linha correspondente no financeiro.
- As fotos ficam no Drive em **Prontuário — Fotos**, numa subpasta por paciente.
  Apagar uma foto no app manda o arquivo para a lixeira do Drive, não apaga de
  vez: dá 30 dias de arrependimento.
- As miniaturas da grade vão para a tela em **lotes de 40**: cada uma viaja
  como data URL e a resposta do Apps Script tem limite. A ficha com 95 fotos
  carrega em três idas, preenchendo de cima para baixo.
- Cada foto gera também uma **miniatura** de 320px (uns 15 KB), guardada em
  `_miniaturas` dentro da pasta do paciente. A grade da ficha mostra essas
  miniaturas, entregues pelo próprio script. O app não aponta a imagem direto
  para o Drive porque roda dentro de um iframe em `googleusercontent.com`, e o
  Safari do iPad não manda o cookie de login do Google para outro domínio: a
  foto privada voltaria como imagem quebrada. Tocar na miniatura abre a foto
  inteira no Drive, numa aba nova.
- **As abas crescem sozinhas.** Uma aba nova nasce com 1000 linhas; quando
  enche, o script acrescenta mais 500 com a mesma formatação. Sem isso, a
  gravação número 1000 daria erro.
- O `setup()` acerta o fuso da planilha do prontuário para o mesmo do projeto e
  avisa no log se o projeto ou a planilha do financeiro estiverem em outro fuso.
- **Se a planilha do prontuário for apagada de vez** (não só para a lixeira),
  o app passa a mostrar "Não consegui abrir a planilha agora". Ele não cria
  outra sozinho, de propósito: antes, uma falha passageira do Google bastava
  para ele trocar a planilha dela por uma vazia. Para recomeçar com uma
  planilha nova: no editor, **Configurações do projeto** → **Propriedades do
  script** → apague `SPREADSHEET_ID` → rode `setup()`.
- **Salvar de novo não duplica.** O atendimento leva um ID criado no aparelho
  quando a tela abre; se a resposta se perder e ela tocar em salvar outra vez,
  o servidor reconhece e não grava de novo — nem o atendimento, nem a receita.
- Os PDFs exportados vão para a pasta **Prontuários — PDF**, com o nome
  `prontuario-<nome> (<ID>).pdf`. O ID está no nome para dois pacientes de
  mesmo nome não dividirem o arquivo. Exportar o mesmo paciente de novo
  substitui o PDF anterior dele, para a pasta não encher.
- O app pede, já no primeiro `setup()`: **planilhas** (ler e gravar, nas duas
  planilhas), **Drive** (fotos e PDFs), **chamadas externas** e **gatilhos**. Os
  dois últimos são do lembrete automático por WhatsApp, e o Google pede todos
  de uma vez porque olha o que o código pode usar. Só são usados de fato depois
  de `configurarWhatsApp`, `instalarRobo` e `whatsapp_ativo = sim`. O lembrete
  preparado não usa nenhum dos dois: ele monta um link e quem envia é ela, pelo
  WhatsApp dela. **Ela vai ver essas duas permissões mesmo com tudo desligado**,
  porque o Google olha o código, não a configuração — avise antes.
- A caneta usa Pointer Events, que no Safari do iPad entregam a pressão real da
  Apple Pencil. O app também usa `getCoalescedEvents()`, que recupera os pontos
  que o Safari agrupa entre dois quadros — sem isso, um traço rápido sai
  poligonal em vez de curvo. A palma da mão apoiada na tela é descartada por
  largura do toque.
- Dentição em notação **FDI**: permanentes 11–48, decíduos 51–85. A ficha abre
  no odontograma de criança sozinha quando o histórico tem dente de leite.
