# TASK-744 — Revisão (só análise): textos fixos que ainda escapam da varredura

**Status:** Concluída (mergeada na `develop`, `6e5e2c1`) — [relatório](../../reviews/TASK-744-hardcoded-text-audit.md) revisado em 2026-11-30. Correções: [TASK-745](TASK-745-fix-static-attribute-texts.md) e [TASK-746](TASK-746-script-text-scan-rules.md).\
**Branch:** `docs/TASK-744-hardcoded-text-audit`\
**Depende de:** [TASK-743](TASK-743-medications-template-literals.md) mergeada na `develop`. Ela zera os textos fixos que a varredura atual já encontra.\
**Tipo:** só análise. **Não altere código.** O entregável é um relatório.\
**Referências:** `web/src/test/literal-scan.test.ts` (as duas varreduras e as listas de exceção), `web/src/i18n/` (instância, `useLocale`, catálogos), `web/src/shared/errors.ts` (`API_MESSAGE_KEYS`), `AGENTS.md` (seção "Internationalization").

## Contexto

O frontend usa vue-i18n. Pela regra do projeto (`AGENTS.md`, "Internationalization"), **todo texto que o usuário vê vem de um catálogo**: `t()` no componente, ou uma chave exportada quando o arquivo `.ts` não tem `t()`. A paridade pt-BR/en é garantida por `web/src/i18n/__tests__/locales.test.ts`.

A varredura `web/src/test/literal-scan.test.ts` tem duas partes:

1. **Linha a linha, em `.vue` e `.ts`:** procura strings entre aspas com **8 caracteres ou mais** que pareçam frase (acento, ou duas palavras). Pula linhas com `class=`, `return`, `if (`, chamadas `.metodo(`, objetos `chave: {`, entre outros padrões da `ALLOWLIST_PATTERNS`.
2. **Nós de texto dos templates `.vue` (TASK-740):** lê o texto entre tags. Antes, apaga comentários e interpolações `{{ }}`. Ignora o nome do ícone dentro de elementos `material-symbols` e os textos de `TEMPLATE_TEXT_ALLOWLIST` (KindCareSenior, SeniorNutri, SOS, `+ ml`).

As duas passam hoje. Elas **não** cobrem:

| Lacuna | Por que escapa | Exemplo encontrado no levantamento de 2026-11-30 |
|---|---|---|
| Atributos estáticos com texto: `placeholder`, `title`, `aria-label`, `alt`, `label`, `aria-description` | A varredura 2 só lê texto entre tags; a 1 pula a linha quando ela tem `class=` ou cai em outro padrão ignorado | `EmployeeFormView.vue`: `aria-label="Trilha de navegação"`; `StockEntryView.vue`: `aria-label="breadcrumb"` |
| Strings curtas no `<script>` e em `.ts` | A varredura 1 exige 8+ caracteres; "Sim", "Ativo", "Todos" passam | Lista de alérgenos em `AllergiesSection.vue` ("Glúten", "Pólen", "Látex", "Frutos do mar") |
| Strings dentro de `{{ }}` | A varredura 2 apaga as interpolações antes de ler | No levantamento, só apareceram nomes de ícone e chaves de catálogo. Confirme que não há texto. |
| Bindings com literal: `:placeholder="'texto'"`, `:title="cond ? 'A' : 'B'"` | A varredura 1 ignora linhas com `:title`, `:aria-*`, `v-*` e `@*` | Nenhum no levantamento. Confirme. |
| Texto montado em `.ts`: stores, `constants.ts`, `domain/`, composables, mensagens de `throw new Error(...)` que chegam à tela | A varredura 1 pula linhas com `throw`, `return` e chamadas de método | `"Resident changed"` em vários stores. Verifique se chega à tela ou se é só controle interno. |
| Comparações com texto em português | Não é texto exibido, mas depende do idioma do dado | `funcionarios/domain.ts`: `case "cuidador sênior"`; `HealthRecordsSection.vue`: `'coraç'`, `'demên'` |
| Textos provisórios | Não são i18n, mas aparecem na tela | `LandingView.vue`: `'<AJUSTAR: URL do repositório no GitHub>'` |
| Diálogos nativos e títulos de página | `window.confirm/alert/prompt`, `document.title`, `meta.title` | Os `confirm` vistos usam `t()`. Confirme os demais. |

