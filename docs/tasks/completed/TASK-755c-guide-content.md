# TASK-755c — Conteúdo do guia por área

**Status:** Concluída (na `develop`, `25f6f76`). Revisão do responsável concluída (07/12/2026). Decisões na [TASK-755](TASK-755-documentation-page.md).\
**Branch:** `feature/TASK-755c-guide-content`\
**Depende de:** [TASK-755a](TASK-755a-guide-foundation.md) e [TASK-755b](TASK-755b-guide-screenshots.md).

## Áreas

Um agente Haiku por área. A ordem da tabela é a do guia. Emergência já vem pronta da 755a e fica entre SeniorNutri e Equipe.

| Área (`id`) | Arquivo | O que explicar | Onde conferir em `web/src/modules/` |
|---|---|---|---|
| Primeiros passos (`primeiros-passos`) | `getting-started.ts` | Entrar, código por e-mail, "Esqueci minha senha", papéis, menus, idioma, alterar senha, sessões ativas | `auth`, `settings`, `home`, `users/messages.ts` (papéis) |
| Residentes (`residentes`) | `residents.ts` | Lista e busca, cadastro, ficha, alergias, histórico de saúde, sinais vitais, medidas, evoluções | `residentes`, `allergies`, `health-records`, `vital-signs`, `anthropometry`, `nursing-notes` |
| Medicação (`medicacao`) | `medications.ts` | Agenda e checagem de doses, prescrição, farmácia, cadastro, entrada de estoque, armários | `medications`, `prescriptions` |
| SeniorNutri (`nutricao`) | `nutrition.ts` | Painel, prescrição de dieta, cozinha e etiquetas, registro de refeição e hidratação | `nutrition`, `docs/modules/senior-nutri.md` |
| Equipe e instituição (`equipe`) | `team.ts` | Funcionários, usuários e a diferença entre eles, troca de senha de outra pessoa, escala, alas, unidades | `funcionarios`, `users`, `staff-schedule`, `wings`, `facilities`, `docs/modules/usuarios-e-funcionarios.md` |
| Relatórios (`relatorios`) | `reports.ts` | Cada relatório, filtros, exportação, histórico de atividades | `reports`, `home`, `docs/modules/reports.md` |

## Regras para o agente

1. **Trabalhe só na sua cópia do repositório.** Não leia arquivos fora dela, não faça push e não instale pacotes novos.
2. **Altere só os dois arquivos da sua área** (`<área>.ts` e `<área>.messages.ts`) e registre a área em `guide/index.ts` e `help/messages.ts`, sem isso os testes não a conferem. Não mude componentes, rotas, outras áreas nem testes. Se algo impedir o trabalho, relate e pare.
3. **Antes de escrever, leia** `guide/areas/emergency.ts` e `guide/areas/emergency.messages.ts` (o modelo: estrutura e textos em arquivos separados), a rota em `web/src/router/index.ts` e as telas da área, do `.vue` até os textos em `messages.ts`.
4. **Descreva só o que a tela faz hoje.** Cada passo precisa ter um botão, campo ou link correspondente no código. Na dúvida, deixe de fora e relate. Tasks planejadas e comentários no código não são funcionalidade. Um aviso da própria tela pode estar errado: se ele explica o que o sistema faz ou não faz, confira no código antes de repetir.
5. **Use as imagens que já existem** em `help/assets/<área>/`, como em `emergency.ts` (`DESKTOP_IMAGE` ou `MOBILE_IMAGE`), com `imageAlt` nos dois idiomas. Não gere imagens novas.
6. **Use o nome exato** de menus, botões e campos, como está no `messages.ts` de cada idioma. No inglês, use os rótulos do catálogo em inglês.
7. **Escreva para quem cuida, não para quem programa:** frases curtas, um passo por ação, sem termos técnicos, endereços de API ou nomes internos.
8. **De 3 a 9 tópicos por área e de 2 a 6 passos por tópico.** Um passo é sempre algo que a pessoa faz. Explicação vai em `tip`. O guia orienta, não repete cada campo da tela.
9. **Não dê orientação clínica.** Diga onde registrar, nunca qual dose, dieta ou conduta adotar.
10. **No fim, rode** `npm run lint`, `npm run test` e `npm run build` em `web/`, faça um commit só com esses arquivos e entregue uma lista com cada passo e o arquivo e a linha que o comprovam.

## Revisão do agente principal

- **Começar por uma área só** (Relatórios), como piloto. Se o resultado pedir muita correção, ajustar estas regras antes das outras cinco.
- Conferir cada passo contra a lista de comprovação e, no navegador, com um papel que tenha acesso.
- Conferir as diferenças entre papéis: quem só consulta não pode receber passos de edição. Conferir também na policy da API, porque a tela pode mostrar um botão que a API recusa.
- Juntar uma área por vez e, no fim, ligar os links **Documentação** da página inicial.

## Critérios de aceite

- [x] As sete áreas aparecem no guia, em pt-BR e en, com as imagens da 755b.
- [x] Todo passo foi conferido contra o sistema e nenhum descreve função que não existe (revisão do responsável concluída em 07/12/2026).
- [x] Os nomes de botões e menus são os da tela, nos dois idiomas.
- [x] O menu e o rodapé da página inicial apontam para `/documentacao`.
- [x] Vitest, lint e build passam.
