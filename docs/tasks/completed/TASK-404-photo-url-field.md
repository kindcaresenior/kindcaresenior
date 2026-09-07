## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software
open-source de gestão para casas de repouso (ILPIs). Stack: PHP 8.3 +
Laravel 13, em `api/`, MySQL, Pest.

Pressupostos já resolvidos (não refaça, não questione): `Resident` e
`User` já existem com seus campos atuais.

### Contexto de produto

Os designs aprovados mostram avatares de residentes e usuários — com foto
quando existir, com iniciais quando não existir (padrão já usado no
frontend, ex.: composable `useInitials`). Esta tarefa só cria o **campo de
dado** no backend; não implementa upload de imagem nem nenhuma
funcionalidade de captura/edição de foto — isso fica para uma tarefa futura,
quando houver decisão sobre onde armazenar arquivos (S3, disco local, etc.).

## Tarefa: Adicionar `photo_url` a `Resident` e `User`

### Objetivo

Preparar os dois models para exibir uma foto quando ela existir, sem
acoplar essa tarefa a nenhuma solução de upload/armazenamento de arquivo
ainda.

### Modelo de dados

**Migration** (nova, `add_photo_url_to_residents_and_users_table`):

| tabela | campo | tipo | observação |
|---|---|---|---|
| residents | photo_url | string, nullable | URL completa da foto; nulo = usar iniciais no frontend |
| users | photo_url | string, nullable | mesma lógica |

### Escopo

1. Migration adicionando a coluna `photo_url` (nullable) em `residents` e
   em `users`.
2. Atualizar os models `Resident` e `User`: adicionar `photo_url` ao
   `$fillable` de cada um.
3. Atualizar `StoreResidentRequest`/`UpdateResidentRequest` e
   `StoreUserRequest`/`UpdateUserRequest`: adicionar
   `'photo_url' => ['sometimes', 'nullable', 'url', 'max:2048']` — validado
   como URL válida quando informado (não valida se a URL realmente aponta
   para uma imagem, isso está fora do escopo).
4. Atualizar `ResidentResource` e `UserResource`: incluir `'photo_url' =>
   $this->photo_url` no array retornado por cada um.
5. Atualizar `ResidentFactory`: `photo_url` deve ficar `null` por padrão
   (não gere URLs falsas de imagem — isso pode confundir quem for usar o
   factory para preview visual depois). Se algum teste precisar de um
   residente com foto, defina explicitamente no teste
   (`Resident::factory()->create(['photo_url' => 'https://...'])`), não no
   factory padrão.
6. Não é necessário alterar `UserFactory` da mesma forma se ele já não gera
   dado fictício de imagem — só garanta que `photo_url` fica `null` por
   padrão ali também.
7. **Não crie nenhuma Policy nova** — editar `photo_url` segue exatamente a
   mesma regra já existente para editar os demais campos de `Resident`/`User`.

### Testes Pest

- Criar um `Resident` sem `photo_url` persiste como `null`
- Criar/atualizar um `Resident` com uma URL válida persiste corretamente
- Enviar uma string que não é uma URL válida (ex.: `"nao-e-url"`) retorna
  422
- `ResidentResource` e `UserResource` retornam `photo_url` (mesmo que
  `null`) no JSON de resposta
- Mesmo conjunto de testes para `User` (criar sem foto, atualizar com URL
  válida, rejeitar valor inválido)

### Critérios de aceite

- [x] `php artisan test` — todos os testes passam
- [x] `photo_url` sempre aceita `null` e nunca aceita string que não seja
      uma URL válida
- [x] Nenhuma Policy nova foi criada
- [x] `UserResource` continua nunca retornando `password` (confirme que a
      mudança não afetou isso)

### O que NÃO fazer nesta tarefa

- Não implemente upload de arquivo, nem endpoint de upload de foto
- Não integre com nenhum serviço de armazenamento (S3, disco local, etc.)
  — isso é decisão de uma tarefa futura
- Não gere URLs fictícias de imagem nos factories por padrão
- Não crie tela Vue — esta tarefa é 100% backend

### Entrega

Abra o trabalho como um único PR com o título `Add optional photo_url field
to Resident and User`.

---

use branch: `git checkout -b feature/TASK-404-photo-url-field`