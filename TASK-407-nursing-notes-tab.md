# TASK-407 — Redesenho da Aba "Evoluções de Enfermagem" (Ficha do Residente)

## Contexto do projeto

Você está trabalhando no repositório **KindCareSenior**, um software open-source de gestão para instituições de longa permanência para idosos (ILPIs).

- **Frontend**: Vue 3 + Vite + TypeScript + Pinia + Vue Router + Tailwind CSS (v4) em `web/`
- **Design System**: Material Design 3 tokens definidos em `web/src/style.css` (fonte: `docs/system_design.md`), tipografia *Nunito Sans* e ícones *Material Symbols Outlined*
- **Testes**: Vitest em `web/` (`npm run test`)
- **Padrão de código**: Composition API + `<script setup lang="ts">`

### Pressupostos e regras fixadas (não altere, não questione)

1. **Regra de ouro de permissões em Evoluções de Enfermagem (`NursingNote`)**:
   - `admin`, `nurse` e `caregiver` **podem criar** evoluções (cuidadores também registram o cotidiano do idoso).
   - Apenas `admin` e `nurse` **podem editar ou excluir** uma evolução já registrada.
   - O papel `caregiver` **NUNCA** pode ver ou acionar botões de edição ou exclusão (regra clínica estrita testada no backend TASK-106).
   - O papel `familiar` não tem acesso a esta área.
2. **Convenção de idioma**:
   - Frontend **100% em português** (labels, status, mensagens e datas).
   - Enums do backend em inglês (`shift`: `morning`, `afternoon`, `night`).
3. **Template visual de referência aprovado**:
   - `tmp/evoluções-enfermagem.html` (gerado a partir do Google Stitch).

---

## Objetivo

Redesenhar a aba de **Evoluções de Enfermagem** (`NursingNotesSection.vue`) na tela de detalhes do residente (`ResidentDetailView.vue`), substituindo a listagem simples anterior por uma interface moderna em feed/timeline com cards informativos, filtro por data e um modal completo para registro de evoluções com campos estruturados (sinais vitais, turno, categoria e condutas clínicas).

---

## Escopo da Tarefa

### 1. Componente `NursingNotesSection.vue` (`web/src/modules/residentes/views/sections/NursingNotesSection.vue`)

#### A. Cabeçalho da Seção
- Título: **"Evoluções de Enfermagem"** (`text-headline-md font-bold text-on-surface`).
- Subtítulo: contextualizando o registro diário de intercorrências e rotina clínica.
- **Filtro por Data**:
  - Campo de busca/filtro por data (`input[type="date"]`) com ícone `filter_alt` para filtrar as evoluções exibidas localmente.
  - Botão de limpar filtro quando uma data estiver selecionada.
- **Botão "+ Nova evolução"**:
  - Estilo de destaque: `bg-primary text-on-primary hover:bg-primary-container px-4 py-2 rounded-lg font-semibold flex items-center gap-2 transition-colors shadow-sm h-10`.
  - Atributo de teste obrigatório: `data-test="btn-add-nursing-note"`.
  - Visibilidade: `v-if="canWrite"` (`admin`, `nurse`, `caregiver`).

#### B. Feed de Cards de Evolução
- **Estado Vazio (Empty State)**:
  - Mensagem acolhedora com ícone `clinical_notes`: *"Nenhuma evolução registrada para este residente"*.
  - Botão de criar a primeira evolução se `canWrite`.
- **Cards de Evolução** (`data-test="nursing-note-item"`):
  - Container: `bg-surface-container-lowest rounded-xl shadow-sm p-4 md:p-5 border border-outline-variant/30 hover:border-primary/40 transition-all`.
  - Cabeçalho do Card:
    - Ícone de documento clínico (`edit_document`) em container arredondado `bg-primary-container/10 text-primary p-2 rounded-lg`.
    - Nome do autor da evolução (`note.author?.name` ou fallback amigável).
    - Metadados: Data formatada (`DD/MM/AAAA - HH:mm`), badge do turno (*Manhã*, *Tarde*, *Noite*) e categoria se presente.
    - **Ações rápidas à direita**:
      - Botão de expandir/visualizar detalhes completos (`visibility`).
      - Botão de edição (`edit`, `data-test="btn-edit-note"`), visível **apenas** para `canManage` (`admin`, `nurse`).
      - Botão de exclusão (`delete`, `data-test="btn-remove-note"`), visível **apenas** para `canManage` (`admin`, `nurse`).
  - Corpo da Evolução:
    - Texto descritivo da evolução clínica com indentação alinhada (`pl-11` em telas médias/grandes), preservando quebras de linha (`whitespace-pre-wrap`).
    - Chips/badges de sinais vitais aferidos no momento da evolução (se informados na nota ou no payload de sinais).

