# TASK-723b — Registro de peso (API): marcação de erro e correção

**Status:** Concluída\
**Branch:** `feature/TASK-723b-weight-invalidation-api`\
**Referências:** [TASK-723a](TASK-723a-weight-api.md).\
**Continuação:** [TASK-723d](../TASK-723d-weight-history-web.md) (tela do histórico e da marcação).

## Objetivo

Permitir marcar uma pesagem como **erro de registro**, com motivo, sem apagar nada. O registro marcado sai do peso atual, da variação e dos relatórios, mas continua no histórico. A correção marca o registro errado e cria o certo numa ação só.

## Endpoint

`POST /api/residents/{resident}/anthropometric-measurements/{measurement}/invalidate`

```json
{
  "reason": "Digitado 75 no lugar de 57",
  "replacement": { "measured_at": "...", "weight_kg": 57.0, "height_cm": 162, "is_estimated": false, "notes": null }
}
```

- `reason` obrigatório, de 5 a 255 caracteres.
- `replacement` opcional, com as mesmas regras do registro da TASK-723a.
- Preenche `status = entered_in_error`, `invalidated_at`, `invalidated_by` e `invalidation_reason`.
- Com `replacement`, cria o novo registro com `replaces_id` apontando para o marcado. `replaces_id` não está no `$fillable` da TASK-723a: atribuir explicitamente no service, sem abrir o campo para a entrada da API. As duas operações ficam **na mesma transação**: se a criação falhar, nada é marcado.
- Registro já marcado → 422. A marcação **não tem volta**: não existe rota para voltar a `valid`.
- **Pertencimento e unidade:** o residente da rota precisa ser da unidade do usuário, e o registro precisa ser desse residente (`scopeBindings()` na rota). Senão, 404. Essa checagem fica fora da policy, porque o `Gate::before` libera o `admin` sem olhar a unidade.
- **Sem dupla correção:** a marcação é um `UPDATE ... WHERE id = ? AND status = 'valid'` dentro da transação. Se nenhuma linha mudar, o registro já estava marcado: devolve 422 e desfaz a transação, sem criar substituto. Não há trava nem fila: o projeto não trata concorrência no MVP, e essa condição já garante um único substituto.
- Resposta `200` com `data.measurement` para o registro marcado e `data.replacement` para o substituto, ou `null` quando a marcação não inclui correção.

## Efeitos nas consultas

- `latest` (`current` e `previous`) considera só `valid`. Ao marcar o atual, o anterior válido volta a ser o atual sem nenhum passo extra.
- A listagem aceita `include_invalid=true` (ou `1`) para incluir os registros marcados. Por padrão, retorna só os válidos. Cada item do histórico expõe `invalidated_at`, `invalidation_reason` e `invalidated_by` (`id`, `name`).
- **Ligação entre registros**, embutida na resource para a tela não depender de o outro registro estar na mesma página:
  - `replaces: { id, measured_at, weight_kg }` no registro que corrige outro;
  - `replaced_by: { id, measured_at, weight_kg }` no registro marcado que foi corrigido.
  Carregar as duas relações em lote na listagem.
- Toda consulta futura de relatório usa só `valid` (ver TASK-724a e TASK-724b).

## Autorização e auditoria

- Nova ability `invalidate` na `AnthropometricMeasurementPolicy`: `nurse` (inclui `head_nurse`) e `admin`, **listados explicitamente**. Os requests da TASK-723a chamam a policy direto (`app(Policy)->ability()`), sem passar pelo `Gate`, então o `Gate::before` não libera o admin aqui. O `caregiver` continua de fora.
- O `replacement` não exige a ability `create` separada: quem pode marcar pode corrigir.
- `RecordModified` com ação `invalidate` no registro marcado, e `create` no novo registro, quando houver.

## Testes (Pest)

- Marcar sem e com `replacement`; `replaces_id` preenchido.
- `replacement` com peso fora da faixa → 422 de validação, antes de qualquer gravação, e o original continua `valid`.
- **Rollback:** provocar uma falha **depois** da marcação e durante a criação do substituto (por exemplo, um listener `creating` de teste que lança exceção). Conferir que o original voltou a `valid`, sem `invalidated_*`, e que nenhum registro novo existe.
- Marcação com o registro já marcado entre a leitura e o `UPDATE` (simulado marcando direto no banco antes da chamada): 422 e nenhum substituto.
- Marcar duas vezes → 422.
- `latest` depois de marcar o atual e depois de marcar o anterior.
- `include_invalid` com e sem o parâmetro.
- Autorização: `caregiver` recebe 403; `nurse`, `head_nurse` e `admin` passam; **`admin` e `nurse` de outra unidade recebem 404**; registro de outro residente na rota recebe 404.
- Auditoria das duas ações.

## Critérios de aceite

- [x] A marcação exige motivo, é definitiva e não apaga o registro.
- [x] A correção é atômica.
- [x] Registros marcados ficam fora do `latest` e da listagem padrão.
- [x] Só a enfermagem (e o admin) marca.
- [x] `php artisan test` e `pint --test` passam.

## Fora do escopo

- Telas (TASK-723d).
