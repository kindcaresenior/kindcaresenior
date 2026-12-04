# TASK-755b — Capturas do guia de uso

**Status:** Implementada, para review. Decisões na [TASK-755](TASK-755-documentation-page.md).\
**Branch:** `feature/TASK-755b-guide-screenshots`\
**Depende de:** [TASK-755a](TASK-755a-guide-foundation.md).

## Escopo

- **Script Playwright** em `web/scripts/`, que entra com cada papel e gera as imagens. Refazer as capturas depois de uma mudança de tela é rodar o script de novo. Ele não entra na suíte E2E nem no CI.
- **Banco descartável**, criado só para isso com `DatabaseSeeder` e `DashboardDataSeeder`. O script recusa rodar em outro banco e contra um endereço que não seja local.
- **Contas e residentes fictícios** com nomes comuns, sem "TASK", "teste", e-mail ou telefone real.
- **Imagens** em `web/src/modules/help/assets/<area>/`, com interface em pt-BR nos dois idiomas do guia e até 150 KB cada. Carregamento sob demanda (`loading="lazy"`), com largura e altura definidas.
- **Tamanho de tela:** computador (1280 px) para telas de gestão e celular (390 px) para as usadas na rotina do cuidado.

| Área | Capturas |
|---|---|
| Primeiros passos | Login, tela inicial, menu no celular, Configurações |
| Residentes | Lista, ficha do residente, registro de evolução |
| Medicação | Agenda de doses, nova prescrição, farmácia, entrada de estoque |
| SeniorNutri | Painel, nutrição clínica, cozinha, registro de refeição |
| Emergência | Tela SOS, contatos, plantões |
| Equipe e instituição | Funcionários, usuários, escala semanal, alas |
| Relatórios | Central de relatórios e um relatório aberto |

## Como refazer as capturas

Com a imagem Docker da API construída e `api/vendor` instalado (o que o ambiente local já tem), em `web/`:

```bash
npm run guide:screenshots                # todas
npm run guide:screenshots -- emergency   # só as áreas informadas
```

- `web/scripts/guide-stack.mjs` sobe uma API e um MariaDB próprios, em rede separada, com o banco só na memória. Não usa `api/.env` nem configuração em cache do checkout e confere a conexão efetiva antes de migrar. Os nomes são únicos por execução, e cada uma remove só o que criou.
- `GuideScreenshotsSeeder` cria as pessoas fictícias e recusa qualquer banco que não seja o `guide_screenshots`.
- `web/scripts/guide-screenshots.mjs` tem a lista de capturas. Se uma tela mostrar erro, carregamento, "Indisponível" ou passar de 150 KB, a imagem anterior é mantida e o comando termina com falha.
- Rode à tarde: os números do dia (doses, refeições) dependem do horário.

A agenda de doses foi capturada com a conta de enfermagem, porque para o cuidador ela mostra o erro da [TASK-761](TASK-761-caregiver-storage-locations-error.md).

## Critérios de aceite

- [x] Todas as capturas da tabela existem, são da versão atual e foram conferidas uma a uma.
- [x] Nenhuma mostra erro, "Indisponível", carregamento, dado real ou nome de teste.
- [x] O script recusa banco e endereço que não sejam os descartáveis locais, e o banco é removido no fim.
- [x] A área Emergência usa as suas imagens nas duas páginas.
- [x] O build passa, e as imagens não são baixadas por quem abre só a página inicial.
