TASK-FIX-RESIDENT-DETAIL-MOBILE-004

Ajuste Mobile da Tela de Detalhe do Residente --- KindCareSenior

Projeto: KindCareSenior
Área: web/src/modules/residentes/
Tipo: fix --- responsividade/usabilidade mobile
Branch sugerida:
fix/TASK-FIX-RESIDENT-DETAIL-MOBILE-004-responsive

1. Objetivo

Melhorar a responsividade e a usabilidade da tela de detalhe do
residente em dispositivos mobile, com foco principal em 360px,
preservando a lógica de negócio, permissões, rotas e componentes globais
existentes.

A tela deve se reorganizar para caber na viewport. Não remover
informação apenas para acomodar telas pequenas.

A referência visual fornecida mostra a ficha do residente com:

breadcrumb;

card de resumo do residente;

status;

acomodação e admissão;

botão de edição;

abas do prontuário;

diagnósticos;

alergias;

sinais vitais;

contatos de emergência.

2. Arquivos envolvidos

A implementação atual identifica como principais pontos:

web/src/modules/residentes/views/ResidentDetailView.vue
web/src/modules/residentes/components/ResidentDetailHeader.vue
web/src/modules/residentes/views/sections/AllergiesSection.vue
web/src/modules/residentes/views/sections/HealthRecordsSection.vue
web/src/modules/residentes/views/sections/NursingNotesSection.vue
web/src/modules/residentes/views/sections/ResidentMedicationsSection.vue

O ResidentDetailView.vue já centraliza as cinco abas:

overview
allergies
health
notes
medications

e mantém a aba ativa localmente. Não alterar essa lógica.

3. Problemas observados

3.1 Abas horizontais

As abas possuem conteúdo maior que a largura disponível em mobile. Na
referência visual, a aba Evoluções de Enfermagem fica parcialmente
cortada.

A implementação pode continuar usando rolagem horizontal para as abas,
mas deve:

manter cada aba inteira como alvo de toque;

impedir que o conteúdo da página inteiro tenha overflow horizontal;

permitir que o usuário alcance todas as abas;

preservar o indicador da aba ativa;

não reduzir a fonte a ponto de prejudicar legibilidade.

Não substituir por uma segunda navegação mobile paralela.

4. Breadcrumb

O breadcrumb deve funcionar em 360px.

Composição esperada:

← Residentes  >  Marilena Pereira

Regras:

Residentes deve continuar acionável;

o nome do residente pode usar truncate;

nenhum texto deve escapar horizontalmente;

manter alvo de toque adequado.

5. Card do residente

O card superior deve preservar:

avatar/iniciais;

nome;

idade;

sexo;

status;

condição assistencial;

acomodação;

data de admissão;

botão de edição.

A implementação existente já usa min-w-0 em pontos importantes.
Preservar essa estratégia.

Em 360px:

nome longo não deve causar overflow;

badges podem quebrar para uma segunda linha;

acomodação e admissão devem continuar legíveis;

botão Editar Perfil deve ocupar a largura disponível quando
necessário;

nenhum elemento deve ser cortado.

Preferir uma composição vertical em mobile quando a composição
horizontal ficar apertada.

6. Status e badges

Os badges de status devem poder quebrar:

[ Pré-admissão ] [ Observação ]

e, caso necessário:

[ Pré-admissão ]
[ Observação ]

Não utilizar largura fixa.

Não esconder badges.

Preservar classes e valores de domínio existentes.

7. Acomodação e admissão

O bloco de metadados deve continuar organizado em duas colunas quando
houver espaço.

Em telas muito estreitas, se necessário, permitir:

Acomodação
Quarto Alta B

Admissão
31/08/2026

O critério principal é legibilidade sem overflow.

8. Abas do prontuário

As abas atuais são:

Geral
Alergias
Histórico de Saúde
Evoluções de Enfermagem
Medicamentos

No mobile:

manter overflow-x-auto somente no container das abas;

esconder a scrollbar visualmente, se esse padrão já estiver
presente;

não aplicar overflow-x-hidden no body como solução;

garantir que cada aba seja totalmente alcançável;

manter aria/acessibilidade existente;

manter data-test existente.

A aba ativa deve continuar sendo controlada por activeTab.

9. Diagnósticos principais

Na seção de saúde/diagnósticos, textos longos podem disputar espaço com
badges como:

CRÔNICO
Em Acompanhamento

Ajustar o layout para que:

o diagnóstico possa quebrar linha;

o badge não seja cortado;

não exista overflow horizontal;

o badge possa ir para uma segunda linha quando necessário;

a leitura continue confortável em 360px.

Não truncar o nome do diagnóstico se isso esconder informação clínica
relevante.

10. Alergias

A seção deve funcionar normalmente em 360px.

Para itens longos:

nome da alergia deve quebrar corretamente;

badge de severidade não deve sair do card;

observações devem quebrar linha;

botões de ação devem permanecer acessíveis;

estado vazio deve ocupar a largura disponível.

Não alterar regras de permissão ou comportamento CRUD.

11. Últimos sinais vitais

A referência utiliza uma grade 2×2:

┌──────────────┐ ┌──────────────┐
│ Pressão      │ │ Frequência   │
│ 120/80       │ │ 72           │
├──────────────┤ ├──────────────┤
│ Temperatura  │ │ Saturação    │
│ 36.5         │ │ 98           │
└──────────────┘ └──────────────┘

Preservar a grade 2×2 em mobile quando ela couber.

O cabeçalho:

Últimos Sinais Vitais       Aferido hoje às 08:00

deve poder reorganizar para duas linhas em 360px:

Últimos Sinais Vitais
Aferido hoje às 08:00

