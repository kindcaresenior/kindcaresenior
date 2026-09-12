# TASK-FIX-MEDICATIONS-MOBILE-003

## Ajuste Mobile da Agenda de Medicamentos — KindCareSenior

**Projeto:** `KindCareSenior`

**Diretório:** `web/`

**Branch sugerida:**

```text
fix/TASK-FIX-MEDICATIONS-MOBILE-003-agenda-responsive
```

---

# 1. Objetivo

Ajustar a tela:

```text
/medicamentos/agenda
```

para funcionar corretamente em dispositivos mobile, principalmente em **360px**, sem cortes, overflow horizontal ou perda de funcionalidade.

A implementação deve preservar integralmente o comportamento desktop e seguir os tokens e componentes existentes do projeto.

A tela deve se comportar como uma **interface mobile adaptada**, e não como uma versão desktop simplesmente comprimida.

---

# 2. Contexto atual

A tela atual é implementada no módulo:

```text
web/src/modules/medications/
```

e utiliza principalmente:

```text
views/MedicationsView.vue
views/components/MedicationStatsCards.vue
views/components/MedicationScheduleCard.vue
```

A `MedicationsView.vue` já possui:

- título "Gestão de Medicamentos";
- descrição;
- botão "Cadastrar Medicamento";
- botão "Novo Agendamento";
- navegação de data;
- filtro de status;
- cards de métricas;
- área principal de agendamentos;
- painel lateral de alertas/próximas horas;
- estado de loading;
- estado de erro.

A lógica de negócio existente deve ser preservada.

---

# 3. Problemas a corrigir

Na versão mobile da tela devem ser corrigidos principalmente:

### 3.1 Cabeçalho

Os dois botões:

```text
Cadastrar Medicamento
Novo Agendamento
```

não devem competir horizontalmente em telas estreitas.

Atualmente ambos utilizam `flex-1` no mobile e `whitespace-nowrap`.

Em mobile devem ficar:

```text
┌────────────────────────────┐
│ + Cadastrar Medicamento    │
└────────────────────────────┘

┌────────────────────────────┐
│ + Novo Agendamento         │
└────────────────────────────┘
```

ou outra composição equivalente que respeite a referência visual.

---

# 4. Navegação de data

Atualmente:

```text
Anterior
[ data ]
Próximo
Hoje
```

é renderizada como um grupo horizontal.

Em `360px`, essa composição não deve ultrapassar a viewport.

No mobile preferir:

```text
┌────────────────────────────┐
│  ‹ Anterior   11/09/2026  ›│
└────────────────────────────┘
```

ou:

```text
┌────────────────────────────┐
│        11/09/2026          │
├──────────────┬─────────────┤
│ ‹ Anterior   │ Próximo ›   │
└──────────────┴─────────────┘
```

A escolha deve respeitar o design aprovado e os componentes existentes.

### Regra

Não remover:

- anterior;
- próximo;
- seletor de data;
- botão Hoje quando aplicável.

Apenas adaptar sua composição.

---

# 5. Filtro de Status

Atualmente:

```text
Status:
Todas
Pendentes
Administradas
```

fica no mesmo bloco dos controles de data.

No mobile, deve ocupar uma linha própria.

Exemplo:

```text
Status

[ Todas ] [ Pendentes ] [ Administradas ]
```

Se a largura de 360px não comportar confortavelmente os três chips:

```text
[ Todas ] [ Pendentes ]
[ Administradas ]
```

é aceitável.

Não reduzir a fonte a ponto de prejudicar legibilidade.

---

# 6. Cards de resumo

Os cards:

```text
Pendentes
Realizados
Atrasados
```

devem ser responsivos.

Em mobile:

```text
┌──────────────┐ ┌──────────────┐
│ Pendentes    │ │ Realizados   │
│  4 doses     │ │ 12 doses     │
└──────────────┘ └──────────────┘

┌───────────────────────────────┐
│ Atrasados                     │
│ 1 alerta                      │
└───────────────────────────────┘
```

ou uma coluna única caso essa seja a composição visual mais adequada ao design.

Não permitir que um card:

- fique cortado;
- force largura mínima;
- gere scroll horizontal;
- tenha texto saindo da área.

A informação e os `data-test` existentes devem permanecer.

---

# 7. Seção de Agendamentos

Esta é a parte principal da tela.

A referência visual aprovada apresenta:

```text
Agendamentos
5 agendamentos para o turno matutino

[ Manhã ] [ Tarde ] [ Noite ]

[ 🔍 Filtrar por nome ]
```

A implementação atual já possui a lógica de:

- turno;
- busca;
- filtragem por residente;
- filtragem por medicamento.

