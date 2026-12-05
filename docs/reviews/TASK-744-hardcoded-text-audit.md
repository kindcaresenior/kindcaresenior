# TASK-744 — Revisão (só análise): textos fixos que escapam da varredura

> **Estado: concluída (análise), revisada em 2026-11-30.** O único arquivo criado é este relatório.
>
> **Revisão (2026-11-30).** Correções feitas depois da conferência no código:
> - a afirmação de que "insuficiência cardíaca" cai em `cardio` estava errada ("cardíaca" não contém `cardio`);
> - faltava o risco de **ícone errado** nas condições: `"press"` casa com "depressão" e `"rim"` com "primário" (1.4, tabela e 3.2);
> - os totais das seções 1.1, 1.2 e 4.4 não fechavam;
> - o plano da seção 5 foi agrupado em tasks maiores: [TASK-745](../tasks/completed/TASK-745-fix-static-attribute-texts.md) e [TASK-746](../tasks/completed/TASK-746-script-text-scan-rules.md).
>
> Durante a análise, `web/src/modules/residentes/messages.ts` apareceu alterado no working tree: `"+ Adicionar registro"` → `"Adicionar registro"`, só em pt-BR. A alteração não faz parte desta análise e não foi commitada. A correção, com o en, entrou no escopo da TASK-745.
>
> **Baseline da análise:** branch `fix/TASK-743-medications-template-literals`, commit `be6c236` (`develop`) **com as alterações ainda não commitadas da TASK-743** no working tree (`literal-scan.test.ts`, `modules/medications/messages.ts`, views e testes de medications). A TASK-743 só move textos de medications para o catálogo; nenhum achado desta auditoria está em texto que a TASK-743 toca, então os números valem para o estado pós-merge. A varredura atual passa nos dois modos: `npx vitest run src/test/literal-scan.test.ts` → 5 testes verdes.

## 1. Resumo

### 1.1 Totais por área varrida (item 1 do Escopo)

| # | Área | Candidatos encontrados | Achados reais | Observação |
|---|---|---|---|---|
| 1 | Atributos estáticos com texto (`placeholder`, `title`, `aria-label`, `alt`, props de componentes) | 12 valores | **5 ocorrências / 4 textos** | 1 exceção de marca; 6 ignorados por regra de máscara (`alt=""`, `"0"`, `"00:00"`) |
| 2 | Bindings com literal (`:x="'texto'"`, ternário com texto) | 239 bindings | **0** | Todos são `t()`, `t()` em ternário ou `undefined` |
| 3 | Texto dentro de `{{ }}` | 120 interpolações | **0** | Só nome de ícone, chave de catálogo, `"—"` e `t()` |
| 4 | Strings curtas no `<script>` e em `.ts` | 102 candidatos | **13 textos + 16 radicais em 4 arquivos** (8 alérgenos, 4 cargos, 1 URL provisória; 16 radicais de condição, só 2 deles acentuados) | 1 exceção (nome nativo de idioma); 86 falsos positivos técnicos |
| 5 | Texto em `.ts` que chega à tela (stores, `domain/`, `constants.ts`, `throw`) | 11 `throw new Error` + stores/domínios | **13 textos**: os mesmos da linha 4 (cargos, alérgenos e URL). Os radicais de condição não contam aqui porque não chegam à tela | Nenhum `throw` chega à tela — todos caem em fallback traduzido |
| 6 | Comparações com texto em português | 73 operandos de `case`/`.includes` | **3 pontos / 20 strings** | 53 operandos são enums em inglês (corretos) |
| 7 | Formatação com idioma fixo | 4 `Intl.DateTimeFormat("en-…")` | **0** | Todos usam `formatToParts` para gerar chave de máquina, não para exibir |
| 8 | Textos provisórios (`AJUSTAR`, `TODO`, `lorem`) | 2 | **1** | `LandingView.vue` (href); o `TODO` de `AppSidebar.vue` é comentário |
| — | Diálogos nativos e título de página | 5 `window.confirm`, 1 título | **0** | Todos os `confirm` usam `t()`; título é a marca |

### 1.2 Totais por categoria de classificação