O levantamento foi feito com expressões regulares simples. **Os exemplos são pontos de partida, não a lista completa.**

## Objetivo

Encontrar **todo texto visível ao usuário** que ainda está fixo no código do frontend (`web/src`), classificar cada caso e propor como a varredura passaria a detectá-lo.

## Escopo

### 1. Varredura

Percorra `web/src/**/*.vue` e `web/src/**/*.ts`. Exclua:
- testes (`__tests__/`, `*.test.ts`, `*.spec.ts`);
- catálogos (`i18n/catalogs/`, `**/messages.ts`);
- `test/setup.ts`.

Procure, no mínimo:

1. **Atributos estáticos com texto** nos templates: `placeholder`, `title`, `aria-label`, `aria-description`, `alt`, `label` e props de componentes que recebem texto (`AppModal :title`, `AppTextField label`, `empty-message`, etc.; veja as props dos componentes em `web/src/shared/components/` e `web/src/components/`).
2. **Bindings com literal:** `:attr="'texto'"`, ternários com texto e template strings com palavras.
3. **Texto dentro de `{{ }}`** que não seja chave de catálogo nem nome de ícone.
4. **Strings curtas** (qualquer tamanho) no `<script>` e em `.ts` que pareçam texto de interface: palavras em português, rótulos de opções (`label: "..."`), listas exibidas, mensagens de toast (`push("...")`) e mensagens de erro exibidas.
5. **Texto em `.ts`** que chega à tela por stores, composables, `constants.ts` e `domain/` (ex.: `error.value = "..."`, `throw new Error("...")` cujo `message` é exibido).
6. **Comparações com texto de dado em português** (`case "enfermeiro"`, `includes("demên")`).
7. **Formatação com idioma fixo:** `toLocaleDateString("pt-BR")`, `Intl.DateTimeFormat("pt-BR")`, `toLocaleString("pt-BR")`. `AGENTS.md` proíbe isso: o certo é `d()`/`n()`.
8. **Textos provisórios** (`AJUSTAR`, `TODO`, `lorem`, `xxx`) que aparecem na tela.

Para cada achado, **abra o arquivo e confirme o contexto**: o texto aparece mesmo na tela? É dado vindo da API? É um valor de enum?

### 2. Classificação

Classifique cada achado em uma categoria:

| Categoria | Critério | O que propor |
|---|---|---|
| **Texto de interface** | Aparece na tela e deveria mudar com o idioma | Chave de catálogo. Diga se ela **já existe**: procure o texto nos `messages.ts` e em `common.ts`; a TASK-740 achou vários textos duplicados no template com a chave pronta. Se for nova, sugira o nome no padrão do módulo dono. |
| **Marca, sigla ou unidade** | Não se traduz (nome do produto, "SOS", "ml", nome nativo do idioma, como "Português (BR)") | Entrada na lista de exceções, com justificativa |
| **Dado ou valor técnico** | Valor enviado à API, id, nome de ícone, classe CSS, chave de catálogo | Falso positivo: explique por que a varredura não deve acusar |
| **Lógica dependente do idioma** | Comparação com texto em português (badge por nome de cargo, busca por "demên") | Descreva o risco (quebra em outro idioma ou com dado em outro formato) e a alternativa (id, enum, campo da API). **Não proponha a correção completa**: isso vira uma task própria. |
| **Formatação com idioma fixo** | `pt-BR` fixo em data ou número | Troca por `d()`/`n()` |
| **Texto provisório** | Placeholder de desenvolvimento visível | Sinalize e diga onde aparece |