**Não reimplementar essa lógica.**

A task deve somente adaptar a apresentação para mobile.

---

# 8. Tabs Manhã / Tarde / Noite

Em 360px os três tabs devem caber sem overflow.

Usar:

```text
[ Manhã ] [ Tarde ] [ Noite ]
```

com tamanho confortável para toque.

Não usar largura fixa excessiva.

Não permitir:

```text
[ Manhã ] [ Tarde ] [ Noite ] →
                         cortado
```

O estado ativo atual deve continuar sendo preservado.

A implementação existente usa:

```ts
const shiftTabs = [
  { id: "manha", label: "Manhã" },
  { id: "tarde", label: "Tarde" },
  { id: "noite", label: "Noite" },
];
```

e filtra os agendamentos pelo turno.

---

# 9. Busca

A busca por nome deve ocupar praticamente toda a largura disponível:

```text
┌──────────────────────────────┐
│ 🔍  Filtrar por nome         │
└──────────────────────────────┘
```

Deve respeitar:

```text
width: 100%
max-width: 100%
min-width: 0
```

Não deve criar overflow.

A busca deve continuar pesquisando:

- nome do residente;
- nome do medicamento.

A lógica atual já faz exatamente isso.

---

# 10. Agendamento em Mobile

A apresentação de cada agendamento deve deixar de depender de uma linha horizontal larga.

Cada item deve funcionar como card vertical.

Exemplo conceitual:

```text
┌──────────────────────────────┐
│ 08:00             Pendente   │
│                              │
│ 👤 Maria Silva               │
│    Quarto 102-A              │
│                              │
│ 💊 Cálcio + Vitamina D       │
│    1 comp. · Via Oral        │
│                              │
│              [ Administrar ] │
└──────────────────────────────┘
```

Para estados:

```text
Pendente
Atrasado
Checado
Cancelado
```

preservar as cores/classes de domínio existentes.

A função de confirmação deve continuar usando o fluxo existente:

```ts
store.confirmSchedule(schedule.id);
```

Não criar uma nova API para mobile.

---

# 11. Informações longas

Nomes de:

- residentes;
- medicamentos;
- rotas;
- observações;

podem ser longos.

Nenhum deles pode provocar overflow horizontal.

Utilizar adequadamente:

```text
min-w-0
truncate
break-words
overflow-hidden
```

conforme o conteúdo.

Não aplicar `break-all` indiscriminadamente.

---

# 12. Ações do agendamento

As ações:

```text
Administrar
Cancelar
```

ou equivalentes existentes devem continuar disponíveis conforme:

- status;
- permissão;
- regra de negócio.

Em mobile:

```text
┌──────────────────────────────┐
│ informações                  │
│                              │
│ [ Administrar ]              │
└──────────────────────────────┘
```

Se houver duas ações:

```text
[ Administrar ] [ Cancelar ]
```

somente se couberem confortavelmente.

Caso contrário:

```text
[ Administrar ]
[ Cancelar ]
```

é preferível a gerar overflow.

---

# 13. Estados de Status

Não alterar os valores de domínio.

Preservar:

```text
pending
administered
late
cancelled
```

e suas respectivas apresentações.

A implementação atual já possui os badges:

```text
Atrasado
Checado
Cancelado
Pendente
```

com classes próprias.

---

# 14. Painel "Próximas Horas"

No desktop o painel lateral apresenta os alertas/próximas administrações.

No mobile ele deve passar para uma posição abaixo da agenda.

Estrutura:

```text
Agenda
↓
Agendamentos
↓
Próximas Horas
↓
Controle Preciso
```

Não manter uma coluna lateral estreita no mobile.

A referência visual apresenta "Próximas Horas" como um card independente.

---

# 15. "Controle Preciso"

O card:

```text
Controle Preciso

Acompanhe a evolução clínica através
da adesão medicamentosa.
```

deve ocupar:

```text
w-full
```

no mobile.

Não usar largura fixa.

O conteúdo decorativo não pode provocar overflow.

A implementação atual utiliza um elemento decorativo de grande dimensão posicionado no canto do card.

Esse elemento deve continuar visualmente presente, mas nunca ultrapassar a viewport.

---

# 16. Ordem Mobile

A ordem recomendada:

```text
┌────────────────────────────┐
│ Gestão de Medicamentos     │
│ Gestão de agendamento...   │
│                            │
│ [ Cadastrar Medicamento ]  │
│ [ Novo Agendamento ]       │
│                            │
│ [ ‹ ] [ 11/09/2026 ] [ › ] │
│                            │
│ Status                     │
│ [Todas] [Pend.] [Adm.]     │
│                            │
│ ┌──────┐ ┌──────┐          │
│ │Pend. │ │Real. │          │
│ └──────┘ └──────┘          │
│ ┌────────────────────────┐ │
│ │ Atrasados              │ │
│ └────────────────────────┘ │
│                            │
│ ┌────────────────────────┐ │
│ │ Agendamentos           │ │
│ │                        │ │
│ │ [Manhã][Tarde][Noite]  │ │
│ │                        │ │
│ │ [🔍 Filtrar por nome]  │ │
│ │                        │ │
│ │ ┌────────────────────┐ │ │
│ │ │ 08:00   Pendente   │ │ │
│ │ │ Maria Silva        │ │ │
│ │ │ Cálcio + Vit. D    │ │ │
│ │ │ [ Administrar ]    │ │ │
│ │ └────────────────────┘ │ │
│ └────────────────────────┘ │
│                            │
│ ┌────────────────────────┐ │
│ │ Próximas Horas         │ │
│ └────────────────────────┘ │
│                            │
│ ┌────────────────────────┐ │
│ │ Controle Preciso       │ │
│ └────────────────────────┘ │
└────────────────────────────┘
```

---

# 17. Bottom Navigation

A tela deve respeitar a navegação mobile global já existente.

Não criar uma nova barra de navegação específica para medicamentos.

A Bottom Navigation existente utiliza cinco itens e ocupa a parte inferior da viewport.

O conteúdo da agenda precisa reservar espaço inferior suficiente para que o último card nunca fique escondido atrás dela.

---

# 18. AppTopbar

Não corrigir o hamburger nesta task.

A correção do hamburger/menu mobile pertence à:

```text
TASK-FIX-MOBILE-NAV-002
```

Esta task deve apenas garantir que a agenda seja compatível com o shell mobile corrigido.

Não duplicar lógica de menu em `MedicationsView.vue`.

---

# 19. Responsividade

Testar obrigatoriamente:

```text
320px
360px
375px
390px
414px
430px
```

E não regressar:

```text
768px
1024px
1280px
1440px
```

---

# 20. Regra de Overflow

Para cada viewport mobile:

```js
document.documentElement.scrollWidth;
```

deve ser:

```text
<= document.documentElement.clientWidth
```

Principalmente:

```text
360px
375px
430px
```

Não aceitar:

```text
scrollWidth > clientWidth
```

---

# 21. Proibição de solução superficial

**Não corrigir utilizando simplesmente:**

```css
overflow-x: hidden;
```

no `body`, `#app`, `.app-shell` ou container principal.

O agente deve localizar o elemento responsável pelo overflow e corrigir sua composição.

Essa regra é importante porque a task geral de responsividade já estabelece que esconder o overflow não é uma solução válida.

---

# 22. Tailwind / Design System

Usar somente os tokens existentes do projeto.

Não inventar:

```text
cores
fontes
border-radius
sombras
spacing
```

A referência visual deve ser reproduzida usando os tokens existentes.

Não adicionar dependências.

Não introduzir CSS global sem necessidade.

---

# 23. Lógica que não deve ser alterada

Preservar:

```text
loadDaySchedules()
loadStockAndCatalog()
loadStockAlerts()
confirmSchedule()
setFilterStatus()
shiftDate()
```

A tela atual carrega os dados de agenda, estoque e alertas no `onMounted`.

Também preservar:

```text
canManage
canConfirm
```

e suas regras de permissão.

---

# 24. Testes

Criar ou atualizar testes para garantir:

### Layout/estrutura

- [ ] título presente;
- [ ] ações presentes;
- [ ] controle de data presente;
- [ ] filtros presentes;
- [ ] cards de métricas presentes;
- [ ] agenda presente;
- [ ] tabs presentes;
- [ ] busca presente;
- [ ] Próximas Horas presente;
- [ ] Controle Preciso presente.

### Funcionalidade

- [ ] Anterior funciona;
- [ ] Próximo funciona;
- [ ] seletor de data funciona;
- [ ] Hoje funciona quando aplicável;
- [ ] filtro Todas funciona;
- [ ] filtro Pendentes funciona;
- [ ] filtro Administradas funciona;
- [ ] Manhã funciona;
- [ ] Tarde funciona;
- [ ] Noite funciona;
- [ ] busca por residente funciona;
- [ ] busca por medicamento funciona;
- [ ] administrar funciona;
- [ ] permissões continuam funcionando.

### Responsividade

Validar sem overflow:

```text
320
360
375
390
414
430
```

---

# 25. Teste específico de nomes longos

Adicionar casos com:

```text
residente:
"Maria Aparecida de Souza Oliveira"

medicamento:
"Carbonato de Cálcio + Vitamina D3"

e-mail/identificadores quando aplicável
```

O card não pode:

- aumentar a largura da página;
- cortar o botão;
- gerar scroll horizontal;
- deslocar o status para fora da tela.

---

# 26. Teste de agenda vazia

Garantir que em mobile o estado:

```text
Nenhum agendamento para este turno.
```

permaneça visualmente centralizado e sem overflow.

Não deixar um container vazio com altura/largura herdada do desktop.

---

# 27. Teste de loading

Os skeletons existentes devem continuar funcionando em mobile.

Os placeholders devem respeitar:

```text
w-full
max-w-full
```

e não criar largura maior que a viewport.

---

# 28. Teste de erro

O bloco:

```text
role="alert"
data-test="medications-error"
```

deve:

- ocupar a largura disponível;
- quebrar texto longo;
- não causar overflow;
- permanecer acessível.

---

# 29. Desktop — não regressão

Em:

```text
768px+
```

preservar a composição atual:

```text
Cabeçalho
Controles
Métricas
┌───────────────────────┬──────────────┐
│ Agendamentos          │ Próximas     │
│                       │ Horas        │
│                       │              │
│                       │ Controle     │
│                       │ Preciso      │
└───────────────────────┴──────────────┘
```

A implementação atual usa:

```html
grid grid-cols-1 lg:grid-cols-3
```

com a agenda ocupando duas colunas e os widgets ocupando a terceira.

Essa composição deve permanecer no desktop.

---

# 30. Não fazer

Não:

- alterar API;
- alterar backend;
- alterar endpoints;
- alterar modelos;
- alterar regras de status;
- alterar permissões;
- criar nova rota;
- criar uma página mobile separada;
- duplicar `MedicationsView`;
- duplicar a agenda;
- remover funcionalidade para caber em 360px;
- remover informações importantes;
- usar `overflow-x-hidden` como solução;
- alterar o desktop sem necessidade;
- criar novas dependências;
- criar novos tokens de design.

---

# 31. Critérios de aceite

## 360px

- [ ] página ocupa exatamente a viewport;
- [ ] nenhum corte horizontal;
- [ ] nenhum scroll horizontal;
- [ ] título legível;
- [ ] ações acessíveis;
- [ ] data acessível;
- [ ] filtros acessíveis;
- [ ] métricas acessíveis;
- [ ] tabs acessíveis;
- [ ] busca acessível;
- [ ] cards de agendamento acessíveis;
- [ ] ações de administração acessíveis;
- [ ] Próximas Horas acessível;
- [ ] Controle Preciso acessível;
- [ ] Bottom Navigation não cobre o conteúdo.

## 375–430px

- [ ] mesma funcionalidade;
- [ ] nenhuma quebra visual;
- [ ] nenhuma largura fixa inadequada;
- [ ] nenhum overflow.

## Desktop

- [ ] nenhuma regressão visual relevante;
- [ ] agenda continua em grid;
- [ ] widgets laterais continuam laterais;
- [ ] ações continuam funcionando;
- [ ] filtros continuam funcionando;
- [ ] administração continua funcionando.

---

# 32. Entrega

Ao finalizar, o agente deve informar:

### Arquivos alterados

```text
src/modules/medications/views/MedicationsView.vue
src/modules/medications/views/components/MedicationStatsCards.vue
src/modules/medications/views/components/MedicationScheduleCard.vue
...
```

Somente listar os que realmente foram alterados.

### Diagnóstico

Informar exatamente quais elementos estavam causando:

```text
overflow horizontal
```

e como foram corrigidos.

### Mobile

Confirmar testes em:

```text
320
360
375
390
414
430
```

### Desktop

Confirmar testes em:

```text
768
1024
1280
1440
```

### Comandos

Executar:

```bash
npm run lint
npm run test
npm run build
```

e reportar o resultado.

---

# REGRA FINAL

A implementação deve resultar em:

```text
              AGENDA DE MEDICAMENTOS
                       │
          ┌────────────┴────────────┐
          │                         │
       MOBILE                    DESKTOP
       < 768px                   >= 768px
          │                         │
    layout vertical          layout em grid
          │                         │
    cards empilhados          agenda + lateral
          │                         │
    controles adaptados       composição atual
          │                         │
    sem overflow             sem regressão
```

**A informação não deve ser removida para caber no mobile.**

**A interface deve se reorganizar para caber.**

**360px é o caso de teste principal.**

**A lógica existente permanece intacta; esta task é de apresentação/responsividade.**