| Categoria | Achados | Detalhe |
|---|---|---|
| **Texto de interface** | **5 ocorrências / 4 textos** | 2 `aria-label` (1 com chave já existente), 1 placeholder de CRM, 1 placeholder de telefone (2 ocorrências) |
| **Texto provisório** | **1** | `GITHUB_URL` da landing (usado como `href`, não renderizado) |
| **Lógica dependente do idioma** | **3 pontos / 20 strings** | 4 nomes de cargo (`funcionarios/domain.ts`), 16 radicais de condição (`HealthRecordsSection.vue`) |
| **Caso que pede decisão (dado × rótulo)** | **8 strings** | Lista de sugestões de alérgenos (`AllergiesSection.vue`) |
| **Marca, sigla ou unidade (exceção)** | **3** | `KindCareSenior`, `Português (BR)`, `English` |
| **Dado ou valor técnico (falso positivo, descartado)** | **~149** (não são achados) | ~86 strings + 6 atributos + 4 `Intl` + 53 comparações de enum |
| **Formatação com idioma fixo** | **0** | — |

### 1.3 Totais por módulo (só achados e exceções)

| Módulo / pasta | Texto de interface | Provisório | Lógica dependente | Decisão | Exceção |
|---|---|---|---|---|---|
| `components/` (shell) | — | — | — | — | 1 (`KindCareSenior`) |
| `i18n/` | — | — | — | — | 2 (nomes de idioma) |
| `modules/emergency/` | 3 ocorrências (2 textos) | — | — | — | — |
| `modules/funcionarios/` | 1 | — | 4 strings | — | — |
| `modules/landing/` | — | 1 | — | — | — |
| `modules/medications/` | 1 | — | — | — | — |
| `modules/residentes/` | — | — | 16 strings | 8 strings | — |
| `shared/`, `test/` | — | — | — | — | — |

### 1.4 Os três problemas mais importantes

1. **Lista de sugestões de alérgenos é dado, não rótulo, e está em português no código** (`AllergiesSection.vue:41-48`). São 8 textos visíveis no autocomplete do modal de alergia que, ao serem escolhidos, viram o `name` salvo no prontuário. Traduzir a lista mudaria o dado gravado. É o único caso em que a decisão (catálogo na API × exceção documentada) bloqueia qualquer correção de i18n; o código já registra a intenção ("NÃO são texto de UI") em comentário, mas a varredura não tem como saber disso.
2. **O ícone do registro de saúde é escolhido por 16 radicais em português** (`HealthRecordsSection.vue:56-85`), incluindo os acentuados `"coraç"` (linha 61) e `"demên"` (linha 72). O texto vem livre da API. Há dois riscos:
   - **ícone ausente:** em inglês, com siglas ("ICC", "DM2", "DPOC") ou com grafias que não contêm o radical ("insuficiência cardíaca" **não** contém `cardio`), o cartão usa o ícone genérico;
   - **ícone errado:** a busca é por trecho, e alguns trechos são curtos. `"press"` casa com **"depressão"** (ícone de coração) e `"rim"` casa com **"primário"** (ícone de rim), por exemplo "hipotireoidismo primário".

   É lógica de domínio escondida em comparação de texto, e o segundo risco mostra informação clínica errada no ícone.
3. **A cor do badge de cargo depende do nome do cargo vindo da API** (`funcionarios/domain.ts:3-7`: `"enfermeiro"`, `"enfermeiro chefe"`, `"cuidador"`, `"cuidador sênior"`). Cargos são texto livre cadastrado pela instituição; renomear para "Enfermeiro(a)" ou "Técnico de enfermagem" faz o badge cair no cinza padrão. Não há `code`/enum de cargo na API, e o mesmo nome é exibido ao lado do badge.

Os problemas 1–3 são os "casos que pedem decisão" da seção 3. Os textos de interface (1.2) são correções pequenas e sem ambiguidade.

## 2. Tabela de achados

Ordenada por módulo. "Onde aparece" indica rota/componente e quando o texto é exibido.

