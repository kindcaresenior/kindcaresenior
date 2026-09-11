# TASK-FIX-MOBILE-RESPONSIVE-001

## Auditoria e implementação de interface Mobile-First — KindCareSenior

**Projeto:** `KindCareSenior`\
 **Diretório:** `web/`

**Branch:**

```
fix/TASK-FIX-MOBILE-RESPONSIVE-001-mobile-first
```

---

## 1\. Objetivo

O KindCareSenior apresenta problemas de responsividade em diversas telas quando utilizado em dispositivos móveis.

A tarefa é implementar uma **experiência mobile-first consistente**, corrigindo:

- overflow horizontal;
- elementos cortados;
- textos que ultrapassam a viewport;
- inputs maiores que a tela;
- botões espremidos;
- tabelas inadequadas para mobile;
- formulários com colunas rígidas;
- headers que não se adaptam;
- navegação inadequada para telas pequenas.

### REGRA MAIS IMPORTANTE

**Esta tarefa NÃO deve alterar a experiência visual ou funcional do desktop.**

O comportamento atual do desktop deve ser preservado sempre que possível.

A implementação deve seguir:

```
MOBILE
< 768px
→ nova/adaptada experiência mobile

DESKTOP
>= 768px
→ preservar experiência existente
```

Não fazer redesign do desktop.

---

# 2\. Estratégia de implementação

A implementação deve ser feita em duas camadas:

### Mobile

Criar/adaptar componentes e layouts especificamente para:

```
320px
360px
375px
390px
414px
430px
```

### Desktop

Preservar:

```
768px
1024px
1280px
1440px
```

A regra é:

```
Mobile → pode mudar layout
Desktop → não mudar layout sem necessidade
```

---

# 3\. NÃO fazer

Não:

- modificar o layout desktop para resolver problemas mobile;
- reduzir elementos desktop para “caber” no mobile;
- remover funcionalidades desktop;
- alterar espaçamentos desktop sem necessidade;
- alterar tamanhos desktop sem necessidade;
- substituir a Sidebar desktop;
- transformar tabelas desktop em cards no desktop;
- alterar regras de negócio;
- alterar APIs sem necessidade;
- alterar permissões;
- alterar navegação desktop;
- criar uma nova arquitetura de componentes sem necessidade.

Também NÃO utilizar:

```
overflow-x-hidden
```

como solução genérica para esconder problemas.

Primeiro encontrar e corrigir a causa do overflow.

---

# 4. Arquitetura de navegação mobile

Implementar **Bottom Navigation** como padrão de navegação para dispositivos móveis.

### Mobile

A Sidebar desktop deve ser substituída por uma navegação inferior fixa.

Estrutura:

```
┌─────────────────────────────────────┐
│                                     │
│             CONTEÚDO               │
│                                     │
│                                     │
├─────────────────────────────────────┤
│ 🏠      👥      💊      📅      ⋯  │
│Início  Residentes  Meds.  Escalas Mais
└─────────────────────────────────────┘
```

### Itens principais

Utilizar cinco itens:

1. **Início**
2. **Residentes**
3. **Medicamentos**
4. **Escalas**
5. **Mais**

---

# 5\. Menu "Mais"

O item **Mais** deve concentrar funcionalidades administrativas/secundárias.

Exemplo:

```
Mais
────────────────────
👤 Funcionários
🔐 Usuários
📊 Relatórios
🏥 Instituição
⚙️ Configurações
🚪 Sair
```

Utilizar as rotas e componentes de navegação já existentes.

**Não inventar novas rotas.**

O menu deve reutilizar a estrutura de permissões existente.

Se o usuário não tiver permissão para determinada funcionalidade, ela não\
 deve aparecer apenas por estar no menu.

---

# 6\. Bottom Navigation — regras

A Bottom Navigation deve:

- aparecer somente no mobile;
- desaparecer no desktop;
- permanecer fixa na parte inferior;
- respeitar safe-area de dispositivos móveis;
- possuir área de toque adequada;
- indicar visualmente o item ativo;
- utilizar os ícones/design system existentes;
- não criar overflow horizontal.

Utilizar:

