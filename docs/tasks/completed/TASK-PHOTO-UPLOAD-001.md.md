# TASK-PHOTO-UPLOAD-001

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior** (Laravel 13 API em `api/` + Vue 3 + TS em `web/`). A identificação com URL de foto e fallback de iniciais (`photo_url`) já faz parte do modelo de dados do Usuário e do Residente.

## Tarefa: TASK-PHOTO-UPLOAD-001 — Upload e Armazenamento de Fotos de Perfil (Usuários e Residentes)

### Objetivo

Padronizar o armazenamento de fotos de perfil de `User` e `Resident`:

```
public/images/avatar/
└── UUID.ext        (ex.: 550e8400-e29b-41d4-a716-446655440000.webp)
```

- **Banco de dados** armazena apenas o nome do arquivo: `uuid.ext`
- **Filesystem** salva em `public/images/avatar/` via disk `avatars`
- **API** retorna a URL pública completa (Resource gera via `asset()`)

### Padrão implementado

| Camada | Valor |
|---|---|
| Filesystem | `public/images/avatar/uuid.ext` (disk `avatars`) |
| Banco (`photo_url`) | apenas `uuid.ext` |
| API (`photo_url`) | `asset('images/avatar/uuid.ext')` — URL completa |

### Arquivos criados

| Arquivo | Descrição |
|---|---|
| `api/app/Services/AvatarService.php` | `store()`, `delete()`, `url()` — fonte única para salvar/remover/gerar URL das fotos |
| `api/app/Http/Requests/UploadPhotoRequest.php` | FormRequest compartilhado: `image`, `mimes:jpeg,png,webp`, `max:2048` |
| `api/tests/Feature/PhotoUploadTest.php` | 13 testes cobrindo upload/remoção/substituição/validação de User e Resident |

### Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `api/app/Http/Controllers/Api/UserPhotoController.php` | Usa `AvatarService` + `UploadPhotoRequest`; salva `uuid.ext` no disk `avatars`; remove arquivo antigo; corrige assinatura do `RecordModified` |
| `api/app/Http/Controllers/Api/ResidentPhotoController.php` | Idem para Resident |
| `api/app/Http/Resources/UserResource.php` | `photo_url` → `AvatarService::url()` (URL pública) |
| `api/app/Http/Resources/ResidentResource.php` | Idem |
| `api/tests/Feature/UserTest.php` | Expectativas de `photo_url` → paths relativos / URL via `asset()` |
| `api/tests/Feature/ResidentApiTest.php` | Idem |
| `api/tests/Feature/ResidentTest.php` | Factory persiste apenas `uuid.ext` |
| `api/config/filesystems.php` | Disk `avatars` já existente apontando para `public_path('images/avatar')` (sem alteração) |

### Fluxo implementado

```
Controller (upload)
    ↓
UploadPhotoRequest (valida image/jpeg/png/webp, max 2MB)
    ↓
AvatarService::store() → Str::uuid().'.'.$ext → Storage::disk('avatars')
    ↓
banco recebe uuid.ext
    ↓
Resource → AvatarService::url() → asset('images/avatar/uuid.ext')
```

### Migração de dados

**Não foi necessária migration.**

- A coluna `photo_url` já é `string` nullable nas tabelas `users` e `residents` (migration `2026_09_03_000000_add_photo_url_...`), suficiente para `uuid.ext`.
- **Não existiam registros com foto** no banco (verificado via tinker: todos `null`).
- **Não existiam arquivos** em `storage/app/public/avatars/`, `storage/app/public/residents/` nem em `public/images/avatar/`.
- Sem dados antigos → sem risco de perda ou necessidade de transformação.

### Nome do campo

O campo `photo_url` foi **mantido** (não renomeado para não quebrar o restante da aplicação). Ele agora armazena apenas `uuid.ext`, mesmo mantendo o nome original. Compatibilidade preservada com todos os consumidores (`funcionarios`, `users`, `residentes` no frontend).

### Notas / decisões

- **Não usar `Storage::disk('public')`** para fotos — o disk `avatars` é a fonte única (root = `public/images/avatar`).
- **Remoção** usa `Storage::disk('avatars')->delete()` via `AvatarService` (nunca `unlink()`).
- **Substituição**: salva nova → atualiza banco → remove antiga, com guarda `$oldFilename !== $filename`.
- **`RecordModified`** nos endpoints de foto agora usa a assinatura correta do evento (5 argumentos). As chamadas anteriores (`dispatch($user, 'photo')`) estavam quebradas — bug corrigido nessa tarefa.
- **CRUD** (`Store/Update` requests) continua aceitando `photo_url` como `string` — o padrão `uuid.ext` é efetivamente garantido nos endpoints de upload de foto.
- GD do container só suporta PNG → os testes de upload de jpeg/webp usam `UploadedFile::fake()->create(..., mime)` em vez de `->image()` (não requer gerar bytes de imagem).

### Testes

`api/tests/Feature/PhotoUploadTest.php` (13 testes, 40 assertions):

- Disk `avatars` configurado para `public/images/avatar`
- Upload de foto de usuário + residente → banco armazena `uuid.ext`, arquivo existe no disk, resposta retorna URL pública
- Suporte a webp
- Resource retorna URL pública correta (User e Resident)
- Sem foto → `photo_url: null`
- Substituição remove o arquivo antigo
- Remoção remove arquivo físico e seta `null` (User e Resident)
- Rejeita uploads que não são imagem (422)
- Dispara `RecordModified`

### Critérios de Aceite

- [x] Upload de imagem aceita apenas `png`, `jpg`, `jpeg` e `webp` com até 2MB.
- [x] O envio de uma nova foto remove o arquivo antigo do Storage para evitar acúmulo de arquivos órfãos.
- [x] O clique em "Remover" exclui o arquivo no backend e atualiza a interface para mostrar as iniciais do nome.
- [x] O preview da imagem atualiza reativamente no Vue 3 sem necessidade de recarregar a página.
- [x] Execução de `php artisan test`, `npm run lint` e `npm run test` sem erros (1 falha pré-existente não relacionada: teste `withTrashed`).

### O que NÃO fazer

- Não criar eventos de auditoria novos (reutilizar obrigatoriamente `RecordModified`).
- Não fazer upload direto no S3/R2 ou serviços de terceiros neste momento (usar disco local `public` do Laravel).
- Não aceitar arquivos sem validação de imagem no backend.

### Entrega

Branch: `feature/update-user-view`