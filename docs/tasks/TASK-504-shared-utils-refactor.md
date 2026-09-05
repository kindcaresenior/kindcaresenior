# TASK-504 — Refatoração das Utils de Status: Separação de Lógica de Negócio de Utilitários

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Backend**: Laravel 13 (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions) em `api/`
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`

## Motivação e Problema

O arquivo `web/src/shared/utils/index.ts` contém funções que misturam utilitários puros com lógica de negócio e formatação de apresentação:

- `formatDate`: Utilitário puro (OK)
- `statusLabel`: Mapeia status de residente para rótulo em português — **lógica de negócio/ domínio**
- `statusClass`: Mapeia status de residente para classes CSS — **decisão de apresentação**

Problemas:
- Essas funções não são verdadeiramente "shared utilities" — elas são específicas do domínio de residentes
- Estão em um local genericidade que dificulta a localização e manutenção
- Se outra entidade (ex: Medication) precisar de regras similares, haverá duplicação
- Misturam formatação de apresentação (classes CSS) com lógica de domínio
- Qualquer mudança no domínio de residentes afeta um utilitário "genérico"

## Escopo da Tarefa

### 1. Frontend (`web/`)

#### A. Análise e Mapeamento
- Identificar todos os usos de `statusLabel` e `statusClass` em `web/src/`
- Mapear quais componentes e views utilizam essas funções
- Verificar se existem regras de status similares para outras entidades

#### B. Separação de Responsabilidades
- Mover `statusLabel` para dentro do módulo de residentes (domínio ou helpers específicos)
- Mover `statusClass` e `statusBadge` para os componentes que realmente precisam (ou um helper de apresentação)
- Garantir que `formatDate` permaneça como utilitário puro em `shared/utils`

#### C. Refatoração
- Atualizar todos os imports afetados
- Manter compatibilidade retroativa durante a transição
- Adicionar testes unitários para as novas localizações

#### D. Documentação
- Atualizar o AGENTS.md com diretrizes sobre quando algo deve ser considerado "shared" vs "feature-specific"
- Documentar padrão de separação entre utilitários puros e lógica de domínio

## Critérios de Aceite

1. **Separação Completa**:
   - [ ] `statusLabel` foi movido para o módulo residentes (domain ou helpers)
   - [ ] `statusClass` foi movido para o módulo apropriado (ou componentes)
   - [ ] `shared/utils/index.ts` contém apenas utilitários puros
   - [ ] Todos os imports atualizados e funcionando

2. **Manutenção de Funcionalidade**:
   - [ ] Todos os componentes que usavam essas funções continuam funcionando
   - [ ] Não há regressão visual (classes CSS aplicadas corretamente)
   - [ ] Rótulos de status continuam corretos

3. **Testes**:
   - [ ] Testes unitários atualizados para novas localizações
   - [ ] `npm run test` passa 100%

4. **Documentação**:
   - [ ] Diretrizes atualizadas no AGENTS.md sobre shared vs feature-specific code

## O que NÃO fazer

- Não misturar lógica de apresentação (classes CSS) com lógica de domínio
- Não mover funções para dentro de componentes individuais (isso criaria duplicação)
- Não quebrar funcionalidades existentes
- Não remover `formatDate` de `shared/utils`

## Entrega

Abra o trabalho como um único PR com o título `TASK-504: Separate business logic from shared utils`.

branch: feature/TASK-504-utils-refactor