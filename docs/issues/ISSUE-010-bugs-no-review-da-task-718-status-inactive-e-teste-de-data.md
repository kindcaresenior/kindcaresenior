# ISSUE-010 — Bugs e falha encontrados no review da TASK-718

**Status:** Corrigida (o item 3 foi corrigido na branch `fix/issue-010-home-test-weekday`; os demais foram corrigidos na TASK-718, `eb00eae`, mergeada em `bef2f31`)
**Tipo:** bug (frontend) + bug de teste (datado)
**Encontrada em:** 2026-11-21, no review de código da TASK-718 (branch `feature/TASK-718-frontend-stock-entry-and-medication-edit`)
**Não foi introduzida pela TASK-718:** os três achados principais já existiam na `develop` (verificado em worktree limpo de `develop`, `c7d6bc2`).

## Resumo dos achados

| # | Achado | Severidade | Situação |
|---|---|---|---|
| 1 | Cadastro de medicamento enviava `status: "inactive"` → 422 | média | **Corrigido** (`MedicationCreateView.vue` envia `discontinued`; teste novo) |
| 2 | Badge da Farmácia mostrava "Inativo" para medicamento `discontinued` | baixa | **Corrigido** (usa `medicationStatus.discontinued`; teste novo) |
| 3 | `Home.test.ts` falha aos sábados e domingos (regex do dia da semana) | média (flaky) | **Corrigido** (relógio fixo em sexta, sábado e domingo) |
| 4 | Achados menores da TASK-718 (chaves mortas, validação de quantidade, campo após 409, folgas de teste) | baixa | **Corrigidos** |

Os itens 1, 2 e 4 foram resolvidos no commit `eb00eae` (ajustes do review, antes do merge). O item 3 foi corrigido depois, com o relógio fixado.

---

## Item 3 (corrigido) — `Home.test.ts` falha aos sábados e domingos (teste datado)

**Arquivo:** `web/src/modules/home/__tests__/Home.test.ts:271-278`

```ts
it("exibe a data formatada no locale ativo", () => {
  ...
  // Formato: "sexta-feira, 2 de outubro de 2026" (weekday lowercase no pt-BR)
  expect(label).toMatch(/[a-zà-úç]+-[a-zà-úç]+, \d+ de [a-zà-úç]+ de \d{4}/);
});
```

O regex exige dia da semana **com hífen** (`sexta-feira`, `quarta-feira`). Em português, `sábado` e `domingo` não têm hífen, então o teste falha toda vez que a data do sistema cai nesses dias.

**Sintoma (2026-11-21, um sábado):**

```
FAIL src/modules/home/__tests__/Home.test.ts > Dashboard (HomeView) > exibe a data formatada no locale ativo
expected 'Olá, Mariacalendar_today sábado, 21 de novembro de 2026...' to match
/[a-zà-úç]+-[a-zà-úç]+, \d+ de [a-zà-úç]+ de \d{4}/
 Test Files  1 failed | 109 passed (110)
```

**Confirmada como pré-existente:** o mesmo teste falha em `develop` puro (`c7d6bc2`), em worktree separado — não tem relação com a TASK-718, mas hoje impede o critério "`npm run test` passa" de ficar verde.

**Correção sugerida:** afrouxar o regex para aceitar dia da semana com ou sem hífen, por exemplo `/[a-zà-úç]+(?:-[a-zà-úç]+)?, \d+ de [a-zà-úç]+ de \d{4}/`, ou fixar a data com `vi.setSystemTime()`/`vi.useFakeTimers()` para o teste não depender do relógio da máquina.

**Critérios de aceite:**

* [ ] O teste passa com a data do sistema em qualquer dia da semana (verificar rodando com data simulada em sábado, domingo e um dia com hífen).
* [ ] `npm run test` passa em `web/` de ponta a ponta, sem falha.

---

---

## Fora do escopo

* Alterar `api/`: nenhum dos achados envolve a API.
* Reaproveitar a paginação de `prescriptions/api.ts:listMedications()` (usa `meta.last_page`) dentro de `loadAllMedications()` da TASK-718: observação de consistência, sem bug comprovado.
* Encerrar a ISSUE-003: a paginação do catálogo (web) entrou na TASK-718, mas falta o desempate de ordenação na API; o fechamento é decisão de quem conduz a issue.
