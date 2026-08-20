# Licenciamento

Duas opções razoáveis para este projeto — a decisão fica com você/mantenedores,
mas aqui vai o trade-off resumido:

## MIT
- Permissiva: qualquer um (inclusive empresas) pode usar, modificar e até
  fechar o código de derivações comerciais.
- Vantagem: adoção mais fácil por instituições e por outros desenvolvedores;
  menos fricção para quem quiser embarcar o sistema num produto próprio.
- Risco: uma empresa pode pegar o código, melhorar, e não devolver as
  melhorias para a comunidade.

## GPLv3 (ou AGPLv3, se o uso for majoritariamente via SaaS)
- Copyleft: qualquer distribuição de versão modificada precisa continuar
  sendo open-source sob a mesma licença.
- AGPLv3 fecha a "brecha do SaaS": se alguém rodar uma versão modificada
  como serviço web sem distribuir o binário, ainda assim é obrigado a
  disponibilizar o código-fonte modificado.
- Vantagem: garante que o ecossistema (ex.: outras casas de repouso, outras
  ONGs de saúde) sempre tenha acesso às melhorias feitas por terceiros.
- Risco: empresas com política de "não usar copyleft" podem evitar contribuir
  ou adotar o projeto.

## Recomendação prática
Para um software de saúde mantido por/para a comunidade (não um produto
comercial fechado), **AGPLv3** tende a proteger melhor o espírito do projeto
— impede que uma empresa rode uma versão fechada como SaaS sem contribuir de
volta. Se a prioridade for máxima adoção (inclusive por instituições privadas
fechadas), **MIT** é mais simples.

Definir isso *antes* do primeiro commit público facilita — trocar de licença
depois exige concordância de todos os contribuidores anteriores.