| # | arquivo:linha | Texto exato | Onde aparece na tela | Categoria | Proposta | Observação |
|---|---|---|---|---|---|---|
| 1 | `web/src/components/AppSidebar.vue:182` | `title="KindCareSenior"` | Sidebar colapsada (`/dashboard` etc.), tooltip ao passar o mouse/focar no logo da marca | Marca | **Exceção** já coberta pela allowlist de texto de template (`KindCareSenior`) | Marca do produto; o `sr-only` irmão (linha 184) já é allowlistado. Estender a exceção a atributos resolve |
| 2 | `web/src/i18n/index.ts:30` | `"Português (BR)"` | Card de idioma em `/configuracoes` | Marca/sigla (nome nativo) | **Exceção** documentada | Nome do idioma é exibido no próprio idioma por convenção; não se traduz |
| 3 | `web/src/i18n/index.ts:31` | `"English"` | Idem | Marca/sigla (nome nativo) | **Exceção** documentada | Idem |
| 4 | `web/src/modules/emergency/views/EmergencyContactFormView.vue:216` | `placeholder="142.890/SP"` | `/sos/contatos/novo` e `/sos/contatos/:id/editar`, campo **CRM** do bloco "Dados do médico" (só quando o tipo é médico) | Texto de interface (formato regional) | **Chave nova:** `emergency.form.crmPlaceholder` (pt-BR e en com o mesmo valor) | Já existe `emergency.form.crmFormat` ("Informe o CRM no formato 142.890/SP.") na mensagem de erro; falta a chave do placeholder |
| 5 | `web/src/modules/emergency/views/EmergencyContactFormView.vue:253` | `placeholder="(11) 90000-0000"` | Mesmas rotas, campo **Telefone** | Texto de interface (formato regional) | **Chave nova:** `emergency.form.phonePlaceholder` | Máscara `emergencyPhoneMask` já é brasileira; o exemplo acompanha |
| 6 | `web/src/modules/emergency/views/EmergencyContactFormView.vue:269` | `placeholder="(11) 90000-0000"` | Mesmas rotas, campo **WhatsApp** (desabilitado quando "mesmo do telefone") | Texto de interface (formato regional) | Mesma chave de #5 | Mesmo valor, segunda ocorrência |
| 7 | `web/src/modules/funcionarios/views/EmployeeFormView.vue:612` | `aria-label="Trilha de navegação"` | `/funcionarios/novo` e `/funcionarios/:id/editar`; lido por leitor de tela no `<nav>` do breadcrumb | Texto de interface | **Chave existente:** `employees.form.breadcrumbAriaLabel` (pt-BR "Trilha de navegação", en "Breadcrumb") | A mesma chave já é usada em `EmployeeDetailView.vue:125`, `UserFormView.vue:305`, `ResidentFormView.vue:7` |
| 8 | `web/src/modules/landing/views/LandingView.vue:11` | `"<AJUSTAR: URL do repositório no GitHub>"` | `/` (landing pública); vira `href` de 5 links "GitHub" (nav, menu mobile, CTA do hero, bloco CTA e rodapé) | Texto provisório | Trocar pela URL definitiva (decisão de produto) | **Não é renderizado como texto**: o valor aparece só no `href`; o efeito visível é navegação para URL relativa inválida. O comentário da linha 10 confirma que é placeholder |
| 9 | `web/src/modules/medications/views/StockEntryView.vue:190` | `aria-label="breadcrumb"` | `/medicamentos/entrada-estoque`; lido por leitor de tela no `<nav>` do breadcrumb | Texto de interface | **Chave nova:** `medications.stockEntry.breadcrumbAriaLabel` (pt-BR "Caminho de navegação", en "Breadcrumb") | Está em inglês fixo hoje. Não há chave equivalente em `modules/medications/messages.ts` (só `stockEntry.breadcrumb` = "Entrada de Estoque", que é o rótulo visível) |
| 10 | `web/src/modules/residentes/views/sections/AllergiesSection.vue:41-48` | `"Dipirona"`, `"Penicilina"`, `"Amendoim"`, `"Leite"`, `"Glúten"`, `"Pólen"`, `"Látex"`, `"Frutos do mar"` | Detalhe do residente → aba **Alergias** → modal "Nova alergia"; sugestões do `<datalist id="allergy-catalog">` no campo nome | **Caso que pede decisão** (dado × rótulo) | Ver seção 3.1 — **não decidir aqui** | O próprio código comenta (linhas 37-39) que são dado digitado e vão para o banco. O `name` salvo é exatamente o texto escolhido |
| 11 | `web/src/modules/residentes/views/sections/HealthRecordsSection.vue:59-80` | 16 radicais: `"hipertens"`, `"cardio"`, `"coraç"`, `"press"`, `"diabet"`, `"glicem"`, `"sangue"`, `"alzheimer"`, `"cognit"`, `"demên"`, `"neuro"`, `"pulm"`, `"respirat"`, `"asma"`, `"rim"`, `"renal"` | Detalhe do residente → aba **Saúde**; ícone de cada cartão de registro (não é texto, é o `material-symbols` do cartão) | **Lógica dependente do idioma** | Ver seção 3.2 — **não decidir aqui** | O `condition` é texto livre da API e é exibido cru na linha 293; só o ícone depende da comparação. Acentuados nas linhas 61 e 72. Trechos curtos dão ícone errado: `"press"` em "depressão", `"rim"` em "primário" |
| 12 | `web/src/modules/funcionarios/domain.ts:3-7` | `case "enfermeiro"`, `case "enfermeiro chefe"`, `case "cuidador"`, `case "cuidador sênior"` | `/funcionarios` (linhas 302 e 369 da view) e `/funcionarios/:id` (linha 188); classe do badge — o texto exibido é `position.name`, vindo da API | **Lógica dependente do idioma** | Ver seção 3.3 — **não decidir aqui** | `employeePositionBadgeClass()` só devolve classe CSS; o risco é a cor cair em `badge-muted`. Não há seed de cargos em `api/database`; cargos são texto livre |

