# TASK-103: Tela Vue — Listagem e Cadastro de Residente

## Depende de
TASK-102 (API pronta), TASK-006 (login funcionando no frontend)

## Objetivo
Módulo `src/modules/residentes/` com listagem e formulário de cadastro/edição.

## Escopo
- `src/modules/residentes/api.ts`: funções `listResidents`, `createResident`,
  `updateResident`, `getResident` chamando a API via `shared/http.ts`
- `src/modules/residentes/store.ts` (Pinia): estado da lista + residente selecionado
- `views/ResidentListView.vue`: tabela paginada, botão "novo residente",
  ação de editar/inativar
- `views/ResidentFormView.vue`: formulário com os campos da TASK-101,
  validação client-side básica (nome obrigatório, data de nascimento válida)
- Rotas em `src/router`: `/residentes`, `/residentes/novo`, `/residentes/:id/editar`
- Ocultar botão "novo residente" / "editar" se o usuário logado não tiver
  permissão (usar composable `usePermission`, mesmo que simplificado por ora)
- Testes Vitest: renderização da lista com dados mockados, submissão do
  formulário chama a API com o payload correto

## Critérios de aceite
- Fluxo completo funciona manualmente: logar, ver lista, cadastrar residente,
  ver na lista, editar
- Testes Vitest passam
- Nenhuma chamada de API sem tratamento de erro (mostrar mensagem amigável)

## Não fazer
- Não implementar tela de ficha completa do residente (alergias, histórico) — isso é TASK-108
