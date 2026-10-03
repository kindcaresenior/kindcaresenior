## TASK-301-FIX — Remove métodos `label()` não utilizados no backend

### Contexto

Durante a implementação do TASK-301 (NutritionalPrescription), alguns enums incluíram métodos `label()` que retornam strings em português. Isso viola a regra do `AGENTS.md`:

> **English-only in API code**: all enum values, validation rules, error messages, response messages, and code comments in `api/` must be written in English.
>
> **Backend stays English-only**: no `Accept-Language`, no translated enum values, no i18n in `api/`.

O frontend já tem i18n completo via vue-i18n (TASK-600..TASK-607) e **nunca usa** métodos `label()` do backend — ele usa chaves de i18n como `diet_type.general`, `resident.status.labelKey`, etc.

### Resolução (concluída)

**Enums auditados e `label()` removido:**

| Enum | `label()` removido | Usado em algum lugar? |
|---|---|---|
| `DietType` | ✅ Sim | Não |
| `AdministrationRoute` | ✅ Sim | Não |
| `ThickeningLevel` | ✅ Sim | Não |
| `UserRole` | ✅ Sim | Não |
| `WingType` | ✅ Sim | Não |

### Escopo

- ✅ Remover `label()` de todos os enums listados acima
- ✅ Garantir que o frontend usa chaves de i18n (não `label()`)
- ✅ Pint lint passa
- ✅ Todos os testes existentes continuam passando

### O que NÃO foi feito

- Não alterar valores dos enums (eles permanecem em inglês: `general`, `soft`, `oral`, etc.)
- Não mover lógica de label para o frontend (isso já foi feito em TASK-600..607)
- Não adicionar novos métodos de tradução no backend

### Branch

`fix/task-301-fix-remove-unused-labels`
