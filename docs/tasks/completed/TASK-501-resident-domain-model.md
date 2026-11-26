# TASK-501 — Criação de Modelo de Domínio para Entidade Residente

## Contexto do Projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

- **Backend**: Laravel 13 (PHP 8.3, MySQL, Redis, Sanctum, Spatie Permissions) em `api/`
  - Testes: Pest via `docker compose exec api php artisan test`
  - Regra: Todo código da API em inglês (enums, migrations, requests, models, controllers e mensagens de validação).
- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS em `web/`
  - Testes: Vitest via `npm run test`
  - Padrão: Composition API com `<script setup lang="ts">`

## Motivação e Problema

Atualmente, o frontend utiliza diretamente os DTOs da API como modelos de domínio, o que cria forte acoplamento com a camada de infraestrutura e dificulta mudanças na API sem impactar toda a camada de apresentação.

Especificamente:
- A interface `Resident` é definida em `web/src/modules/residentes/api.ts`
- Essa mesma interface é usada diretamente em stores, views e componentes (ex: `ResidentDetailView.vue`)
- Qualquer mudança na estrutura da API exigiria alterações em múltiplas camadas do frontend
- Não há separação clara entre dados vindos do servidor e lógica de negócio

## Escopo da Tarefa

### 1. Frontend (`web/`)

#### A. Criação da Camada de Domínio
- Criar diretório `web/src/modules/residentes/domain/`
- Criar modelo de domínio `ResidentModel.ts` que representa o conceito de residente independente da API
- Definir propriedades e métodos de negócio relevantes (idade, status formatado, etc.)

#### B. Criação de Mappers/Adapters
- Criar diretório `web/src/modules/residentes/mappers/`
- Criar funções para converter entre API DTOs e modelos de domínio:
  - `fromApiResident(apiResident: ResidentApi): ResidentModel`
  - `toApiPayload(residentModel: ResidentModel): ResidentPayload`

#### C. Refatoração do Store
- Atualizar `web/src/modules/residentes/store.ts` para:
  - Armazenar modelos de domínio ao invés de DTOs da API
  - Usar os mappers ao receber/enviar dados da API
  - Manter apenas responsabilidades de gerenciamento de estado e orquestração

#### D. Atualização de Views e Components
- Refatorar `web/src/modules/residentes/views/ResidentDetailView.vue` para usar o modelo de domínio
- Atualizar componentes relacionados (`ResidentCard.vue`, `ResidentDetailHeader.vue`) conforme necessário
- Garantir que toda lógica de apresentação seja feita sobre o modelo de domínio

#### E. Testes
- Atualizar testes unitários para refletir o novo uso de modelos de domínio
- Garantir que `npm run test` passe 100%

## Critérios de Aceite

1. **Domínio Criado**:
   - [x] Modelo `ResidentModel.ts` existe em `web/src/modules/residentes/domain/`
   - [x] Model contém propriedades essenciais e métodos de negócio (idade, labels formatados, etc.)
   - [x] Nenhum código de negócio está presente no modelo (apenas representação de dados + comportamentos puros)

2. **Mappers Implementados**:
   - [x] Diretorio `web/src/modules/residentes/mappers/` existe
   - [x] Funções de conversão entre API e domínio estão implementadas
   - [x] Testes unitários cobrem os mappers (22 testes em `resident.mapper.test.ts`)

3. **Store Refatorado**:
   - [x] Store armazena instâncias de `ResidentModel` ao invés de objetos API puros
   - [x] Métodos do store usam mappers ao interagir com a API
   - [x] Estado interno do store permanece tipado corretamente

4. **Views/Components Atualizados**:
   - [x] `ResidentDetailView.vue` usa modelo de domínio para todos os dados exibidos
   - [x] Lógica de cálculo de idade, formatação de status, etc. vem do modelo de domínio
   - [x] Nenhuma chamada direta à API existe nas views ou componentes

5. **Testes Passando**:
   - [x] `npm run test` passa 100% para módulo de residentes (181/181 testes)
   - [x] Testes unitários cobrem novos modelos e mappers
   - [x] Testes de integração ainda funcionam corretamente

## O que NÃO fazer

- Não remover ou alterar os tipos da API em `api.ts` - eles ainda são necessários para comunicação com o backend
- Não colocar regras de negócio complexas no modelo de domínio - mantenha-o focado em representar o conceito de residente
- Não alterar o contrato da API - o backend deve continuar recebendo e enviando os mesmos formatos
- Não duplicar lógica de negócio - se houver regras que sejam verdadeiramente compartilhadas, coloque-as em um local apropriado (services/use-cases)

## Entrega

Abra o trabalho como um único PR com o título `TASK-501: Domain model for Resident entity`.

branch: feature/TASK-501-resident-domain-model