### 2.1 Falsos positivos confirmados (não entram na tabela de achados)

| Tipo | Ocorrências | Por que a varredura não deve acusar |
|---|---|---|
| Valores de enum da API (`"manha"`, `"tarde"`, `"noite"`, `"level_1"`, `"full_100"`, `"severe"`, `"active"`, `"administered"`…) | ~53 comparações + arrays de constantes | São o valor que a API devolve/espera; o rótulo vem de `labelKey`/`t()` (regra do `AGENTS.md`) |
| Classes CSS e seletores (`"badge badge-success"`, `"text-primary"`, `"[role='menuitem']"`, `"button, input…"`) | dezenas | Sem conteúdo linguístico |
| Nomes de modelo (`"App\\Models\\Medication"`…), MIME (`"image/png"`), timezones (`"America/Sao_Paulo"`), chaves (`"update:modelValue"`, `"medications.stockUnit.ml"`) | dezenas | Contratos técnicos |
| `shared/errors.ts` — ~60 mensagens em inglês usadas como **chave** de `API_MESSAGE_KEYS` | 23 caíram no filtro de strings curtas | O arquivo já está em `ALLOWLIST_FILES` (`literal-scan.test.ts:11`); a mensagem em inglês é o dado vindo da API e é mapeada para `errors.api.*` |
| `throw new Error("Resident changed")` (10×) e `("No schedule loaded")` (1×) | 11 | Controle interno de corrida. O `catch` de `staff-schedule` usa `scheduleErrorMessage(...)`, que sem `response.data.message` cai em `staff.schedule.messages.copyError`; nada é exibido |
| `"ml"` em `modules/medications/constants.ts:84` | 1 | É o **valor** do enum de unidade (vai para a API); o rótulo é `medications.stockUnit.ml` = "Mililitros (ml)" |
| `"0"` / `"00:00"` (placeholders numéricos) e `alt=""` | 6 | Máscara/valor neutro; `alt=""` é o correto para imagem decorativa |
| `Intl.DateTimeFormat("en-US"/"en-CA"/"en-GB")` em `emergency/domain.ts:188,190` e `reports/components/charts/scales.ts:89,117` | 4 | Usam `formatToParts` para montar `YYYY-MM-DD`/`HH:mm`/chave de dia; não formatam nada exibido ao usuário |
| `test/appRouter.ts:7` (`<div />`) | 1 | Helper de teste; a task exclui só `test/setup.ts`, por isso caiu na varredura |
| Comentários com texto em português (`// Painel "Próximas Horas"`, `// "Em atenção"`…) | dezenas | Comentário não é exibido; a varredura já os descarta |

## 3. Casos que pedem decisão

> Nenhuma decisão foi tomada. Cada caso lista as opções com prós e contras e o risco de cada uma.

### 3.1 Alérgenos (`AllergiesSection.vue:41-48`)

