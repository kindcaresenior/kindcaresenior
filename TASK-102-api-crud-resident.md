# TASK-102: API CRUD de `Resident`

## Depende de
TASK-101 (model existente), TASK-004 (roles/permissions existentes)

## Objetivo
Endpoints REST para gerenciar residentes, com controle de acesso por papel.

## Escopo
- `ResidentPolicy`: `admin` e `enfermeiro` podem criar/editar; `cuidador` só
  visualiza; `familiar` só visualiza o(s) residente(s) vinculado(s) a ele
  (vínculo ainda não existe até a Fase 4 — por ora, `familiar` não tem acesso
  a este endpoint, retornar 403)
- `ResidentController` (`Api\ResidentController`) com `index`, `store`, `show`,
  `update`, `destroy` (soft delete)
- `StoreResidentRequest` / `UpdateResidentRequest` (FormRequest) com validação
  dos campos da TASK-101
- `ResidentResource` para formatar a resposta JSON
- Rotas em `routes/api.php`, prefixo `/api/residents`, protegidas por `auth:sanctum`
- Testes Pest: cada papel testado contra cada ação (matriz de permissão),
  validação de campos obrigatórios, paginação do `index`

## Critérios de aceite
- Matriz de permissão coberta por teste (admin/enfermeiro podem tudo exceto
  destroy talvez restrito a admin — decidir e documentar no PR;
  cuidador só GET; familiar 403 em tudo por enquanto)
- `index` paginado (não retornar todos os residentes de uma vez)
- Todos os testes passam

## Não fazer
- Não criar a tela Vue (TASK-103)
- Não implementar filtro/busca avançada (deixar para depois se não estiver no MVP)
