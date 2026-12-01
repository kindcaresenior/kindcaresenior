# TASK-746 — Varredura de textos fixos em `<script>` e `.ts`

**Status:** Implementada — aguardando review.\
**Branch:** `test/TASK-746-script-text-scan-rules`\
**Depende de:** [TASK-745](completed/TASK-745-fix-static-attribute-texts.md), já mergeada na `develop`.\
**Origem:** relatório da [TASK-744](TASK-744-hardcoded-text-audit.md), [`docs/reviews/TASK-744-hardcoded-text-audit.md`](../reviews/TASK-744-hardcoded-text-audit.md): regras 2, 3, 4 e 6 da seção 4 e casos que pedem decisão da seção 3.\
**Referências:** `web/src/test/literal-scan.test.ts`, `web/src/modules/residentes/views/sections/AllergiesSection.vue`, `web/src/modules/residentes/views/sections/HealthRecordsSection.vue`, `web/src/modules/funcionarios/domain.ts`, `web/src/modules/landing/views/LandingView.vue`, `web/src/i18n/index.ts`.

## Contexto

A varredura linha a linha de `literal-scan.test.ts` só acusa strings com 8 caracteres ou mais e pula linhas com `return`, `throw`, `case`, chamadas de método e outros padrões. Por isso, deixa passar:
- **strings curtas** de interface;
- **listas exibidas** com itens curtos;
- **comparações com texto em português**;
- **textos provisórios**.

A TASK-744 mediu quatro regras novas no código atual:

| Regra | O que acusa | Achados hoje | Falsos positivos |
|---|---|---|---|
| 2 | Literal com acento, ou com duas ou mais palavras de 3+ letras | 8 | 1 (artefato do removedor de comentários por regex) |
| 3 | Itens capitalizados de um array `const` usado no template | 8 | 0 |
| 4 | Operando em português em `===`, `!==`, `.includes(` ou `case` | 6 | 0 |
| 6 | Literal com `AJUSTAR`, `TODO`, `FIXME`, `lorem` ou `xxx` | 1 | 0 |

**Nenhum achado é texto de interface a corrigir agora.** Todos são casos que pedem decisão ou exceções permanentes. Esta task, então, **não muda telas**: ela liga as regras com cada caso atual registrado como exceção nomeada, para que um texto **novo** já falhe.

## Decisões

1. **Exceções nomeadas, com motivo e com o que as resolve.** Cada exceção diz o arquivo, o texto ou grupo de textos, o motivo e, nos casos pendentes, a seção do relatório da TASK-744 que trata do assunto. Quando a decisão virar task, a exceção passa a citar a task.
2. **A varredura falha com exceção que sobrou**, como fazia a lista de débito da TASK-740: se o texto some do código e a exceção continua, o teste falha.
3. **Literais lidos por parser, não por regex.** O removedor de comentários por regex da auditoria gerou um falso positivo com uma expressão regular contendo `'`. Use o `typescript`, que já é dependência do projeto: `ts.createSourceFile` e os nós `StringLiteral`, `NoSubstitutionTemplateLiteral` e os trechos fixos de template strings. Para `.vue`, leia o `<script>` com `@vue/compiler-sfc` (`parse`), que já está instalado.

## Escopo

### 1. Varredura de script (nova)

Em `literal-scan.test.ts`, uma terceira varredura percorre o `<script>` dos `.vue` e o corpo dos `.ts`, com as mesmas exclusões de arquivo das outras: testes, catálogos, `messages.ts`, `test/setup.ts` e os `ALLOWLIST_FILES`. Ela aplica:

- **Regra 2 — acento ou várias palavras.** Acusa o literal que tem acento, ou duas ou mais palavras de 3+ letras. **Não acusa:**
  - chaves de catálogo (`a.b.c`), URLs, caminhos, seletores, tipos MIME, timezones e nomes de modelo (`App\\Models\\…`);
  - classes CSS;
  - argumentos de `throw new Error(`, `console.*(`, `querySelector*(` e `Intl.*(`;
  - valores de `labelKey:`.