Os casos da lista de alérgenos (`AllergiesSection.vue`) e da busca por condições (`HealthRecordsSection.vue`) precisam de atenção. Esses textos podem ser **dados gravados** (o nome do alérgeno salvo no prontuário), não só rótulos. Investigue o que é enviado à API e o que é exibido, e explique as opções (catálogo só para o rótulo, catálogo de alérgenos na API, manter como dado). Não decida: liste as opções com prós e contras.

### 3. Melhoria da varredura

Para cada lacuna confirmada, proponha a regra que `literal-scan.test.ts` precisaria ter. Exemplos: ler atributos estáticos de texto; reduzir o mínimo de 8 caracteres só para strings com cara de rótulo. Para cada regra, informe:
- o padrão (expressão regular ou passo de leitura), e em qual das duas varreduras ele entra;
- quantos achados ela traria hoje e quantos seriam falsos positivos;
- quais exceções seriam necessárias.

Prefira regras com poucos falsos positivos. Uma varredura que falha por engano acaba ganhando exceções demais e para de proteger.

## Entregável

Um relatório em `docs/reviews/TASK-744-hardcoded-text-audit.md`, em português, com:

1. **Resumo:** total de achados por categoria e por módulo, e os três problemas mais importantes.
2. **Tabela de achados**, ordenada por módulo, com as colunas:
   - arquivo:linha;
   - texto encontrado (exato);
   - onde aparece na tela, com rota ou componente e quando aparece;
   - categoria;
   - proposta (chave existente, chave nova sugerida, exceção ou falso positivo);
   - observação.
3. **Casos que pedem decisão** (alérgenos, condições, comparações por nome de cargo), com as opções e o risco de cada uma.
4. **Propostas de regra para a varredura**, com a contagem de achados e de falsos positivos de cada uma.
5. **Plano sugerido de tasks:** como dividir a correção em tasks pequenas (por módulo ou por tipo), na ordem recomendada, cada uma com o tamanho estimado em número de textos.
6. **Método:** os comandos ou scripts usados para chegar aos achados, para que a análise possa ser repetida.

Se escrever scripts de apoio, deixe-os fora do repositório ou descreva-os no relatório. Não os adicione a `web/src`.

## Não faça

- **Não altere código** em `web/` nem em `api/`. Não mova textos para catálogos, não mude `literal-scan.test.ts` e não crie exceções. As correções viram tasks depois da revisão do relatório.
- Não traduza nem mude valores vindos da API: valores de enum e dados da API nunca são traduzidos, só os rótulos (`AGENTS.md`).
- Não conte textos de catálogos, testes ou comentários.
- Não faça commit sem aprovação: prepare o relatório e a mensagem de commit (`docs: ...`) e aguarde.

## Critérios de aceite

- [ ] Todas as categorias do item 1 do Escopo foram varridas, e o relatório diz quantos achados cada uma teve, inclusive quando foi zero.
- [ ] Cada achado tem arquivo:linha, texto exato, categoria e proposta. Para texto de interface, o relatório diz se a chave já existe.
- [ ] Os casos de alérgenos, condições e comparações por nome de cargo têm as opções descritas, sem decisão tomada.
- [ ] Cada regra proposta para a varredura informa quantos achados ela traria e quantos seriam falsos positivos.
- [ ] O plano de tasks divide a correção em entregas pequenas, de poucos minutos de revisão cada.
- [ ] Nenhum arquivo fora de `docs/reviews/` foi alterado.

## Comandos úteis

- Testes do front: `npm run test` em `web/`. A varredura atual está em `src/test/literal-scan.test.ts`, e a paridade em `src/i18n/__tests__/locales.test.ts`.
- Busca em vários arquivos: no zsh, `--include=*.vue` sem aspas falha com "no matches found". Use `--include='*.vue'` ou `find ... | xargs grep`.
- Em expressões com acentos, o `grep -E` pode falhar com "Invalid collation character". Use `grep -P` ou um script Python.