#### C. Modal "Nova Evolução de Enfermagem" / "Editar Evolução"
- Modal com backdrop escurecido e blur (`bg-black/50 backdrop-blur-sm`).
- Container: `bg-surface-container-lowest rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden border border-outline-variant/30 flex flex-col max-h-[92vh]`.
- **Cabeçalho**:
  - Ícone `clinical_notes` destacado em verde-azulado (`bg-primary-container/10 text-primary p-2.5 rounded-xl`).
  - Título dinâmico: *"Nova Evolução de Enfermagem"* ou *"Editar Evolução"*.
  - Subtítulo: *"Registre a evolução clínica, sinais vitais e intercorrências do residente."*
  - Botão fechar (`close`).
- **Corpo do Formulário** (`data-test="note-form"`):
  1. **Data/Hora e Turno**:
     - `recorded_at`: campo `datetime-local` (obrigatório, padrão: data/hora atual).
     - `shift`: `<select>` com opções *Matutino (Manhã)* (`morning`), *Vespertino (Tarde)* (`afternoon`), *Noturno (Noite)* (`night`).
  2. **Sinais Vitais Aferidos (bloco colapsável ou card auxiliar)**:
     - Bloco `bg-surface-container-low/60 rounded-xl p-3.5 border border-outline-variant/30`.
     - 4 campos: Pressão Arterial (PA), Frequência Cardíaca (FC), Temperatura (Temp) e Saturação (SpO2).
     - Integração: como a API atual armazena `note: string`, estruturar ou anexar esses sinais de forma legível na nota (ex: prefixando ou formatando ao final do texto) sem quebrar o schema da API existente.
  3. **Classificação da Evolução**:
     - Categoria/Tipo (*Evolução de Rotina*, *Intercorrência Clínica*, *Queixa do Residente*, *Pós-Medicação*, *Outros*).
     - Nível de Consciência / Estado Geral (*Lúcido e orientado*, *Sonolento / Calmo*, *Agitado / Confuso*, *Requer Atenção*).
  4. **Descrição da Evolução Clínica** (obrigatório):
     - `<textarea id="note-text" v-model="form.note" rows="4">` com placeholder detalhado instruindo sobre estado geral, queixas, dieta, diurese e condutas.
  5. **Card do Profissional Responsável**:
     - Exibe as credenciais do usuário autenticado no sistema (avatar com iniciais, nome, função/cargo e selo de "Autenticado").
- **Rodapé do Modal**:
  - Botão **Cancelar** (fecha modal e limpa estado).
  - Botão **Salvar Evolução** (estilo primário, ícone `check`, estado de loading e validação de campos obrigatórios).

---

## Critérios de Aceite

- [ ] A aba **Evoluções de Enfermagem** reproduz fielmente o layout, tipografia e espaçamentos do template `tmp/evoluções-enfermagem.html`.
- [ ] O filtro por data permite restringir os cards de evolução exibidos para o dia selecionado.
- [ ] **RBAC rigoroso testado**:
  - Usuários com papel `caregiver` conseguem ver o botão "+ Nova evolução" e submeter o formulário.
  - Usuários com papel `caregiver` **NÃO** visualizam nem conseguem acionar os botões `data-test="btn-edit-note"` e `data-test="btn-remove-note"`.
  - Usuários com papéis `admin` e `nurse` têm acesso completo (criar, editar e remover).
- [ ] Ações assíncronas tratam loading e erros mantendo feedback visual claro (`notes-error`).
- [ ] Todos os testes unitários do Vitest passam:
  ```bash
  npm run test
  ```
- [ ] Linter e build passam sem erros:
  ```bash
  npm run lint
  npm run build
  ```

---

## O que NÃO fazer

- Não altere as rotas do backend nem adicione migrations na API (o frontend deve continuar compatível com o schema de `NursingNote` atual da API).
- Não remova os seletores `data-test` existentes (`btn-add-nursing-note`, `note-form`, `nursing-note-item`, `btn-edit-note`, `btn-remove-note`, `notes-error`).
- Não permita que cuidadores editem notas, mesmo as próprias.