O que existe hoje: um `const catalog` com 8 strings em português, renderizado como sugestões de um `<datalist>`. Ao escolher, `form.name` recebe o texto e `onSubmit` envia `{ name: form.name, … }` para a API — ou seja, o rótulo da sugestão **é** o dado gravado. O nome também pode ser digitado livremente (o campo aceita qualquer texto).

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter como dado + exceção documentada na varredura** | Lista continua em pt-BR; nenhuma tradução. A varredura ganha uma exceção com justificativa | Zero mudança de contrato; preserva o prontuário; é o que o código já declara | Sugestões em português mesmo na UI em inglês; usuário pode gravar "Gluten" e "Glúten" como registros distintos |
| **B. Catálogo de alérgenos na API + referência por id/código** | Nova tabela/catálogo (`code` + rótulos por locale) e `resident_allergies.allergen_id`; o front mostra `t()` do código. Texto livre continua permitido como "outro" | Correto a longo prazo; permite relatórios e evita duplicata por acento; i18n real | Migração + API + task maior; dados antigos (texto) precisam de migração/mapeamento; muda o payload |
| **C. Catálogo só para o rótulo (mapa texto→chave no front)** | `catalog` passa a mapear `{ value: "Glúten", labelKey: "residents.allergies.suggestions.gluten" }`; o `<datalist>` precisaria de `<option>` com `label` (suporte irregular entre navegadores) e o valor salvo continua o texto | Resolve a exibição sem tocar a API | `datalist` não separa bem `label` de `value` (o Safari/Chrome variam); a lista deixa de casar com o valor salvo; dois lugares para manter |
| **D. Catálogo de alérgenos na API só para sugestões (sem FK)** | Endpoint devolve `[{ code, label }]` por locale; o front envia o rótulo ou o código | Evita migração de dados existentes | Ainda permite duplicata; não resolve relatório; API ganha i18n (proibido pelo `AGENTS.md` para valores de enum, mas aqui seria catálogo de domínio) |

Risco transversal: qualquer opção que traduza o texto sem mudar o armazenamento cria divergência entre o que o usuário vê e o que fica no prontuário.

### 3.2 Condições de saúde (`HealthRecordsSection.vue:56-85`)

O que existe hoje: `getConditionIcon(condition)` faz `condition.toLowerCase()` e 16 `includes()` em português para escolher um ícone (`monitor_heart`, `bloodtype`, `neurology`, `pulmonology`, `nephrology`, `medical_information`). O `condition` é texto livre salvo pela API e exibido cru no cartão. Não há categoria na API.

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter a heurística + exceção documentada** | Nada muda | Nenhuma mudança de contrato | Em inglês ou com siglas ("ICC", "DM2", "DPOC") cai no ícone genérico; trechos curtos dão ícone errado ("depressão" → coração, "primário" → rim); manutenção escondida |
| **B. API passa a enviar `category` (enum) no registro de saúde** | `category: cardiovascular \| endocrine \| neurological \| respiratory \| renal \| other`; front mapeia enum→ícone em `domain/` | Estável, testável, independente de idioma; melhora relatórios | Exige migração/backfill e decisão de quem classifica (usuário escolhe no formulário?); task de API |
| **C. Lista de radicais por locale no front** | `const STEMS = { "pt-BR": [...], en: [...] }` | Resolve o caso em inglês | Dado do usuário continua livre; qualquer idioma novo exige nova lista; não cobre sinônimos/siglas; mais manutenção que A |

Observação: os 16 radicais incluem termos que não são acentuados nem palavras completas (`"hipertens"`, `"glicem"`, `"respirat"`), então uma varredura automática dificilmente os pega todos — o que reforça que a decisão é de domínio, não de regex.

### 3.3 Comparação por nome de cargo (`funcionarios/domain.ts:1-12`)

O que existe hoje: `employeePositionBadgeClass(positionName)` compara o nome do cargo (texto livre da API) com 4 strings em português para escolher a classe do badge. O texto do badge é o próprio `position.name`. Não há seed de cargos em `api/database`; o admin cadastra o nome.

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter e documentar** | Nada muda | Zero risco; cor é cosmética | Renomear o cargo (ou cadastrar "Enfermeiro(a)", "Téc. enfermagem") faz o badge perder a cor; a comparação quebra em qualquer idioma de dado |
| **B. API passa a enviar `position.code` (enum/slug estável)** | `code: nurse \| head_nurse \| caregiver \| senior_caregiver \| other`; front mapeia código→classe | Estável e testável; permite relatório por categoria; independe do rótulo | Exige campo/migração na API e tela de cadastro de cargo; cargos livres precisam de "outro" |
| **C. Mapear por `position.id` de um seed fixo** | Tabela `id → classe` no front | Simples | Quebra com qualquer cargo novo/instituição diferente; pior que A |

Risco comum: como o mesmo nome é exibido ao lado do badge, uma tradução do **rótulo** não pode ser confundida com o **valor** — a decisão precisa separar `position.name` (exibição) de `position.code` (regra).

## 4. Propostas de regra para a varredura

