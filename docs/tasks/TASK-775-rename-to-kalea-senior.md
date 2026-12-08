# TASK-775 — Novo nome do produto: Kalea Senior

**Status:** Implementada — validação local concluída (D1 = A, D2 = A).\
**Branch:** `feat/TASK-775-rename-kalea-senior`\
**Referências:** `web/src/components/AppSidebar.vue`, `web/src/components/AppTopbar.vue`, `web/src/modules/auth/views/LoginView.vue`, `web/src/main.ts`, `web/index.html`, `web/public/site.webmanifest`, catálogos `landing`, `home` e `help`, `web/src/shared/stores/main.ts`, `api/.env.example`, `api/config/mail.php`, `api/database/seeders/UserSeeder.php`, `README.md`.

## Origem

Em 08/12/2026 o nome oficial do produto passou a ser **Kalea Senior**, usado em títulos e em tudo que o usuário vê. O nome está livre no INPI e o domínio `kaleasenior.com.br` foi registrado. **KindCareSenior** continua como codinome do projeto, nos nomes técnicos. Grafia: "Kalea Senior", sem acento, a mesma em pt-BR e en.

Hoje convivem dois nomes:

- **KindCareSenior** (às vezes "KindCare Senior"): é o que a interface mostra (menu lateral, barra superior, login, landing, guia, título da aba, manifest) e o que os scripts de deploy citam.
- **Repouso Care**: aparece no `README.md` e em nomes técnicos do `docker-compose.yml` (containers, rede, banco `repouso_care`).

## Escopo

### Nome visível (sempre)

- Interface: `AppSidebar.vue` (4 ocorrências), `AppTopbar.vue` (`BRAND_NAME`) e `LoginView.vue`. O store `shared/stores/main.ts`, que só guardava o título e não era lido por ninguém, foi removido com a chamada `setTitle` do `main.ts`.
- Catálogos pt-BR e en: `landing/messages.ts` (marca, rodapé, comparativo "Com o …"), `home/messages.ts` (copyright do rodapé), `help/messages.ts` e `help/guide/areas/getting-started.messages.ts` (textos alternativos das imagens).
- `web/index.html` (`<title>`, `og:title`) e `web/public/site.webmanifest` (`name`, `short_name`).
- E-mails: o assunto e o corpo usam `config('app.name')`; o remetente usa `MAIL_FROM_NAME`, que só herda o `APP_NAME` quando não está definido (`config/mail.php`). O `api/.env.example` passa a ter `APP_NAME="Kalea Senior"`. As notas de deploy pedem para cada instalação conferir **os dois valores** no próprio `.env`.
- Nome da instituição de demonstração em `UserSeeder.php` (`'Kind Care Senior'`, grafia com espaços), usado só no seed local.
- Capturas do guia que mostram o nome (no mínimo `help/assets/getting-started/login.webp`), geradas de novo pelo script da TASK-755b.
- Documentação atual (citar uma vez que KindCareSenior é o codinome técnico): `README.md`, `ARCHITECTURE.md`, `CONTRIBUTING.md`, `ROADMAP.md`, `LICENSING.md`, `AGENTS.md`, `docs/system_design.md`, `docs/modules/reports.md`, `docs/tasks/README.md`, `deploy/README.md`.
- Testes que conferem o nome: `AppTopbar.test.ts`, `LoginView.test.ts`, `LandingView.test.ts` e os testes da API e de e2e que citam o nome.

### Fica de fora: `ADMIN_FACILITY_NAME`

O padrão `'KindCareSenior'` em `api/config/app.php` não é marca exibida: é a chave com que o `ProductionSeeder` encontra a instituição inicial (`firstOrCreate` pelo nome) quando o e-mail do admin ainda não existe. Se o padrão mudar e uma instalação rodar o seed de novo com outro e-mail, o seeder cria uma segunda instituição e vincula o admin a ela. O valor só muda numa task própria sobre o bootstrap.

O logotipo (o "K" de `BrandMark.vue`, `favicon.svg` e `kindcare-logo.png` dos e-mails) continua servindo e não muda nesta task.

## Decisões

### D1 — Nomes técnicos — **decidida: A** (08/12/2026)

KindCareSenior fica como codinome. Nomes técnicos não mudam nesta task. São eles: containers, rede, banco e usuário do `docker-compose.yml`, imagem `kindcaresenior-api`, pastas de deploy (`kindcaresenior-api`), chave `kindcare-locale` do `localStorage` e scripts do guia.

- **A:** trocar só o nome visível. Os nomes técnicos ficam como estão e não afetam ninguém.
- **B:** trocar também os nomes técnicos. O banco local precisa ser recriado (o volume muda de nome), as instalações existentes precisam ajustar as pastas de deploy, e a chave do idioma precisa migrar para quem já escolheu um idioma não perder a escolha.

### D2 — Onde fica o nome — **decidida: A** (08/12/2026)

Uma chave `common.brand` nos catálogos pt-BR e en (o valor é o mesmo nos dois). Componentes usam `t("common.brand")`; as mensagens que citam o nome usam a referência `@:{'common.brand'}` (a forma curta `@:common.brand` quebra quando vem um ponto logo depois), sem parâmetro passado pela tela. `web/src/i18n/__tests__/brand.test.ts` confere que toda referência vira o nome em todos os idiomas.

- **A:** uma única chave no catálogo (por exemplo `common.brand`), usada por todas as telas, pela TASK-754a e pela TASK-754b. `index.html` e o manifest, que ficam fora do Vue, mantêm o texto direto.
- **B:** trocar o texto em cada lugar, como está hoje.

## Critérios de aceite

- [x] A interface, o título da aba (inclusive antes do `setTitle`) e o manifest mostram "Kalea Senior".
- [x] Um e-mail recebido (recuperação de senha ou código de login), com `APP_NAME` e `MAIL_FROM_NAME` configurados, mostra "Kalea Senior" no remetente, no assunto e no corpo.
- [x] `git grep -inE "kind ?care|repouso care"` serve de inventário. Cada ocorrência fora de `docs/tasks/completed/`, `docs/reviews/` e `tmp/` é revisada: o que o usuário vê passa a dizer "Kalea Senior"; ficam só nomes técnicos (codinome, CI, e2e), `ADMIN_FACILITY_NAME`, os protótipos históricos de `docs/tasks/assets/`, a seção "Origem" desta task e a menção ao codinome na documentação.
- [x] Testes de frontend, paridade de idiomas, testes da API e lint passam.

**Fora do escopo:** renomear o repositório ou a pasta local, configurar o domínio, registrar a marca, redesenhar o logotipo, página de Termos (TASK-754a). As tasks concluídas e as revisões antigas não mudam, porque são histórico.
