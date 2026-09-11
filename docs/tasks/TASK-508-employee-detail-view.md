# TASK-508

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior** (Laravel 13 / Vue 3 + TS). A listagem (TASK-506) e o formulário (TASK-507) de funcionários já estão implementados.

## Tarefa: TASK-508 — Funcionários: Ficha de Detalhes (Visualização)

### Objetivo

Implementar a tela de visualização detalhada do funcionário ("Ficha"), consolidando informações cadastrais e status de forma legível.

### Escopo

1. **Criação da View `EmployeeDetailView.vue`**:
   - Local: `src/views/funcionarios/EmployeeDetailView.vue`.
   - Layout:
     - **Header**: Nome do funcionário, Badge de Cargo, e botão "Editar" (`to: { name: "funcionarios-edit", params: { id } }`).
     - **Informações Principais**: Grid com Foto, Nome, Email, Telefone, Data de Nascimento e Cargo.
     - **Seção de Status**: Card indicando se o funcionário está Ativo/Inativo e data de criação/atualização.
     - **Ações Rápidas**: Botão para "Desativar/Ativar" funcionário (chamando `store.update` para alterar status).

2. **Integração Store**:
   - Chamar `store.fetchOne(id)` para popular a tela.
   - Tratar estado de loading e erro (ex: funcionário não encontrado).

3. **Integração de Rotas**:
   - Vincular à rota `funcionarios-detail`.

4. **Testes Vitest**:
   - Verificar se os dados do funcionário são renderizados corretamente a partir do store.

### Critérios de Aceite

- [x] Exibição clara e organizada de todos os campos do `Employee` resource.
- [x] Botão de edição redireciona corretamente para o formulário com o ID.
- [x] Alteração de status (Ativo <-> Inativo) funciona instantaneamente na tela e na API.
- [x] `npm run lint` e `npm run test` passam.

### O que NÃO fazer

- Não implementar edição de campos diretamente nesta tela (use o formulário da TASK-507).
- Não criar funcionalidades de gestão de folha ou ponto (estão fora do escopo do MVP).

### Entrega

PR: `TASK-508: Employee detail view implementation`
Branch: `feature/TASK-508-employee-detail-view`