```
block md:hidden
```

ou equivalente.

No desktop:

```
hidden md:block
```

para a Sidebar existente.

### Importante

Não criar uma segunda navegação paralela independente.

A navegação deve continuar utilizando o sistema de rotas existente.

---

# 7\. Safe Area

A Bottom Navigation deve respeitar dispositivos com área segura inferior.

Considerar:

```
padding-bottom: env(safe-area-inset-bottom);
```

ou solução equivalente compatível com a arquitetura atual.

O conteúdo da página também deve possuir espaço inferior suficiente para não ficar escondido atrás da Bottom Navigation.

---

# 8\. AppLayout

Auditar primeiro:

- `AppLayout`
- `main`
- wrapper de conteúdo
- Sidebar
- Header
- containers principais.

O layout deve permitir:

```
320px → 375px → 430px
```

sem overflow.

Investigar especialmente:

```
width
min-width
max-width
w-screen
min-w-*
flex
grid
overflow
position
```

Em layouts flexíveis, avaliar necessidade de:

```
min-w-0
```

### Não fazer

Não colocar:

```
max-w-[420px]
```

ou qualquer shell de largura de celular no container principal.

O app deve ocupar a largura REAL da viewport.

---

# 9\. Referência Stitch

Existe um protótipo visual gerado pelo Stitch para a `UserListView`.

Ele deve ser utilizado apenas como:

> **referência visual e de UX para o mobile.**

Não copiar o HTML literalmente.

Não importar:

- Tailwind CDN;
- Google Fonts;
- Material Symbols diretamente no HTML;
- dados mockados;
- `max-w-[420px]`;
- `body` centralizado;
- `user-scalable=no`.

Utilizar os componentes e o design system já existentes no KindCareSenior.

---

# 10\. UserListView

A `UserListView.vue` é um dos principais casos da tarefa.

### Mobile

Não mostrar a tabela desktop.

Utilizar cards.

```
block md:hidden
```

### Desktop

Preservar a tabela atual.

```
hidden md:block
```

ou equivalente.

Não fazer scroll horizontal da tabela apenas para fazê-la caber no mobile.

---

# 11\. Cards mobile de usuários

Utilizar como referência o protótipo Stitch.

Cada card deve apresentar:

```
┌──────────────────────────────┐
│ Avatar Nome           Ações  │
│                              │
│ ┌──────────────────────────┐ │
│ │ ✉ email                  │ │
│ │ ──────────────────────── │ │
│ │ Perfil           Status  │ │
│ └──────────────────────────┘ │
└──────────────────────────────┘
```

Utilizar dados reais.

Não usar dados mockados do Stitch.

Garantir:

```
w-full
max-w-full
min-w-0
```

quando apropriado.

---

# 12\. Headers das páginas

Todos os headers devem ser auditados no mobile.

Desktop:

```
[Título + descrição]             [Ação]
```

Mobile:

```
[Título]
[Descrição]

[Ação]
```

O botão pode ocupar:

```
w-full
```

quando necessário.

Textos não podem ser cortados.

---

# 13\. Busca e filtros

Mobile:

```
[ Buscar usuário              ]

[ Filtro                      ]

[ Filtro                      ]
```

Desktop deve permanecer no layout atual.

Utilizar:

```
flex-col
sm:flex-row
```

ou breakpoint adequado.

Inputs:

```
w-full
min-w-0
max-w-full
```

---

# 14\. Formulários

Auditar todas as telas de formulário.

Mobile:

```
[ Campo ]

[ Campo ]

[ Campo ]

[ Campo ]
```

Desktop:

**preservar o grid atual.**

Exemplo:

```
mobile:
grid-cols-1

desktop:
md:grid-cols-2
```

Somente adicionar comportamento mobile sem modificar a configuração desktop\
 existente.

---

# 15\. Botões

Mobile:

- permitir empilhamento;
- permitir wrap;
- usar largura total quando necessário;
- manter área de toque adequada.

Desktop:

preservar o layout atual.

Evitar:

```
width fixa
min-width excessivo
whitespace-nowrap
```

quando causarem overflow.

---

