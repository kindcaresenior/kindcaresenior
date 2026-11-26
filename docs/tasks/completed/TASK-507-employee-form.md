# TASK-507

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior** (Laravel 13 / Vue 3 + TS). O módulo de funcionários já possui estrutura (TASK-505) e tela de listagem (TASK-506).

## Tarefa: TASK-507 — Funcionários: Formulário de Cadastro e Edição (MVP)

### Objetivo

Implementar a interface de formulário para criar e editar funcionários, garantindo a validação de dados e a persistência via API.

### Escopo

1. **Criação da View `EmployeeFormView.vue`**:
   - Local: `src/views/funcionarios/EmployeeFormView.vue`.
   - Comportamento: Detectar via rota se é modo "Novo" ou "Edição" (baseado na presença de `:id`).
   - Campos do Formulário:
     - Nome Completo (obrigatório)
     - Email (obrigatório, validação de formato)
     - Senha (obrigatório no modo Novo; opcional no modo Edição)
     - Cargo (Select: `nurse`, `caregiver` - obrigatório)
     - Status (Select: `active`, `inactive` - default `active`)
     - Telefone (opcional)
     - Data de Nascimento (opcional)
     - Foto (Upload simples ou URL, conforme `photo_url`)
   - Validações: Implementar validação client-side básica antes do submit.

2. **Integração Store**:
   - No modo Edição: Chamar `store.fetchOne(id)` no `onMounted`.
   - No Submit: Chamar `store.create(payload)` ou `store.update(id, payload)`.
   - Após sucesso: Redirecionar para `funcionarios-list` com notificação de sucesso.

3. **Integração de Rotas**:
   - Vincular à rota `funcionarios-new` e `funcionarios-edit`.

4. **Testes Vitest**:
   - Testar submissão do formulário com campos inválidos (deve mostrar erro).
   - Testar submissão bem-sucedida chamando a action do store.

### Critérios de Aceite

- [x] Formulário valida campos obrigatórios antes de enviar.
- [x] Modo de edição carrega os dados corretamente do funcionário selecionado.
- [x] Criação e atualização de funcionários refletem no banco de dados via API.
- [x] Feedback visual de "Salvando..." e "Sucesso/Erro" implementados.
- [x] `npm run lint` e `npm run test` passam.

### O que NÃO fazer

- Não criar a ficha de detalhes complexa (TASK-508).
- Não alterar as regras de validação do backend (`StoreUserRequest`).

### Entrega

PR: `TASK-507: Employee form (create/edit) implementation`
Branch: `feature/TASK-507-employee-form`