- **Regra 3 — listas exibidas.** Para cada `const NOME = [ … ]` com strings, quando `NOME` aparece no `<template>` do mesmo arquivo (ou é `export const`), acusa os itens que começam com maiúscula e têm 3+ caracteres.
- **Regra 4 — comparação em português.** Acusa o operando literal de `===`, `!==`, `.includes(` e `case` quando ele tem acento ou é uma expressão de duas ou mais palavras. Enums em inglês (`administered`, `severe`, `active`) não são acusados.
- **Regra 6 — texto provisório.** Acusa o literal com `AJUSTAR`, `TODO`, `FIXME`, `lorem` ou `xxx`. Comentários não contam: com o parser, eles já ficam fora.

### 2. Exceções iniciais

| Arquivo | Textos | Motivo | Resolve |
|---|---|---|---|
| `i18n/index.ts` | `"Português (BR)"`, `"English"` | Nome do idioma escrito no próprio idioma; não se traduz | Permanente |
| `residentes/views/sections/AllergiesSection.vue` | Os 8 alérgenos de `catalog` | É o dado gravado no prontuário, não rótulo | Decisão pendente — relatório TASK-744, seção 3.1 |
| `residentes/views/sections/HealthRecordsSection.vue` | Os radicais de `getConditionIcon` que as regras acusarem (`"coraç"`, `"demên"`) | Heurística de ícone por texto livre; dá ícone errado ("depressão", "primário") | Decisão pendente — seção 3.2 |
| `funcionarios/domain.ts` | `"enfermeiro chefe"`, `"cuidador sênior"` e os outros nomes de cargo que as regras acusarem | Cor do selo pelo nome do cargo | Decisão pendente — seção 3.3 |
| `landing/views/LandingView.vue` | `"<AJUSTAR: URL do repositório no GitHub>"` | URL definitiva ainda não escolhida | Decisão de produto — seção 5, ordem 3 |

A lista final de exceções sai do que as regras acusarem de fato. Se aparecer um achado **fora** desta tabela, pare e registre: não crie exceção sem que o caso seja revisado.

## Testes (Vitest)

Em `literal-scan.test.ts`, com trechos de código como string:

- Regra 2: acusa `"Salvar alterações"` e `"Não"`; aceita `"medications.hub.title"`, `"text-primary bg-white"`, `"America/Sao_Paulo"` e `throw new Error("Resident changed")`.
- Regra 3: acusa `const options = ["Ativo", "Inativo"]` quando `options` aparece no template; aceita o mesmo array quando ele não aparece no template.
- Regra 4: acusa `case "cuidador sênior"` e `.includes("demên")`; aceita `case "administered"` e `=== "active"`.
- Regra 6: acusa `"TODO: texto"` num literal; aceita `// TODO` em comentário.
- O parser não confunde uma regex com `'` dentro (`/['"]/`) com o início de uma string.
- Uma exceção cujo texto sumiu do arquivo faz o teste falhar.
- A varredura completa do projeto passa só com as exceções da tabela.

### Comandos

`npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] As quatro regras rodam sobre `<script>` e `.ts` e acusam um texto novo do tipo de cada uma.
- [ ] Cada exceção tem motivo e diz o que a resolve; uma exceção que sobrou faz o teste falhar.
- [ ] Nenhuma tela foi alterada.

## Não faça

- Não corrija os casos de alérgenos, condições e cargos, nem troque a URL da landing: são decisões pendentes.
- Não acrescente regras para formatação com idioma fixo (regra 5) nem para `{{ }}` e bindings (regra 7). A auditoria não achou nada nesses casos, e elas ficam para depois.
- Não adicione dependências: `typescript` e `@vue/compiler-sfc` já estão instalados.

## Fora do escopo

- As decisões das seções 3.1, 3.2 e 3.3 do relatório e a URL da landing.
- Atributos estáticos ([TASK-745](completed/TASK-745-fix-static-attribute-texts.md)).
