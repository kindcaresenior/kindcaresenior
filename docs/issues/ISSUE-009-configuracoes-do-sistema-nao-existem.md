# ISSUE-009 — Não existe armazenamento nem tela de "Configurações" do sistema

**Status:** Corrigida (2026-11-22)
**Tipo:** funcionalidade nova (API e frontend); pré-requisito da ISSUE-008 e do fuso horário das unidades
**Registrada em:** 2026-11-20

## Contexto

O menu lateral já tem o item "Configurações", mas ele é só um espaço reservado: `web/src/components/AppSidebar.vue` define `{ labelKey: "common.nav.settings", icon: "settings", to: null }`, sem rota nem página. Na API não há tabela, model, endpoint nem Policy de configurações. Hoje os parâmetros ficam em `.env` e `config/*.php`, por exemplo `MEDICATION_LATE_TOLERANCE_MINUTES` (30) e `ON_CALL_TIMEZONE`.

## O que precisa ser configurável (primeira versão)

| Configuração | Uso | Padrão atual |
|---|---|---|
| Antecedência para aplicar a dose (minutos) | Janela de aplicação (ISSUE-008) | não existe (a decidir) |
| Tolerância de atraso da dose (minutos) | A dose vira `late` | 30 (`MEDICATION_LATE_TOLERANCE_MINUTES`) |
| Fuso horário padrão das unidades | Pré-preenche o fuso ao cadastrar uma unidade; cada unidade pode ter o seu | `America/Sao_Paulo` (hoje só no plantão, `ON_CALL_TIMEZONE`) |

A tela é extensível: novos parâmetros entram sem nova tela.

## Proposta

**API (primeiro)**
1. Tabela `system_settings` (chave única, valor JSON, `updated_by`, timestamps) e um service que lê e grava com cache e validação por chave (tipo, mínimo, máximo; fuso válido).
2. Quando não houver valor salvo, usar o padrão de `config/*.php` (nada muda em instalações existentes).
3. Endpoints `GET /settings` e `PUT /settings`, **somente `admin`** (Policy própria, nunca checagem manual de papel no controller), com FormRequest por endpoint.
4. Auditoria das alterações pelo evento existente (`RecordModified`), sem criar classe de evento nova. Atenção: `audit_logs.model_id` é inteiro, então usar o id da linha da configuração, nunca o nome da chave (isso já quebrou a auditoria dos relatórios).
5. Mensagens e valores de enum em inglês.

**Web**
6. Página de Configurações ligada ao item de menu existente (hoje `to: null`), rota com `roles: ["admin"]`, textos nos catálogos i18n (pt-BR e en, com paridade).
7. Formulário por seção (Medicações: janela de aplicação; Unidades: fuso padrão), com validação, mensagens de erro traduzidas e confirmação de salvamento.

## Decisões necessárias

1. **Escopo:** as configurações valem para o sistema inteiro, ou algumas poderiam ter valor por unidade (override)? A proposta parte do sistema inteiro.
2. **Janela:** configurar só a antecedência, ou também a tolerância de atraso (proposta: as duas, na mesma seção)?
3. **Fuso das unidades:** deslocamento fixo (ex.: `-03:00`) ou fuso IANA (`America/Sao_Paulo`). Está pendente na tarefa de fuso horário (outro agente); esta issue deve seguir a decisão dela.

## Decisões da implementação (2026-11-22)

* Configurações valem para o sistema inteiro (sem override por unidade). A janela inclui antecedência **e** tolerância de atraso.
* Antecedência sem valor salvo: **30 min** (ver ISSUE-008); tolerância de atraso: 30 min; fuso: `America/Sao_Paulo`. O fuso agora é usado para interpretar os horários das doses: `first_dose_time`/`frequency_times` são hora de parede nesse fuso e `scheduled_at` é gravado em UTC; "hoje" e o filtro por dia da agenda seguem o dia nesse fuso, e o agendador gera as doses de hora em hora (idempotente). Doses geradas antes dessa correção ficam deslocadas até serem ressincronizadas (editar a prescrição ressincroniza as doses de hoje).
* **Auditoria (versão mínima):** um `RecordModified` por configuração que **mudou**, com o id da linha. Salvar sem mudanças não gera evento. Registrar valor antigo e novo exigiria coluna `changes` em `audit_logs` e campo no evento; fica como melhoria futura.
* A tela mostra erro de validação **por campo**, traduzido; falhas que não são 422 usam o aviso geral.
* Fora do que foi feito: cache de leitura (cada leitura vai ao banco, o que garante "vale imediatamente") e `PUT` parcial (as 3 chaves são obrigatórias).

## Critérios de aceite

* [x] Só `admin` lê e altera as configurações; os demais papéis recebem 403.
* [x] Valores inválidos são recusados com 422 e mensagem traduzida na tela.
* [x] Sem valor salvo, o comportamento atual é preservado (padrões de `config/*.php`).
* [x] Toda alteração gera registro de auditoria com o usuário.
* [x] A mudança da janela de aplicação vale imediatamente na API e na agenda, sem reiniciar serviços.
* [x] Testes de Policy, validação, auditoria e isolamento; `docker compose exec api php artisan test`, `./vendor/bin/pint --test`, `npm run test`, `npm run lint` e `npx vue-tsc --noEmit` passam.

## Fora do escopo

* Mover todos os parâmetros do `.env` para o banco. Só os listados acima.
* Configurações por unidade, até haver decisão (item 1).
* Permissões diferentes de `admin`.