# 16\. Textos longos

Auditar:

- nomes;
- e-mails;
- títulos;
- descrições;
- cargos;
- status;
- observações;
- nomes de instituições.

Utilizar:

```
min-w-0
break-words
```

e `truncate` somente quando fizer sentido.

Não utilizar `break-all` indiscriminadamente.

---

# 17\. Modais

Todos os modais devem funcionar em:

```
320px
360px
375px
430px
```

No mobile:

```
max-width: viewport
margin lateral
```

O conteúdo pode ter scroll vertical.

Não permitir scroll horizontal.

Desktop deve permanecer inalterado.

---

# 18\. Selects e Dropdowns

Auditar:

- Select;
- Dropdown;
- Popover;
- menus;
- filtros.

Garantir que não ultrapassem a viewport.

### IMPORTANTE

Existe um problema conhecido de **duplicidade de Chevron nos Selects**.

Não corrigir esse problema nesta tarefa, exceto se for indispensável para a\
 responsividade.

Ele será tratado separadamente.

---

# 19\. Tabelas

Auditar todas as tabelas.

Regra:

### Mobile

Quando a tabela possuir muitas colunas:

```
Tabela desktop
       ↓
Cards mobile
```

### Desktop

Manter a tabela atual.

Não alterar sua estrutura visual desktop sem necessidade.

---

# 20\. Componentes compartilhados

Se o mesmo problema aparecer em várias telas, investigar se existe um\
 componente compartilhado causando o problema.

Prioridade:

```
AppLayout
PageHeader
Button
Input
Select
Card
Modal
DataTable
Form components
```

Corrigir a origem compartilhada quando isso for seguro.

Não duplicar hacks em várias telas.

---

# 21\. Regra de breakpoint

Usar abordagem Tailwind mobile-first.

```
base
→ mobile

sm:
→ telas pequenas

md:
→ desktop/tablet horizontal
```

Regra principal:

```
< 768px = mobile

>= 768px = desktop
```

---

# 22\. Viewports obrigatórias

Testar:

```
320px
360px
375px
390px
414px
430px

768px
1024px
1280px
1440px
```

### Prioridade

```
320px
375px
430px
```

---

# 23\. Teste específico de overflow

Para cada tela crítica, verificar:

```
document.documentElement.scrollWidth
document.documentElement.clientWidth
```

O esperado:

```
scrollWidth <= clientWidth
```

Não basta verificar visualmente.

---

# 24\. Telas a auditar

Descobrir todas as views existentes no projeto.

Priorizar:

1. Dashboard
2. Usuários
3. Funcionários
4. Residentes
5. Medicamentos
6. Escalas
7. Relatórios
8. Instituição
9. Configurações
10. Demais telas existentes

Não assumir que a lista acima é completa.

---

# 25\. Regra crítica de preservação do desktop

Antes de alterar qualquer componente compartilhado, verificar seu comportamento\
 em desktop.

Toda alteração deve seguir:

```
Mobile
↓
adicionar/adaptar comportamento

Desktop
↓
preservar comportamento existente
```

Se uma alteração puder afetar desktop:

1. utilizar breakpoint para limitar a mudança ao mobile;
2. não modificar a classe desktop existente sem necessidade;
3. validar visualmente em 768px+.

### Exemplo

Se atualmente existe:

```
flex-row
```

não simplesmente substituir por:

```
flex-col
```

Fazer:

```
flex-col md:flex-row
```

somente quando isso representar o comportamento desejado.

Da mesma forma:

```
w-full md:w-auto
```

em vez de substituir permanentemente o comportamento desktop.

---

# 26\. O que NÃO deve acontecer

Não aceitar soluções como:

```
max-w-[420px]
```

no app inteiro.

Não criar:

```
MobileApp.vue
```

paralelo ao app existente sem necessidade.

Não duplicar páginas inteiras para mobile.

Preferir:

```
mesma página
+
layout responsivo
```

Quando a diferença de UX justificar componentes diferentes, como:

```
Tabela desktop
Cards mobile
```

isso é permitido.

---

# 27\. Testes funcionais

Depois das alterações, verificar:

