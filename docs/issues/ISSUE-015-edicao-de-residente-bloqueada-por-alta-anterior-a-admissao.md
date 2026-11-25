# ISSUE-015 — Edição de residente bloqueada por data de alta anterior à admissão

**Status:** Aberta  
**Tipo:** bug (dados + frontend/backend validation)  
**Encontrada em:** 2026-11-25, ao editar `/residentes/17/editar`  
**Relacionada:** `api/app/Http/Requests/UpdateResidentRequest.php`, `web/src/modules/residentes/views/ResidentFormView.vue`

## Problema

Ao editar um residente cuja `discharge_date` (data de alta) está anterior à `admission_date` (data de admissão), o save falha com 422 e a UI exibe:

> "O campo Data de alta deve conter uma data igual ou posterior a admission date."

O bloqueio acontece em qualquer edição do residente (ex.: alterar nome/quarto), mesmo sem tocar em datas. Na tela `/residentes/17/editar` isso impede salvar qualquer alteração.

## Evidência (resident 17)

Consulta em `api` (`Resident::withoutGlobalScopes()->find(17)`):

```json
{
  "id": 17,
  "name": "Máximo Gonçalves Uchoa",
  "admission_date": "2023-07-16",
  "discharge_date": "2013-09-05",
  "status": "active",
  "facility_id": 1
}
```

A alta (`2013-09-05`) é anterior à admissão (`2023-07-16`), violando a regra de negócio esperada.

## Causa raiz

Há dois fatores combinados:

1. **Inconsistência de dados no banco.** Existem residentes com `discharge_date < admission_date`. A validação atual impede criar/atualizar esse estado, mas os registros já existem (seed/import/dado legado anterior à regra — origem a confirmar).

2. **O formulário de edição reenvia `discharge_date` oculta.** `ResidentFormView.vue` não expõe campo de data de alta, mas monta o payload com o valor armazenado:
   - `web/src/modules/residentes/views/ResidentFormView.vue:574`
   - `discharge_date: isEditing.value ? currentResident.value?.discharge_date ?? null : null`
   O `admission_date` enviado vem do input editável (`YYYY-MM-DD`); `discharge_date` vem do modelo carregado da API (ISO8601, via `ResidentResource`). O Laravel aceita ambos como `date`, mas `after_or_equal:admission_date` falha na comparação.

3. **Regra de validação (backend, correta em si):**
   - `api/app/Http/Requests/UpdateResidentRequest.php:24` — `discharge_date` `after_or_equal:admission_date`
   - `api/app/Http/Requests/StoreResidentRequest.php:25` — mesma regra

## Outros residentes afetados

Mesma consulta (`whereNotNull(discharge_date).whereColumn(discharge_date, '<', admission_date)`):

| id | nome | admissão | alta | status | facility |
|---:|---|---:|---:|---|---:|
| 6 | Thales Eric Duarte Sobrinho | 1998-08-02 | 1996-07-13 | active | 1 |
| 7 | Dr. César Flores Filho | 1998-04-05 | 1978-04-20 | active | 1 |
| 17 | Máximo Gonçalves Uchoa | 2023-07-16 | 2013-09-05 | active | 1 |
| 20 | Sr. Victor Vieira Barros Jr. | 2002-09-30 | 1980-03-02 | pre_admission | 1 |
| 25 | Dayana Lira | 2020-02-07 | 2017-06-06 | active | 1 |
| 27 | Emilly Franco Jr. | 1982-01-18 | 1980-10-26 | active | 1 |
| 31 | Dr. Clara Godói | 2011-03-06 | 1989-11-15 | active | 1 |
| 33 | Sra. Melinda Mila Vasques | 2026-04-20 | 2024-02-25 | active | 1 |

Total: 8 residentes (todos facility 1, no estado atual do banco local).

## Efeito colateral de i18n (menor)

A mensagem exibida mistura PT/EN: "... igual ou posterior a **admission date**". Causa: `web/src/shared/errors.ts` usa o padrão `errors.validation.afterOrEqual` com `{date: m[2]}` (valor bruto capturado da mensagem Laravel), sem localizar o parâmetro `date` via `common.fields`. O campo `field` é localizado corretamente (`Data de alta`). Ver `web/src/i18n/catalogs/pt-BR/errors.ts:61`.

## Direção sugerida

Tratar dados e UX juntos:

- **Dados:** identificar origem da inconsistência (seed/factory/import/legado). Corrigir os registros afetados com migração de dados segura ou script auditado, definindo regra clara (ex.: limpar `discharge_date` inválida, ou corrigir para valor consistente) — com cuidado para não apagar informação clínica/administrativa sem critério.
- **Frontend:** expor `discharge_date` no formulário de residente (criar/editar) com validação client-side coerente com backend, ou ao menos permitir limpar/corrigir quando inválida. Não reenviar silenciosamente um valor inválido que o usuário não consegue editar.
- **Backend:** manter a regra `after_or_equal:admission_date`; considerar validação cruzada também quando `admission_date` é alterada em update (hoje a regra compara contra o valor enviado; confirmar comportamento com `sometimes`/payload parcial). Adicionar teste de regressão.
- **i18n:** localizar o parâmetro `{date}` em `afterOrEqual/before/after/beforeOrEqual` quando ele corresponder a um campo conhecido (`common.fields.*`), evitando "admission date" em PT-BR.

## Critérios de aceite

- [ ] Residentes com `discharge_date < admission_date` são identificados e corrigidos/migrados com critério documentado.
- [ ] É possível editar `/residentes/17/editar` (e os demais afetados) sem erro 422 indevido.
- [ ] O formulário de residente permite visualizar/editar/limpar `discharge_date` (ou oferece caminho claro de correção), com validação `discharge_date >= admission_date`.
- [ ] Atualizar `admission_date` para depois da `discharge_date` existente é bloqueado com mensagem clara e localizada.
- [ ] Mensagem de validação `afterOrEqual` não exibe nome de campo interno em inglês quando o campo tem tradução em `common.fields`.
- [ ] Testes cobrem: update de residente com datas válidas, rejeição de alta anterior à admissão, e regressão do caso com `discharge_date` previamente persistida.
- [ ] `php artisan test`, `./vendor/bin/pint --test`, `npm run test`, `npm run lint` passam.
