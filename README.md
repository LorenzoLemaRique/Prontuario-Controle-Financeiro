# Prontuário + Controle Financeiro

Dois web apps em **Google Apps Script**, com **Google Sheets** como banco e o
**Google Drive** guardando as fotos. Feitos para o consultório de uma dentista:
prontuário por paciente e controle de receitas e despesas. Custo zero, sem
servidor, tudo dentro da conta Google de quem usa.

## Os dois projetos

| Pasta | O que é |
|---|---|
| [`Prontuário + Atendimento/`](Prontuário%20+%20Atendimento/) | Prontuário, odontograma, fotos antes/depois, caneta do iPad, agenda e export em PDF |
| [`Controle Financeiro Consultorio/`](Controle%20Financeiro%20Consultorio/) | Receitas e despesas, por categoria e forma de pagamento |
| `Controle Financeiro Consultorio/_modelo-gastos-casa/` | O app de gastos domésticos que serviu de base para o financeiro |

Cada pasta tem os arquivos como o editor do Apps Script espera: `Code.gs` no
servidor, `Index.html`, `Stylesheet.html`, `JavaScript.html` e `Logo.html` no
cliente. **Não há build nem dependência**: é copiar e colar no editor, na ordem
que o `COMO_INSTALAR.md` de cada pasta descreve.

## Como os dois se encaixam

São projetos **separados**, ligados só pela planilha do financeiro, que o
prontuário encontra **pelo nome** (`findFinanceSpreadsheet_`). Quando um
atendimento é salvo, o prontuário lança a receita no financeiro — mas só se a
origem do paciente estiver na lista `origens_lancam_receita` da aba `Config`.

Isso é **regime de caixa** de propósito: atendimento de convênio ou de clínica
parceira não entra como receita no dia, porque o dinheiro não entrou no dia.

## Por onde começar a ler

1. **[`ESTADO DO PROJETO.md`](ESTADO%20DO%20PROJETO.md)** — o documento de
   passagem. Arquitetura e por quê, regras de negócio, revisões já feitas,
   armadilhas conhecidas e próximos passos. É o único lugar com o contexto
   inteiro.
2. `Prontuário + Atendimento/COMO_INSTALAR.md` — instalação, passo a passo.
3. `Prontuário + Atendimento/PRIMEIRO TESTE.md` — o roteiro de teste, 48 itens.

## Verificação

Nada aqui nunca foi executado no Apps Script por um processo automático: toda a
verificação é **estática ou em dublês**, rodando em Node.

```bash
sh "_verificacao/rodar-tudo.sh"
```

São 11 suítes (ligações cliente↔servidor, colunas da planilha, dinheiro,
telefone, odontograma, agenda, lembretes, robô, e as páginas de instalação
conferidas contra o código real) mais `node --check` nos 4 arquivos de código.
O script sai com 1 se qualquer uma falhar.

## Convenções

- **ES5** (`var`, `function`), sem framework. Comentários em português
  explicando **por quê**, não o quê.
- Funções privadas do `Code.gs` terminam com `_`.
- IDs com prefixo por tipo: `P` paciente, `A` atendimento, `F` foto,
  `H` horário, `L` lançamento.
- **Linha sempre achada por ID** (`findRowById_`), nunca por posição. Linha nova
  sempre por `nextRow_`, porque uma aba nasce com 1000 linhas e `getRange` fora
  do tamanho da aba lança erro.
- **Nada de hard-code que o usuário deveria controlar**: procedimentos, preços,
  categorias e configurações ficam em abas de planilha, editáveis sem tocar no
  código.

## Privacidade

O repositório tem **código e documentação**, nunca dado de paciente. Os dados
vivem na conta Google de quem usa o app, e o app é publicado como
**"Somente eu"** justamente porque guarda dado de saúde.
