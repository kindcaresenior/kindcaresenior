# TASK-749 — Ícone dos registros de saúde escolhido por trecho do texto

**Status:** Planejada — aguardando decisão.\
**Branch:** `fix/TASK-749-health-condition-icons`\
**Depende de:** nada.\
**Origem:** relatório da [TASK-744](completed/TASK-744-hardcoded-text-audit.md), seção 3.2, e exceção da varredura de script ([TASK-746](completed/TASK-746-script-text-scan-rules.md)).\
**Referências:** `web/src/modules/residentes/views/sections/HealthRecordsSection.vue` (`getConditionIcon`), `api/app/Enums/HealthRecordCategory.php`, `api/database/migrations/2026_08_25_000003_create_health_records_table.php`, `web/src/test/literal-scan.test.ts` (`SCRIPT_TEXT_EXCEPTIONS`).

## Contexto

Na aba **Saúde** do residente, cada registro mostra um ícone. Quem escolhe o ícone é `getConditionIcon(condition)`: ele procura **16 trechos em português** no texto livre da condição.

| Trechos procurados | Ícone |
|---|---|
| `hipertens`, `cardio`, `coraç`, `press` | `monitor_heart` |
| `diabet`, `glicem`, `sangue` | `bloodtype` |
| `alzheimer`, `cognit`, `demên`, `neuro` | `neurology` |
| `pulm`, `respirat`, `asma` | `pulmonology` |
| `rim`, `renal` | `nephrology` |
| Nenhum | `medical_information` (genérico) |

O registro já tem um campo `category` (`diagnosis`, `surgery_hospitalization`, `exam`, `other`). Esse campo guarda o **tipo** do registro, não o sistema do corpo, e não serve para escolher o ícone.

### Problemas

1. **Ícone errado (clínico):** a busca é por trecho, e alguns trechos são curtos.
   - `"press"` casa com **"depressão"**, que ganha o ícone de coração;
   - `"rim"` casa com **"primário"** ("hipotireoidismo primário"), que ganha o ícone de rim.
2. **Ícone ausente:** grafias sem o trecho ("insuficiência cardíaca" não contém `cardio`), siglas ("ICC", "DM2", "DPOC") e texto em outro idioma caem no genérico.
3. **Lógica no texto:** a regra depende do português do dado. A varredura da TASK-746 mantém `"coraç"` e `"demên"` como exceção até esta decisão.

## Opções

| Opção | Como fica | Prós | Contras |
|---|---|---|---|
| **A. Manter** | Nada muda; a exceção vira permanente | Nenhum trabalho | Continua mostrando ícone errado |
| **B. Corrigir a busca no front (recomendada agora)** | Comparar palavras inteiras ou início de palavra, sem acento e sem diferenciar maiúsculas, conforme a lista do escopo. Siglas comuns entram na lista (`ICC`, `DM`, `DPOC`, `AVC`). A lista sai do componente para `residentes/domain/` com testes | Evita os falsos positivos identificados; cobre siglas; tarefa pequena, sem API | A regra continua dependendo do português do texto; a lista vira dado de domínio documentado e pode precisar de exceção na varredura |
| **C. Sistema do corpo vindo da API** | Campo novo `body_system` (enum: `cardiovascular`, `endocrine`, `neurological`, `respiratory`, `renal`, `other`) no registro de saúde. Quem cadastra escolhe no formulário, com sugestão automática pelo texto, e o ícone vem do campo | Independe do idioma; não erra; ajuda relatórios | Migração com preenchimento dos registros antigos; campo a mais no formulário; task de API e front |

## Decisão

**Pendente.** Recomendação: **B** agora. **C** só se o sistema do corpo for útil para relatórios; nesse caso, vira uma task própria.

## Escopo (se a decisão for B)

- Mover a regra para `web/src/modules/residentes/domain/conditionIcon.ts`, como função pura, com a lista de termos em uma constante comentada como **dado de domínio em português**.
- **Comparação:** normalizar texto e termos para minúsculas e sem acentos antes de comparar. O `\b` do JavaScript usa caracteres de palavra ASCII: para os termos portugueses desta lista, use-o somente após remover os acentos. Não casar trechos soltos no meio de uma palavra.
- **Lista revista:**
  - início de palavra: `hipertens`, `cardio`, `cardiac`, `coraç`, `diabet`, `glicem`, `alzheimer`, `cognit`, `demên`, `neuro`, `pulm`, `respirat`, `renal`;
  - palavra inteira: `rim`, `rins`, `asma`, `sangue` e as siglas `ICC`, `DM`, `DM2`, `DPOC`, `AVC`, `IRC`;
  - expressão inteira: `pressão arterial`, com limites de palavra no início e no fim. Não usar `press` isoladamente.
  - Mapeamento das siglas: `ICC` → coração; `DM` e `DM2` → sangue; `DPOC` → pulmão; `AVC` → neurologia; `IRC` → rim. Os demais termos seguem os ícones da tabela acima, com `cardiac` e `pressão arterial` no grupo de coração e `rins` no de rim.
- `HealthRecordsSection.vue` passa a usar a função.
- `literal-scan.test.ts`: a exceção de `HealthRecordsSection.vue` sai. Se a lista nova for acusada, a exceção vai para `domain/conditionIcon.ts`, com o motivo "termos clínicos em português usados como dado de domínio".

## Testes (Vitest)

- `conditionIcon`:
  - "Hipertensão arterial", "Insuficiência cardíaca" e "ICC" → coração;
  - "Depressão" → genérico, e **não** coração;
  - "Hipotireoidismo primário" → genérico, e **não** rim;
  - "Doença renal crônica" e "IRC" → rim;
  - "DPOC" e "Asma" → pulmão;
  - "Alzheimer", "Demência" e "AVC" → neurologia;
  - "DM2" e "Diabetes" → sangue;
  - siglas dentro de outras palavras não devem casar; testar também diferenças de maiúsculas e acentos;
  - "Fratura de fêmur" → genérico.
- `HealthRecordsSection`: o cartão mostra o ícone da função.
- Varredura de script verde sem a exceção antiga e, somente se necessário, com a nova exceção justificada.

## Critérios de aceite

- [ ] "Depressão" e "hipotireoidismo primário" não ganham ícone de coração ou de rim.
- [ ] Siglas comuns ganham o ícone certo.
- [ ] A regra está em `domain/` e coberta por testes; a exceção antiga foi removida e uma nova só existe se a varredura a exigir, com o motivo documentado.

## Fora do escopo

- O campo `body_system` na API (opção C).
- Tradução do texto da condição: é dado clínico e não se traduz (`AGENTS.md`).
