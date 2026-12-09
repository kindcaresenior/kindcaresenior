# TASK-777 — Licença do projeto: AGPL-3.0

**Status:** Implementada — validação local concluída.\
**Branch:** `feature/TASK-777-agpl-license`\
**Bloqueia:** TASK-754a (as cláusulas de licença dos Termos citam a licença publicada).\
**Referências:** `LICENSING.md`, `deploy/web/deploy.sh`, `deploy/deploy.env.example`, `web/.env.example`, `api/composer.json`, `web/package.json`, `README.md`, `CONTRIBUTING.md`, `web/src/modules/landing/`.

## Origem

Em 08/12/2026 a licença do Kalea Senior foi definida: **GNU Affero General Public License v3.0 (AGPL-3.0)**.

- O motivo: quem melhorar o código e oferecer o sistema como serviço web às ILPIs precisa abrir as melhorias. A GPL-3.0 não cobre esse caso, e a MIT permite fechar o código.
- O dono do código pode oferecer hospedagem e suporte pagos e, se quiser, licenciar o código também em outros termos (licenciamento duplo). Para isso, as contribuições externas precisam de uma regra clara (D2).
- A licença cobre o código, não a marca. O nome **Kalea Senior** fica fora da licença e é tratado nos Termos de Uso (TASK-754a). Em 08/12/2026 foi feita só a busca de disponibilidade no INPI e o registro do domínio `kaleasenior.com.br`; o pedido de registro da marca é um passo à parte, e nenhum texto deve dizer que a marca está registrada antes da concessão.

Hoje o repositório não tem arquivo `LICENSE`. O `LICENSING.md` só compara MIT e AGPL. O `api/composer.json` declara `"license": "MIT"`, que é o padrão do esqueleto do Laravel, e não uma decisão. O `web/package.json` não declara licença. Quase todos os commits são do mantenedor, mas há outras autorias no histórico (ver D0). Antes de publicar a licença, é preciso confirmar que o mantenedor pode licenciar todo o código existente. O DCO (D2) vale só para as contribuições novas.

## Escopo

- `LICENSE` na raiz, com o texto oficial e integral da AGPL-3.0 (copiado de gnu.org, sem alterações).
- `api/composer.json`: `"license"` com o identificador SPDX da D1. `web/package.json`: o mesmo campo, mantendo `"private": true` (impede publicar no npm, não muda a licença).
- `README.md`: seção **Licença** com o nome da licença, link para o `LICENSE` e uma frase dizendo que a marca Kalea Senior não faz parte da licença. A árvore de pastas troca `LICENSING.md` por `LICENSE`.
- `CONTRIBUTING.md`: regra de contribuição da D2.
- Remover o `LICENSING.md`, que perde o sentido depois da decisão.
- Link para o código-fonte no sistema conforme a D3, com a nova variável `VITE_SOURCE_CODE_URL`, repassada ao build pelo `deploy/web/deploy.sh`.

## Decisões

### D0 — Titularidade do código existente — **confirmada** (08/12/2026)

Autorias diferentes do mantenedor no histórico (`git log --all`, 08/12/2026):

| Commit | Autor | Conteúdo |
|---|---|---|
| `e55df7f` | `opencode` (e-mail `@opencode.local`) | Modelos e API de refeições e hidratação (TASK-304), 20 arquivos |
| `fd058df` | `opencode` (e-mail `@opencode.local`) | Serviço e API do painel SeniorNutri (TASK-305), 8 arquivos |
| `54fc07b` | `Residencial Flowers Garden` | Merge do PR #1 (`kindcaresenior/develop`), sem código próprio |

**Confirmação do mantenedor (08/12/2026):** o `opencode` é uma ferramenta de IA que o próprio mantenedor operou nesses dois commits, e a conta `Residencial Flowers Garden` é dele. Todo o código existente é do mantenedor, que pode publicá-lo sob a AGPL-3.0-or-later. Não há autorização de terceiros a colher.

**Esclarecimento (08/12/2026):** a organização `kindcaresenior` do GitHub foi criada pelo mantenedor dentro da conta da Residencial Flowers Garden só para hospedar o projeto. Não há contrato de trabalho nem de prestação de serviço com a instituição para desenvolver o sistema, e todos os commits são do mantenedor. Onde o repositório está hospedado não define a titularidade do código.

**Aviso de copyright (08/12/2026):** o README traz `Copyright (C) 2026 Marcelo Nenzinho (mcneillbr)`, o mantenedor, que é o titular do código. Se um dia os direitos forem transferidos para uma empresa (por exemplo, a MZHTI Smart Solutions), o aviso muda junto com a transferência formal.


### D1 — Versão da licença — **decidida: B** (08/12/2026)

Identificador SPDX `AGPL-3.0-or-later`.


- **A:** `AGPL-3.0-only`. O projeto fica na versão 3. Uma versão futura da AGPL só vale se o mantenedor decidir trocar.
- **B:** `AGPL-3.0-or-later`. Quem recebe o código pode usar uma versão futura da AGPL publicada pela FSF. É a forma que a FSF recomenda e a mais comum.

### D2 — Regra para contribuições externas — **decidida: A** (08/12/2026)

