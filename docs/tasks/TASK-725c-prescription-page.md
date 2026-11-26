# TASK-725c — Nova Prescrição Dietética: página própria no lugar do modal

**Status:** Planejada (depende da TASK-725b)\
**Branch:** `feature/TASK-725c-prescription-page`\
**Referências:** [TASK-725b](TASK-725b-prescription-wizard-steps.md), `ClinicalNutritionView.vue`, `web/e2e/nutrition-flow.spec.ts`. Padrão de tela de criação: "Criar Agendamento" (`ScheduleCreateView.vue`).

## Objetivo

Abrir a Nova Prescrição Dietética numa página com rota própria. O wizard tem quatro etapas e uma lista de refeições e itens que cresce; no modal ele rola por dentro, o rodapé cobre conteúdo e um clique fora ou Esc descarta o rascunho sem aviso.

## Rota e acesso

- `/nutrition/clinical/residents/:residentId/prescriptions/new`, `name: "nutrition-prescription-create"`, `roles: ["admin", "nutritionist"]` (mesmos papéis de escrita da `NutritionalPrescriptionPolicy`).
- Não renomear a rota `nutrition-prescription-new` (`/nutrition/clinical`): o atalho do dashboard depende do nome.
- O botão "Prescrever" da linha na Visão Clínica navega para a página. O modal deixa de ser usado e é removido.

## Página

- Cabeçalho com "Nova Prescrição Dietética", nome do residente, quarto e idade, e o link "Voltar para a Visão Clínica".
- Carrega o residente (`getResident`) e a prescrição ativa dele (`listNutritionalPrescriptions({ resident_id, is_active: true })`) para o contexto da etapa 1 e para a confirmação de encerramento. Estados de carregamento e erro com nova tentativa; residente inexistente ou de outra unidade mostra a mensagem de erro da API.
- As quatro etapas da TASK-725b, numa rolagem só.
- **Barra de ações** (Voltar, Avançar, Salvar prescrição), convivendo com a navegação do app:
  - é `sticky` no fim do conteúdo da página, não `fixed`;
  - **desktop:** a rolagem acontece dentro do `<main>` (`md:overflow-y-auto` em `App.vue`), então a barra gruda em `bottom-0` desse contêiner;
  - **celular:** a página rola na janela e o `AppBottomNav` é fixo na base, com `env(safe-area-inset-bottom)`; a barra gruda logo acima dele (altura da barra do app + área segura), nunca por baixo;
  - o fim do conteúdo tem espaço reservado para a barra não cobrir o último campo.
- **Alterações não salvas** (`isDirty`):
  - sair da página pela navegação do app pede confirmação (`onBeforeRouteLeave`, com o `AppConfirmDialog`); fechar ou recarregar a aba usa `beforeunload`;
  - **trocar só o `:residentId` na URL** (residente A → B) reaproveita o mesmo componente e não passa pelo `onBeforeRouteLeave`: usar também `onBeforeRouteUpdate` com a mesma confirmação;
  - o rascunho só é reiniciado e o novo residente só é carregado **depois** que a navegação for aceita; cancelar mantém A com o rascunho intacto;
  - respostas da carga do residente anterior são descartadas (contador de versão, como nas outras telas);
  - depois de salvar, sai sem perguntar.
- **Prescrição ativa:**
  - mantém a confirmação de encerramento que hoje está na `ClinicalNutritionView`;
  - a prescrição ativa carregada ao abrir a página pode mudar até o envio (outra sessão pode criar uma). **Logo antes do POST**, consultar de novo a ativa do residente: se ela mudou (apareceu, sumiu ou é outra), atualizar o contexto e pedir a confirmação com os dados atuais, sem enviar;
  - isso reduz a janela, mas não a elimina: o backend encerra a que estiver ativa no momento do POST (`PrescriptionService::createPrescription`). Uma condição verificada pelo backend na gravação fica fora desta task, pela decisão do MVP de não tratar concorrência.
- Ao salvar com sucesso: toast "Prescrição criada" e volta para `/nutrition/clinical`.
- Nenhum texto literal; chaves em pt-BR e en (reaproveitar `nutrition.clinical.wizard.*`).

## Testes

- Vitest:
  - rota e papéis (admin e nutritionist entram; nurse, caregiver e kitchen não);
  - o botão "Prescrever" leva à página do residente;
  - carregamento, erro com nova tentativa;
  - salvar sem prescrição ativa; salvar com prescrição ativa passando pela confirmação;
  - a ativa muda entre a carga e o envio: a nova consulta antes do POST pede a confirmação e não envia;
  - sair com alterações pede confirmação; sair sem alterações ou depois de salvar não pede;
  - **troca de residente na URL (A → B) com alterações pendentes:** cancelar mantém A e o rascunho; confirmar carrega B com o rascunho vazio; uma resposta atrasada de A não aparece em B.
- E2E: atualizar `nutrition-flow.spec.ts` para o fluxo pela página (os `data-test` das etapas continuam os mesmos):
  - registrar o `waitForResponse` do POST **antes** do clique que o dispara (hoje o teste clica em confirmar antes de registrar a espera e pode perder a resposta);
  - verificar a volta para a Visão Clínica pela URL;
  - manter a asserção de que a prescrição anterior foi encerrada.
- Screenshots no desktop (1440×900) e no celular (360×800), os mesmos tamanhos da TASK-725a, **com a etapa 4 preenchida** (várias refeições e itens), mostrando o último campo e os botões de adicionar e remover acima da barra de ações e, no celular, acima da navegação do app.

## Critérios de aceite

- [ ] A prescrição é criada pela página, com URL própria e o botão Voltar do navegador funcionando.
- [ ] Nenhum rascunho é perdido sem confirmação.
- [ ] O modal `PrescriptionWizardModal` foi removido e nada mais o importa.
- [ ] `npm run test`, `npm run lint`, `npm run build` e o E2E de nutrição passam.

## Fora do escopo

- Editar uma prescrição existente.
- Salvar rascunho no servidor ou no navegador.
- Mudanças na API.