- navegação;
- Sidebar desktop;
- Bottom Navigation mobile;
- rotas;
- permissões;
- busca;
- filtros;
- criação;
- edição;
- exclusão;
- modais;
- selects;
- tabelas;
- cards;
- formulários;
- paginação.

Não alterar regras de negócio.

---

# 28\. Comandos obrigatórios

Executar:

```
npm run lint
```

e:

```
npm run test
```

Se existirem:

```
Playwright
Cypress
Vitest
Jest
```

executar os testes relevantes.

---

# 29\. Critérios de aceite

### Mobile

- [ ] Nenhuma tela crítica possui overflow horizontal em 320px.
- [ ] Nenhuma tela crítica possui overflow horizontal em 375px.
- [ ] Nenhuma tela crítica possui overflow horizontal em 430px.
- [ ] Textos longos quebram corretamente.
- [ ] Inputs respeitam a viewport.
- [ ] Botões respeitam a viewport.
- [ ] Modais respeitam a viewport.
- [ ] Cards respeitam a viewport.
- [ ] Tabelas inadequadas são substituídas por cards.
- [ ] Bottom Navigation funciona corretamente.
- [ ] Bottom Navigation respeita safe-area.
- [ ] Sidebar não aparece no mobile.
- [ ] Conteúdo não fica escondido atrás da Bottom Navigation.

### Desktop

- [ ] Sidebar continua funcionando.
- [ ] Tabelas continuam funcionando.
- [ ] Layout atual permanece visualmente consistente.
- [ ] Headers permanecem no layout atual.
- [ ] Formulários continuam com o grid atual.
- [ ] Botões permanecem no posicionamento atual.
- [ ] Nenhuma regra de negócio foi alterada.
- [ ] Nenhuma funcionalidade desktop foi removida.

### Qualidade

- [ ] `npm run lint` passa.
- [ ] `npm run test` passa.
- [ ] Não foram utilizados shells artificiais de 420px.
- [ ] Não foi utilizado `overflow-x-hidden` como solução genérica.
- [ ] Não foi utilizado `overflow-x-auto` como solução para tabelas mobile.
- [ ] Não foram adicionadas larguras fixas desnecessárias.
- [ ] Componentes compartilhados foram reutilizados.
- [ ] Código duplicado foi evitado.

---

# 30. Entrega

Ao finalizar, apresentar:

### Arquivos modificados

Listar todos.

### Problemas encontrados

Exemplo:

```
AppLayout
→ min-width causando overflow

PageHeader
→ ações não quebravam no mobile

UserListView
→ tabela incompatível com mobile

Modal
→ largura fixa

FormField
→ min-width causando overflow
```

### Soluções

Explicar cada correção.

### Navegação mobile

Explicar:

- Bottom Navigation;
- itens;
- menu Mais;
- comportamento ativo;
- integração com rotas;
- safe-area.

### Preservação desktop

Informar explicitamente quais componentes foram alterados apenas no mobile e\
 como o comportamento desktop foi preservado.

### Testes

Informar resultado:

```
npm run lint
PASS/FAIL

npm run test
PASS/FAIL
```

E informar as viewports validadas:

```
320
375
430
768
1024
1280
1440
```

---

## REGRA FINAL

**O KindCareSenior deve ter uma nova experiência mobile sem destruir ou redesenhar a experiência desktop existente.**

O objetivo é:

```
                KindCareSenior
                      │
             ┌────────┴────────┐
             │                 │
          MOBILE            DESKTOP
        < 768px             >= 768px
             │                 │
      Bottom Navigation       Sidebar
      Cards                   Tabelas
      1 coluna                Grids
      Layout vertical         Layout atual
      Touch friendly          Layout atual
```

**Mobile deve ser adaptado, não simplesmente uma versão comprimida do desktop.**

**Desktop deve permanecer como está.**

---

Essa versão eu considero mais segura para o seu projeto porque estabelece uma espécie de **“contrato de não regressão do desktop”**. O agente fica autorizado a mudar bastante coisa abaixo de `768px`, mas não tem liberdade para redesenhar o sistema inteiro enquanto resolve os problemas mobile.