As regras abaixo foram implementadas em script de apoio (fora do repositório) e executadas no estado atual; os números são reais. A união das regras 2 e 3 é o que cobre as strings curtas.

### 4.1 Regra 1 — Atributos estáticos de texto (varredura de template)

- **Onde entra:** na varredura 2 (`findTemplateTextLiterals`), lendo os atributos de cada tag antes de descartá-la.
- **Passo:** para cada tag, coletar atributos **sem** `:`/`v-bind` cujo nome esteja em `{placeholder, title, alt, aria-label, aria-description, aria-placeholder, label, empty-message, empty-text, confirm-text, cancel-text, hint, description, subtitle, caption, message, summary, legend, loading-text}`. Ignorar valor vazio e valor sem letra **e** sem `(`/`)`/`/`/`-` (máscaras puras como `"0"` e `"00:00"`).
- **Achados hoje:** 5 ocorrências / 4 textos (CRM, telefone ×2, 2 `aria-label`).
- **Falsos positivos:** 0 com a exceção abaixo.
- **Exceções necessárias:** `KindCareSenior` (marca) na allowlist de atributos. `alt=""` e máscaras numéricas são ignorados pela regra, sem exceção.

### 4.2 Regra 2 — Strings curtas com acento ou 2+ palavras (varredura de script/`.ts`)

- **Onde entra:** nova varredura 3, lendo `<script>` de `.vue` e o corpo de `.ts`, **com comentários removidos** (é isso que evita os dezenas de falsos positivos de comentário).
- **Passo:** sinalizar literal de string que tenha (a) caractere acentuado **ou** (b) 2+ palavras de 3+ letras; e que não seja chave (`a.b.c`), URL/caminho, seletor, MIME, timezone, nome de modelo, classe CSS (`badge`, `text-`, `bg-`, `flex`…), nem esteja imediatamente após `throw new Error(`, `console.*(`, `querySelector*(`, `Intl.*(` ou `labelKey:`.
- **Achados hoje:** 10 candidatos → **8 achados** (2 cargos em `domain.ts`, 2 condições, 1 URL provisória, 3 alérgenos acentuados).
- **Falsos positivos:** 1 (`modules/reports/api.ts:610`, artefato do removedor de comentário ao encontrar uma regex com `'`; um parser TS real não produz).
- **Exceções necessárias:** `Português (BR)` (nome nativo de idioma).

### 4.3 Regra 3 — Arrays `const` visíveis no template com itens capitalizados

- **Onde entra:** nova varredura 3 (mesma passada da regra 2).
- **Passo:** para cada `const NOME = [ … ]`, se `NOME` aparece no `<template>` do mesmo arquivo (ou é `export const` importável), sinalizar itens que comecem com maiúscula e tenham 3+ caracteres.
- **Achados hoje:** 9 candidatos → **8 achados** (os 8 alérgenos, inclusive os sem acento que a regra 2 perde: `"Dipirona"`, `"Penicilina"`, `"Amendoim"`, `"Leite"`, `"Frutos do mar"`).
- **Falsos positivos:** 0.
- **Exceções necessárias:** `English` (nome nativo de idioma, em `SUPPORTED_LOCALES`).

> **União das regras 2 e 3:** 16 candidatos → 13 achados reais, 2 exceções (`Português (BR)`, `English`), 1 falso positivo (artefato de regex).

### 4.4 Regra 4 — Comparação com texto em português (varredura de script/`.ts`)

- **Onde entra:** nova varredura 3, restrita a operandos de `===`, `!==`, `.includes(` e `case`.
- **Passo:** sinalizar o literal quando tiver acento **ou** for palavra do dicionário pt (incluindo conector em expressão de 2+ palavras). Não sinalizar enum em inglês (`administered`, `severe`, `active`).
- **Achados hoje:** 6 (4 cargos + `"coraç"` + `"demên"`) de 73 operandos.
- **Falsos positivos:** 0.
- **Exceções necessárias:** nenhuma.
- **Limite conhecido:** pega 6 dos 20 radicais/termos reais; os outros 14 (`hipertens`, `cardio`, `press`, `diabet`, `glicem`, `sangue`, `alzheimer`, `cognit`, `neuro`, `pulm`, `respirat`, `asma`, `rim`, `renal`) são radicais e ficam para a task de decisão (3.2). A regra é um alarme para novos casos, não a correção da heurística.

### 4.5 Regra 5 — Formatação com idioma fixo

