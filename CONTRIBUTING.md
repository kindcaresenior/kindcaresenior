# Como contribuir

## Fluxo geral

1. Escolha uma tarefa em `docs/agent-tasks/` (ordem sugerida no `ROADMAP.md`).
2. Crie uma branch: `feature/TASK-XXX-descricao-curta`.
3. Implemente **apenas** o escopo descrito no arquivo da tarefa.
4. Rode os testes locais (`php artisan test` no backend, `npm run test` no frontend).
5. Abra um PR referenciando o número da tarefa (ex.: `Closes TASK-103`).
6. Marque a tarefa como concluída no `ROADMAP.md`.

## Fluxo específico para tarefas executadas por agentes de IA

- Cada tarefa deve ser autossuficiente: o agente não deve precisar "adivinhar"
  decisões de arquitetura — se faltar informação, a tarefa deve ser refinada
  antes de ser atribuída, não durante a execução.
- Escopo pequeno: uma tarefa = um PR revisável por um humano em poucos minutos.
  Se uma tarefa está grande demais, quebre em subtarefas antes de começar.
- Toda tarefa que mexe em `HealthRecord`, `Allergy`, `NursingNote` ou
  `Medication*` deve incluir os testes de Policy (quem pode ver/editar) e,
  quando aplicável, o disparo do evento de auditoria — isso faz parte do
  "critério de aceite", não é opcional.
- O agente não deve introduzir dependências novas fora do que está descrito em
  `ARCHITECTURE.md` sem justificar no PR.

## Padrões de código

- **Backend**: PSR-12, Pest para testes, FormRequest para toda validação de entrada.
- **Frontend**: Composition API (`<script setup>`), TypeScript, ESLint + Prettier.
- **Commits**: Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`...).

## Certificado de origem das contribuições

Assine cada commit enviado ao projeto com `git commit -s`. O Git inclui a
linha `Signed-off-by:` com o nome e o e-mail configurados para o commit.
Com ela, você declara, conforme o [Developer Certificate of Origin 1.1](https://developercertificate.org/),
que tem o direito de enviar a contribuição sob a licença do projeto,
a AGPL-3.0-or-later (ver [LICENSE](LICENSE)).

## Comunidade

Projeto pensado para envolver tanto pessoas de tecnologia quanto profissionais
de enfermagem/gestão de ILPI na definição de requisitos — sugestões de fluxo
de trabalho real de uma casa de repouso são tão bem-vindas quanto código.
