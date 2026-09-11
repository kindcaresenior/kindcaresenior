# TASK-USER-FORM-001: Implementação do Formulário de Usuário (Criar / Editar)

## 🎯 Objetivo

Implementar a tela/componente de formulário de cadastro e edição de usuários no repositório `web/`, integrado com o backend Laravel (`api/`), seguindo rigorosamente as convenções de design tokens, idioma (frontend em PT-BR, backend em EN) e papéis do Spatie RBAC.

---

## 📐 Diretrizes Arquiteturais & Regras de Ouro

1. **Idioma dos Dados:**
   - O payload enviado/recebido da API deve utilizar enums e chaves estritamente em inglês.
   - Os valores válidos do campo `role` no backend são obrigatoriamente: `admin`, `nurse`, `caregiver`, `familiar`.
   - Os rótulos exibidos na interface gráfica devem ser em português (_Administrador_, _Enfermeiro(a)_, _Cuidador(a)_, _Familiar / Responsável_).
2. **Derivação de Instituição (`facility_id`):**
   - Nunca incluir `facility_id` no payload formulário. O backend deriva a instituição automaticamente a partir do token Sanctum do usuário logado.
3. **Avatar & Foto (`photo_url`):**
   - Implementar o campo `photo_url` (`nullable`, validado no frontend como `input type=url` quando preenchido).
   - Sem upload de arquivos nesta versão (o formulário apenas consome e envia a string da URL).
   - Exibir as iniciais do nome do usuário dentro do círculo de avatar quando `photo_url` for nulo ou vazio.
4. **Navegação & Layout:**
   - Utilizar o layout unificado `AppLayout` (sem avatar duplicado no cabeçalho; o avatar do usuário logado fica restrito ao rodapé da sidebar).
   - O breadcrumb deve ser alimentado reativamente via rotas do Vue Router.

---

## 🛠️ Detalhes da Implementação

### 1. Tipagem TypeScript (`web/src/modules/users/api.ts`)

O contrato do usuário está definido em `web/src/modules/users/api.ts` (não em `web/src/types/user.ts`):

```typescript
export type UserRole = "admin" | "nurse" | "caregiver" | "familiar";
export type UserStatus = "active" | "inactive";

export interface User {
  id: number;
  name: string;
  email: string;
  phone?: string | null;
  photo_url?: string | null;
  facility_id: number | null;
  status: UserStatus;
  roles: string[];
}

export type UserPayload = {
  name: string;
  email: string;
  phone?: string | null;
  photo_url?: string | null;
  password?: string;
  password_confirmation?: string;
  role: UserRole;
  status?: UserStatus;
};
```

### 2. Componente de Formulário (`web/src/modules/users/components/UserFormModal.vue`)

O formulário está implementado como um **modal** (`UserFormModal.vue` em `web/src/modules/users/components/`), montado pela view de listagem (`UserListView.vue`) dentro de `AppModal`. O formulário está dividido em 3 seções/cards principais:

- **Seção 1: Identificação & Avatar**
  - Preview do Avatar (iniciais como fallback ou imagem da `photo_url`).
  - Campo `photo_url` (`input type=url`, placeholder explicando o uso das iniciais como fallback).
  - Campo `name` (Obrigatório, input text).
  - Campo `email` (Obrigatório, input email).
  - Campo `phone` (Opcional, input tel com máscara de telefone BR `(00) 00000-0000` aplicada via handler `@input`).

- **Seção 2: Perfil de Acesso & Papel (Spatie RBAC)**
  - A seleção de `role` é renderizada em **cards/radio buttons interativos** (4 opções, sem cargos legados):
  - **Administrador (`admin`):** _"Acesso total a relatórios, usuários, configurações e auditoria."_
  - **Enfermeiro(a) (`nurse`):** _"Gestão clínica, triagem, prescrições e sinais vitais."_
  - **Cuidador(a) (`caregiver`):** _"Registro de rotina, administração de doses e alertas SOS."_
  - **Familiar / Responsável (`familiar`):** _"Visualização restrita ao diário e evolução do seu residente."_

- **Seção 3: Credenciais & Segurança**
  - Campo `password` (Opcional na edição; obrigatório na criação).
  - Campo `password_confirmation` (deve ser idêntico ao campo `password`).
  - Botão/ícone de alternar visibilidade de senha (mostrar/ocultar).

---

## 🧪 Integração com API & Feedbacks

1. **Criação (`POST /api/v1/users`):**
   - Enviar payload com `name`, `email`, `phone`, `photo_url`, `role`, `password` e `password_confirmation`.
   - O backend **ignora** `password_confirmation` (validação de senha é feita apenas no campo `password`). O frontend envia o campo para validação de coincidência de senha.

2. **Edição (`PUT /api/v1/users/{id}`):**
   - Pré-preencher o formulário com dados buscados via `GET /api/v1/users/{id}`.
   - Omitir `password` e `password_confirmation` do payload caso estejam vazios.

3. **Validação & Estado de Loading:**
   - Tratar erros HTTP 422 renderizando os alertas nos respectivos campos.
   - Desabilitar botão de submissão e exibir indicador de carregamento (`Salvando...`) durante as requisições.
   - Exibir toast/notificação de sucesso após salvar e fechar o modal (o redirecionamento é gerenciado pelo `UserListView` via emit `saved`/`close`).

---

## ✅ Critérios de Aceite

- [x] O valor de `role` no payload do formulário é estritamente em inglês (`admin`, `nurse`, `caregiver`, `familiar`).
- [x] O campo `photo_url` aceita URLs válidas e renderiza dinamicamente o preview ou as iniciais.
- [x] O formulário não envia `facility_id` na requisição.
- [x] Não há seletores ou opções para cargos legados como `farmaceutico` ou `social`.
- [x] Na edição, deixar os campos de senha em branco não sobrescreve nem zera a senha atual no backend.
- [x] A tela se integra perfeitamente dentro do `AppLayout` sem quebrar o layout responsivo.