- **Onde entra:** nova varredura 3.
- **Passo:** sinalizar `toLocaleDateString/toLocaleTimeString/toLocaleString(` e `Intl.DateTimeFormat/NumberFormat(` com locale literal **cujo resultado seja exibido**. Na prática: sinalizar só quando a chamada não termina em `.formatToParts(` e o locale é diferente do locale da instância.
- **Achados hoje:** 4 candidatos → **0 achados**.
- **Falsos positivos:** 4 (`en-US`, `en-CA`, `en-GB` usados só com `formatToParts` para chave de máquina).
- **Exceções necessárias:** nenhuma se a regra checar `formatToParts`; caso contrário, allowlist dos 4 usos com justificativa.

### 4.6 Regra 6 — Texto provisório

- **Onde entra:** nova varredura 3, com comentários já removidos.
- **Passo:** sinalizar literal que contenha `AJUSTAR`, `TODO`, `FIXME`, `lorem` ou `xxx`.
- **Achados hoje:** 1 (`LandingView.vue:11`).
- **Falsos positivos:** 0 (o `TODO` de `AppSidebar.vue:140` é comentário e some com a remoção; a regra não deve rodar sobre comentários).
- **Exceções necessárias:** nenhuma.

### 4.7 Regra 7 — `{{ }}` e bindings sem `t()`

- **Onde entra:** nas duas varreduras existentes.
- **Passo:** em vez de allowlistar a linha inteira por `\{\{\s*(t|te|d|n)\(` (`literal-scan.test.ts:32`) e por `:(?:class|style|…|title|alt|aria-…)` (`:22`), extrair a expressão, remover as chamadas `t()/te()/d()/n()` e afirmar que não sobrou literal de texto. Para atributos, exigir que todo `:placeholder`/`:title`/`:aria-label`/`:alt` seja `t()` ou `undefined`.
- **Achados hoje:** 0 em 120 interpolações e 239 bindings.
- **Falsos positivos:** 0.
- **Exceções necessárias:** nomes de ícone (`material-symbols`), `"—"` e máscaras.

### 4.8 Resumo das regras

| Regra | Achados | Falsos positivos | Exceções |
|---|---|---|---|
| 1. Atributos estáticos | 5 ocorrências | 0 | `KindCareSenior` |
| 2. Acento / 2+ palavras | 8 | 1 | `Português (BR)` |
| 3. Array `const` visível | 8 | 0 | `English` |
| 4. Comparação em pt | 6 | 0 | — |
| 5. Locale fixo exibido | 0 | 4 (se não checar `formatToParts`) | — |
| 6. Texto provisório | 1 | 0 | — |
| 7. `{{ }}`/bindings sem `t()` | 0 | 0 | ícones, `"—"`, máscaras |

## 5. Plano de tasks

Revisado em 2026-11-30: as correções de uma linha foram agrupadas para que cada entrega tenha tamanho de revisão razoável, e cada regra nova da varredura entra junto com as correções que a deixam verde.