Não reduzir a tipografia excessivamente.

12. Contatos de emergência

Preservar os contatos como cards com:

nome;

parentesco;

telefone;

botão de ligação.

Exemplo:

┌──────────────────────────────┐
│ 👤 João Silva            📞  │
│    Filho • (11) 98765-4321   │
└──────────────────────────────┘

Regras:

usar min-w-0 no bloco textual;

telefone pode truncar somente quando necessário;

botão de ligação deve permanecer totalmente visível;

manter alvo de toque confortável;

não gerar overflow horizontal.

13. Ação de emergência

O código de referência contém um EmergencyActionBanner, mas o bloco
atual está vazio.

Nesta task:

Se o backend/fluxo de emergência ainda não estiver implementado

Não criar uma falsa ação funcional.

Pode ser preparado apenas o espaço/componente visual se isso for
compatível com a arquitetura atual, mas não simular persistência ou
disparo de emergência.

Se o componente funcional já existir no projeto

Integrá-lo visualmente à tela sem duplicar lógica.

O projeto já possui design aprovado para o botão de emergência e o tema
deve ser tratado como ação global, não como lógica exclusiva da página
de residente.

14. Bottom Navigation

A navegação inferior é responsabilidade do shell global:

src/App.vue
src/components/AppBottomNav.vue

ResidentDetailView.vue não deve criar uma Bottom Navigation própria.

Garantir somente que:

o conteúdo final tenha espaço inferior;

o último card não fique escondido atrás da navegação;

a rolagem permita alcançar o final da página.

O App.vue já reserva pb-20 no conteúdo mobile.

15. Topbar / menu

Não implementar hamburger ou menu local nesta tela.

A navegação global é responsabilidade de:

AppSidebar.vue
AppTopbar.vue
AppBottomNav.vue
AppLayout/App shell

Qualquer correção do hamburger deve permanecer na task de navegação
mobile global.

16. Regra de overflow

Testar obrigatoriamente:

320px
360px
375px
390px
414px
430px

Para cada largura:

document.documentElement.scrollWidth
  <= document.documentElement.clientWidth

O scroll horizontal deve existir somente dentro de componentes que
realmente necessitem dele, como as abas.

Não utilizar:

overflow-x: hidden;

no body, #app ou container global como correção superficial.

17. Desktop

Não alterar desnecessariamente a composição desktop.

Validar pelo menos:

768px
1024px
1280px
1440px

O ajuste deve usar breakpoints e classes Tailwind existentes.

18. Lógica que não deve ser alterada

Não modificar:

loadResident;

activeTab;

residentId;

goBack;

goToEdit;

stores;

APIs;

permissões;

rotas;

estados de domínio;

regras de alergias;

regras de prontuário;

regras de evoluções;

regras de medicamentos.

Esta é uma task de apresentação/responsividade.

19. Testes

Adicionar ou atualizar testes quando necessário.

Estrutura

breadcrumb presente;

card do residente presente;

botão de edição respeita permissão;

todas as abas presentes;

seção de alergias funciona;

histórico de saúde funciona;

evoluções de enfermagem funciona;

medicamentos funciona;

contatos de emergência permanecem acessíveis.

Abas

Geral;

Alergias;

Histórico de Saúde;

Evoluções de Enfermagem;

Medicamentos.

Responsividade

Validar visualmente em:

320
360
375
390
414
430

20. Casos de conteúdo longo

Testar pelo menos:

Nome:
Marilena Pereira de Souza Oliveira

Diagnóstico:
Hipertensão Arterial Sistêmica

Alergia:
Dipirona Sódica

Contato:
João da Silva Pereira
Filho • (11) 98765-4321

Nenhum desses dados deve provocar overflow horizontal.

21. Não fazer

Não:

criar uma página mobile separada;

duplicar ResidentDetailView;

criar uma segunda navegação global;

alterar backend;

criar endpoints;

alterar permissões;

alterar rotas;

remover informação clínica;

usar overflow-x-hidden global;

reduzir fontes indiscriminadamente;

introduzir novas dependências;

criar novos tokens de design;

copiar literalmente o HTML do Stitch;

alterar a lógica de negócio para resolver um problema visual.

22. Critérios de aceite

360px

nenhuma parte da página fica cortada;

nenhum overflow horizontal global;

breadcrumb utilizável;

nome e badges do residente legíveis;

acomodação e admissão legíveis;

botão de edição acessível;

todas as abas alcançáveis;

diagnósticos não colidem com badges;

alergias não quebram o layout;

sinais vitais permanecem em grade utilizável;

contatos de emergência não cortam telefone/nome;

conteúdo final não fica escondido pela Bottom Navigation.

375--430px

mesma funcionalidade;

composição visual estável;

sem overflow horizontal global.

Desktop

nenhuma regressão relevante;

layout existente preservado;

permissões preservadas;

navegação preservada.

23. Comandos de validação

Executar na pasta web/:

npm run lint
npm run test
npm run build

Reportar:

resultado de cada comando;

arquivos alterados;

eventuais limitações de teste visual.

24. Entrega

Ao finalizar, informar:

Arquivos alterados

Listar somente os arquivos realmente modificados.

Diagnóstico

Explicar quais elementos causavam problemas em 360px.

Solução

Descrever como cada problema foi resolvido.

Validação

Confirmar os testes mobile e desktop executados.

Regra final

A tela deve seguir o princípio:

Desktop
  ↓
layout completo

Mobile
  ↓
mesma informação
  ↓
componentes reorganizados
  ↓
sem cortes
  ↓
sem overflow global
  ↓
sem perda de funcionalidade

360px é o caso principal de aceite.