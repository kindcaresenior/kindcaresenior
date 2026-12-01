# TASK-745 — Textos fixos em atributos e varredura de atributos estáticos

**Status:** Concluída (mergeada na `develop`, `9d84da1`).\
**Branch:** `fix/TASK-745-static-attribute-texts`\
**Depende de:** [TASK-743](TASK-743-medications-template-literals.md), já mergeada na `develop`.\
**Origem:** relatório da [TASK-744](../TASK-744-hardcoded-text-audit.md), [`docs/reviews/TASK-744-hardcoded-text-audit.md`](../../reviews/TASK-744-hardcoded-text-audit.md): tabela de achados (#1, #4 a #7 e #9) e regra 1 da seção 4.\
**Referências:** `web/src/test/literal-scan.test.ts` (`findTemplateTextLiterals`, `TEMPLATE_TEXT_ALLOWLIST`), `web/src/modules/emergency/views/EmergencyContactFormView.vue`, `web/src/modules/funcionarios/views/EmployeeFormView.vue`, `web/src/modules/medications/views/StockEntryView.vue`, `web/src/modules/residentes/messages.ts`, `web/src/components/AppSidebar.vue`.

## Contexto

A varredura de textos dos templates (TASK-740) lê só o texto entre as tags. Atributos estáticos com texto visível ou lido por leitor de tela (`placeholder`, `aria-label`, `title`…) passam sem ser vistos. A auditoria da TASK-744 achou cinco ocorrências, de quatro textos:

| Arquivo:linha | Hoje | Correção |
|---|---|---|
| `EmergencyContactFormView.vue:216` | `placeholder="142.890/SP"` (campo CRM) | Chave nova `emergency.form.crmPlaceholder` |
| `EmergencyContactFormView.vue:253` | `placeholder="(11) 90000-0000"` (Telefone) | Chave nova `emergency.form.phonePlaceholder` |
| `EmergencyContactFormView.vue:269` | `placeholder="(11) 90000-0000"` (WhatsApp) | A mesma chave da linha 253 |
| `EmployeeFormView.vue:612` | `aria-label="Trilha de navegação"` | Chave **existente** `employees.form.breadcrumbAriaLabel`, já usada em `EmployeeDetailView`, `UserFormView` e `ResidentFormView` |
| `StockEntryView.vue:190` | `aria-label="breadcrumb"`, em inglês fixo | Chave nova `medications.stockEntry.breadcrumbAriaLabel` (pt-BR "Trilha de navegação", en "Breadcrumb"), como nos outros módulos |

Os exemplos de CRM e telefone seguem o formato brasileiro, porque as máscaras do formulário são brasileiras. Na versão en, as chaves novas têm o **mesmo valor** do pt-BR. Ficam no catálogo para que um idioma futuro possa mudá-las.

### Ajuste pendente em residentes

O botão "Adicionar registro" da aba Saúde (`HealthRecordsSection.vue`) mostra o ícone `add` antes do texto. Por isso, o "+" da chave `residents.healthRecords.actions.add` aparecia duplicado. Durante a TASK-744, o pt-BR foi ajustado no working tree para `"Adicionar registro"`, mas o en continua `"+ Add record"`. Esta task faz a correção completa e a commita.

## Escopo

### 1. Textos

- Trocar os cinco atributos da tabela acima por bindings com `t()`, como `:placeholder="t('emergency.form.crmPlaceholder')"`.
- Criar as chaves novas em pt-BR e en, no `messages.ts` de cada módulo.
- `residents.healthRecords.actions.add`: pt-BR `"Adicionar registro"` e en `"Add record"`, sem o "+".

### 2. Varredura de atributos estáticos (regra 1 da TASK-744)

Em `literal-scan.test.ts`, a varredura de templates passa a ler os **atributos estáticos** de cada tag, antes de descartá-la:

- **Atributos lidos** (sem `:` nem `v-bind`): `placeholder`, `title`, `alt`, `aria-label`, `aria-description`, `aria-placeholder`, `label`, e props de texto dos componentes do projeto (`empty-message`, `hint`, `description`, `subtitle`, `message`). Confira as props em `web/src/shared/components/` e `web/src/components/`, e acrescente as que recebem texto.
- **Ignorados:** valor vazio (`alt=""` é o certo para imagem decorativa) e valor sem nenhuma palavra de duas letras ou mais, como máscaras e números (`"0"`, `"00:00"`).
- **Exceções:** a mesma `TEMPLATE_TEXT_ALLOWLIST` dos nós de texto vale para os atributos. `KindCareSenior` já está nela e cobre o `title` do logo em `AppSidebar.vue`.
- O achado informa a linha do atributo e o texto, no mesmo formato dos nós de texto.

## Testes (Vitest)

Em `literal-scan.test.ts`, com o mesmo estilo dos testes da TASK-740 (trecho de template como string):

- Acusa `aria-label="Trilha de navegação"` e `placeholder="(11) 90000-0000"` estáticos.
- Aceita `:aria-label="t('a.b')"`, `alt=""`, `placeholder="00:00"` e `title="KindCareSenior"`.
- A varredura completa do projeto passa sem achados.

Nas telas:

- `EmergencyContactFormView`: os placeholders de CRM, Telefone e WhatsApp vêm do catálogo. Teste em pt-BR.
- `StockEntryView`: o `aria-label` do breadcrumb é "Trilha de navegação" em pt-BR.
- `HealthRecordsSection`: o botão mostra "Adicionar registro", sem "+" duplicado.
- Paridade pt-BR/en (`locales.test.ts`).

### Comandos

`npm run test`, `npm run lint` e `npm run build` em `web/`.

## Critérios de aceite

- [ ] Os cinco atributos usam `t()`, e as chaves novas existem em pt-BR e en.
- [ ] O botão "Adicionar registro" não mostra "+" duplicado em nenhum idioma.
- [ ] A varredura acusa atributos estáticos com texto, e o projeto passa sem exceções novas.

## Não faça

- Não mexa nos casos que pedem decisão (alérgenos, condições de saúde, cargos) nem na URL da landing. Eles ficam com a [TASK-746](TASK-746-script-text-scan-rules.md) e com as tasks de decisão.
- Não mude as máscaras de CRM e telefone.

## Fora do escopo

- Outros rótulos de catálogo que começam com "+" ao lado de um ícone `add` (por exemplo `employees.form.photo.add`). Se aparecerem, registre numa task própria.
- Varredura de `<script>` e `.ts` ([TASK-746](TASK-746-script-text-scan-rules.md)).