| Ordem | Task | Escopo | Tamanho |
|---|---|---|---|
| 1 | [TASK-745](../tasks/completed/TASK-745-fix-static-attribute-texts.md) — textos fixos em atributos | Os 4 textos de interface da tabela 2 (#4 a #7 e #9), a correção do `"+ Adicionar registro"` (pt-BR e en) e a regra 1 (atributos estáticos) com a exceção `KindCareSenior` | 5 ocorrências + 1 chave ajustada + ~20 linhas de teste |
| 2 | [TASK-746](../tasks/completed/TASK-746-script-text-scan-rules.md) — varredura de `<script>` e `.ts` | Regras 2, 3, 4 e 6, com exceções nomeadas para os casos de decisão (alérgenos, condições, cargos) e para a URL provisória, cada uma citando o que a resolve | ~40 linhas de teste, sem mudança de UI |
| 3 | [TASK-751](../tasks/completed/TASK-751-landing-repository-url.md) — URL do repositório na landing | Opção B: `VITE_REPOSITORY_URL`, com os links ocultos sem ela; removeu a exceção da TASK-746 | 1 linha |
| 4 | [TASK-748](../tasks/completed/TASK-748-allergy-suggestions-from-catalog.md) — alérgenos (3.1) | A API já tem um catálogo global (`allergies`); a task propõe usar ele como fonte das sugestões | 8 textos |
| 5 | [TASK-749](../tasks/completed/TASK-749-health-condition-icons.md) — ícone das condições (3.2) | Opção B: busca por palavra inteira ou início de palavra no front, em `residentes/domain/conditionIcon.ts`. C (`body_system` na API) ficou fora | 16 radicais |
| 6 | [TASK-750](../tasks/completed/TASK-750-position-badge-code.md) — código de cargo (3.3) | Opção B: `code` opcional no cargo (`EmployeePositionCode`), com migração e mapa código → cor no front | 4 strings |

As regras 5 (locale fixo) e 7 (`{{ }}` e bindings sem `t()`) não encontraram nada hoje. Ficam fora por enquanto: podem entrar depois, se aparecer um caso.

## 6. Método

### 6.1 Baseline

```bash
cd web
npx vitest run src/test/literal-scan.test.ts
# Test Files 1 passed (1) / Tests 5 passed (5)
```

A varredura atual tem duas partes (`web/src/test/literal-scan.test.ts`):

1. Linha a linha em `.vue`/`.ts`/`.tsx`, exigindo 8+ caracteres com acento ou 2+ palavras, pulando linhas que casam `ALLOWLIST_PATTERNS` (`class=`, `return`, `throw`, `if (`, `case `, `.método(`, `:title`, `:aria-*`, `{{ t(`…).
2. Nós de texto de template, apagando comentários e `{{ }}`, ignorando `material-symbols` e a allowlist `KindCareSenior`, `SeniorNutri`, `SOS`, `+ ml`.

### 6.2 Scripts de apoio (fora do repositório)

Ficaram em `/tmp/opencode/task744/` (nada foi adicionado a `web/src`):

| Script | O que faz |
|---|---|
| `scan.py` | Levantamento inicial por regex: atributos de texto, interpolações, comparações em pt, `toLocale*`/`Intl.*`, provisórios |
| `strings.py` | Extrai todo literal de `<script>` e `.ts` e agrupa em buckets (`prop-value`, `throw`, `array`, `accented`, `multiword`, `return`, `other`) |
| `candidates.py` | Remove comentários e filtra chaves, classes, MIME, timezones, nomes de modelo, ícones |
| `gaps.py` | Lista atributos estáticos (qualquer nome) e chunks fixos de template string |
| `attrs.py` | Regra 1: atributos de texto conhecidos + bindings com literal |
| `interp.py` | Remove `t()/te()/d()/n()` das interpolações e mostra o que sobra |
| `ui.py` | Lista final de 102 candidatos de `<script>`/`.ts`, já sem comentários |
| `rules.py` | Executa as regras 2, 4, 5 e 6 e imprime contagem e achados |

O removedor de comentários dos scripts é uma máquina de estados que respeita strings e `//`/`/* */`; ele é a razão de os comentários em português (dezenas) não entrarem na contagem. O único artefato (`reports/api.ts:610`) vem de uma regex literal com `'` dentro.

### 6.3 Comandos de conferência usados

```bash
cd web/src

# atributos estáticos de texto (todas as ocorrências, inclusive máscaras)
grep -rnP --include='*.vue' '(placeholder|title|alt|aria-label|aria-description)\s*=\s*"'

# bindings com literal que não sejam t()
grep -rnP --include='*.vue' ':(placeholder|title|aria-label|alt)="[^"]*'"'"''

# confirmações nativas e título de página
grep -rn 'window\.confirm\|window\.alert\|window\.prompt\|document\.title' .

# locale fixo em formatação
grep -rnP 'toLocale(Date|Time)?String\(|Intl\.(DateTimeFormat|NumberFormat)\(' .

# comparações por texto em português
grep -rnP '(\.includes\(\s*|case\s+)["'"'"'][^"'"'"']*[À-ÿ]' .

# provisórios
grep -rn 'AJUSTAR\|TODO\|FIXME\|lorem' --include='*.vue' --include='*.ts' .
```

### 6.4 Limites da análise

- A varredura foi feita sobre a branch da TASK-743 com mudanças não commitadas (ver topo). Como a TASK-743 só afeta medications, os achados de medications (1 `aria-label`) e os demais módulos não mudam.
- Textos montados por concatenação/template string com `${}` não foram tratados como achados se o trecho fixo fosse vazio ou puramente estrutural (`${a} · ${b}`); a varredura de template strings (`gaps.py`) não encontrou texto fixo visível além de `" kcal · "` e `" ml"` (unidade).
- O relatório não decidiu os casos da seção 3 nem alterou `literal-scan.test.ts`.