DCO: o `CONTRIBUTING.md` traz o texto do Developer Certificate of Origin 1.1 (ou o link oficial para developercertificate.org) e pede `git commit -s` em todo commit. O plano é cobrar por serviços (hospedagem, implantação, suporte), o que a AGPL permite sem CLA. Se o licenciamento duplo entrar nos planos, um CLA só passa a valer para as contribuições seguintes.


- **A: DCO** (Developer Certificate of Origin). Cada commit leva `Signed-off-by:` (`git commit -s`), e a pessoa declara que pode enviar aquele código sob a licença do projeto. Simples e sem papelada, mas **não** permite ao mantenedor licenciar as contribuições de terceiros em outros termos.
- **B: CLA** (Contributor License Agreement). A pessoa concede ao mantenedor o direito de licenciar a contribuição também em outros termos. Mantém aberta a porta do licenciamento duplo, mas exige um texto de acordo (de preferência revisado por advogado) e afasta parte dos contribuidores.
- **C:** só "contribuições entram sob AGPL-3.0" no `CONTRIBUTING.md`, sem assinatura. Mais simples, sem prova formal e sem licenciamento duplo para o código de terceiros.

### D3 — Link para o código-fonte no sistema — **decidida: A** (08/12/2026)

Link **Código-fonte (AGPL-3.0)** / **Source code (AGPL-3.0)** nos rodapés da landing e do dashboard.

O link precisa levar ao **código da versão em execução**, não só ao repositório original. Por isso ele tem destino próprio:

- `VITE_REPOSITORY_URL` continua sendo a **URL raiz** do repositório. A landing monta a partir dela o link do GitHub e o de sugestões (`/issues`); uma URL de tag ou commit quebraria esse link (`…/tree/v1.0.0/issues`).
- Nova variável opcional `VITE_SOURCE_CODE_URL`: o código da versão implantada (por exemplo, a tag ou o commit publicado). Sem ela, o link usa `VITE_REPOSITORY_URL`; sem as duas, fica oculto.
- A URL raiz só serve como contingência quando dá acesso ao código correspondente à versão implantada (por exemplo, uma instalação sem modificações da versão publicada no repositório). Em qualquer outro caso, `VITE_SOURCE_CODE_URL` é obrigatória para cumprir a AGPL.
- `deploy/web/deploy.sh` repassa `VITE_SOURCE_CODE_URL` ao build quando ela está definida em `deploy/deploy.env`, como já faz com `VITE_REPOSITORY_URL` (variável lida e não exportada não chega ao `npm run build`). `deploy/deploy.env.example` ganha a linha comentada com o exemplo.
- `web/.env.example` e `deploy/README.md` explicam as duas variáveis. Quem implanta uma versão modificada aponta `VITE_SOURCE_CODE_URL` para o código dessa versão: uma instalação modificada que mostra o link do repositório original não cumpre a AGPL.
- A TASK-754a usa o mesmo destino na página de Termos.


A seção 13 da AGPL exige que quem **modifica** o sistema e o oferece pela rede ofereça o código-fonte aos usuários. Para a versão original isso não é obrigação, mas um link pronto facilita que versões modificadas cumpram a licença.

- **A:** link **Código-fonte (AGPL-3.0)** no rodapé da landing e no rodapé do dashboard, com destino próprio (`VITE_SOURCE_CODE_URL`) e a URL raiz (`VITE_REPOSITORY_URL`) só como contingência; oculto sem as duas. A regra completa está na decisão abaixo.
- **B:** não mexer na interface nesta task. O README orienta quem modificar.

## Critérios de aceite

- [x] `LICENSE` na raiz com o texto integral da AGPL-3.0.
- [x] `api/composer.json` e `web/package.json` declaram `AGPL-3.0-or-later`. `composer validate` passa.
- [x] `README.md` tem a seção Licença com a ressalva da marca, e o `LICENSING.md` não existe mais.
- [x] `CONTRIBUTING.md` explica o DCO e pede `git commit -s`.
- [x] `web/.env.example`, `deploy/deploy.env.example` e `deploy/README.md` explicam `VITE_REPOSITORY_URL` (URL raiz) e `VITE_SOURCE_CODE_URL` (código da versão implantada), incluindo quando a raiz basta como contingência.
- [x] `deploy/web/deploy.sh` exporta `VITE_SOURCE_CODE_URL` quando definida; um build com as duas variáveis diferentes gera o link de código-fonte com a URL específica e o de sugestões com a raiz.
- [x] O link **Código-fonte (AGPL-3.0)** aparece nos dois rodapés: com `VITE_SOURCE_CODE_URL` aponta para ela, sem ela usa `VITE_REPOSITORY_URL`, sem as duas some. O link de sugestões continua `VITE_REPOSITORY_URL` + `/issues`. Um teste usa as duas URLs diferentes (por exemplo, a raiz e uma tag) e confere cada link. Tudo com testes, e as chaves novas existem em pt-BR e en.

**Fora do escopo:** cabeçalho de licença em cada arquivo de código, CLA, registro da marca, Termos de Uso (TASK-754a), escolha de licença para a documentação ou para as imagens.
