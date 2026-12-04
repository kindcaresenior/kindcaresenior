export const ptBR = {
  title: "SeniorNutri",
  summary:
    "Painel, prescrição dietética, cozinha e etiquetas de bandeja, e registro de refeições e hidratação.",
  topics: {
    dashboard: {
      title: "Ver o painel de Nutrição",
      imageAlt:
        "Painel de Nutrição no computador, com os indicadores do dia, os alertas em tempo real e as ações rápidas.",
      steps: [
        "No computador, clique em “Nutrição” no menu lateral e depois em “Visão Geral”. No celular, toque em “Mais” e depois em “Nutrição”.",
        "Em “Indicadores do dia”, veja os residentes ativos, os residentes com prescrição ativa, as refeições servidas hoje e a taxa de aceitação média.",
        "Em “Alertas em tempo real”, veja os residentes listados em “Baixa ingestão”, “Risco de desidratação” e “Intercorrências do dia”.",
        "Para atualizar os números na hora, clique em “Atualizar”. Se aparecer o aviso de erro, clique em “Tentar novamente”.",
        "Em “Ações rápidas”, toque no atalho que você precisa. Um atalho com a marca “Sem permissão” não abre para o seu perfil.",
      ],
      tip: "“Baixa ingestão” mostra quem teve, nas últimas 24 horas, duas ou mais refeições recusadas ou com só 25% de aceitação. “Risco de desidratação” aparece depois das 15:00, para quem bebeu menos de 60% da meta do dia. Enquanto a tela estiver aberta, ela se atualiza sozinha a cada minuto.",
    },
    clinicalList: {
      title: "Ver os residentes e as prescrições ativas",
      imageAlt:
        "Visão Clínica da Nutrição no computador, com os filtros e os cartões dos residentes, com os botões “Ver prescrição” e “Nova prescrição”.",
      steps: [
        "No painel de Nutrição, em “Ações rápidas”, clique em “Nova Prescrição”. Essa tela é a “Visão Clínica da Nutrição”.",
        "Para encontrar um residente, digite o nome em “Buscar residente” ou escolha uma dieta em “Tipo de dieta”.",
        "Para filtrar a lista, clique em “Apenas prescrições ativas”, “Com alergia ou intolerância” ou “Em atenção”. Para voltar à lista completa, clique em “Limpar filtros”.",
        "No cartão de cada residente, confira o status “Ativa” ou “Pendente”, as alergias e a dieta.",
        "Para ver a prescrição e o histórico, clique em “Ver prescrição” no cartão do residente.",
      ],
      tip: "O filtro “Em atenção” mostra os residentes que aparecem nos alertas de baixa ingestão ou de risco de desidratação do painel.",
    },
    prescribe: {
      title: "Criar uma prescrição dietética",
      steps: [
        "Na “Visão Clínica da Nutrição”, no cartão do residente, clique em “Nova prescrição”.",
        "Na etapa “Metas & Parâmetros”, confira “Vigente desde”. Preencha “Meta calórica (kcal)” e “Meta hídrica (ml)”, se houver meta. Depois, clique em “Avançar”.",
        "Na etapa “Especificação Clínica”, escolha o “Tipo de dieta”. Preencha “Via de administração”, “Nível de espessamento” e “Observações”, se precisar. Depois, clique em “Avançar”.",
        "Na etapa “Cronograma de Refeições”, clique em “Adicionar refeição”. Escolha a “Refeição” e o “Horário”. Se quiser, escreva as “Orientações para o cuidador”. Repita para cada refeição e clique em “Avançar”.",
        "Na etapa “Itens & Adaptações”, clique em “Adicionar item” em cada refeição. Escreva o “Item do cardápio” e, se for o caso, marque “Substituição do cardápio geral”. Depois, clique em “Salvar prescrição”.",
        "Se o residente já tiver prescrição ativa, aparece a janela “Confirmar prescrição”. Leia o aviso e clique em “Salvar prescrição” para confirmar.",
      ],
      tip: "Ao salvar, a prescrição ativa anterior do residente é encerrada. Use “Voltar” para corrigir uma etapa anterior. Se sair da página com alterações não salvas, o sistema pede confirmação antes de descartá-las.",
    },
    prescriptionVersion: {
      title: "Criar uma nova versão ou encerrar uma prescrição",
      steps: [
        "Na “Visão Clínica da Nutrição”, clique em “Ver prescrição” no cartão do residente.",
        "Em “Histórico de prescrições”, clique em uma prescrição para ver os detalhes dela.",
        "Se a prescrição estiver ativa, clique em “Nova versão”. A nova versão começa com os dados da atual. Siga as etapas até “Salvar prescrição”.",
        "Para encerrar a prescrição ativa, clique em “Encerrar prescrição”. Na janela “Encerrar prescrição?”, clique de novo em “Encerrar prescrição”.",
      ],
      tip: "Encerrar uma prescrição tira as refeições dela da produção da cozinha e da lista dos cuidadores. O residente continua na lista dos cuidadores, marcado como “Sem prescrição ativa”.",
    },
    kitchen: {
      title: "Ver a produção da cozinha",
      imageAlt:
        "Tela Cozinha & Produção no computador, com o filtro de refeição, o consolidado de produção e o botão Imprimir Etiquetas de Bandeja.",
      steps: [
        "No computador, clique em “Nutrição” no menu lateral. No celular, toque em “Mais” e depois em “Nutrição”. Se abrir o painel, clique em “Mapa de Copa & Cozinha”, em “Ações rápidas”.",
        "Em “Turno / Refeição”, escolha uma refeição ou “Todas as refeições”.",
        "Em “Consolidado de Produção”, veja o total de refeições e os lotes por tipo de dieta, consistência e via de administração.",
        "Clique em “Mapa de Substituições por Leito” para ver as substituições e as exceções de cada residente.",
      ],
      tip: "Para a equipe da cozinha, “Nutrição” abre direto esta tela, que se chama “Cozinha & Produção”. Ela é só para consulta: as mudanças são feitas na prescrição.",
    },
    kitchenLabels: {
      title: "Imprimir as etiquetas de bandeja",
      steps: [
        "Na tela “Cozinha & Produção”, escolha a refeição em “Turno / Refeição”. Com “Todas as refeições”, as etiquetas saem de todas as refeições.",
        "Clique em “Imprimir Etiquetas de Bandeja”, no alto da tela.",
        "Confira as etiquetas na janela. Cada uma mostra o quarto, o residente, a dieta, o espessamento, a via, as alergias e as substituições, quando houver.",
        "Dentro da janela, clique em “Imprimir Etiquetas de Bandeja” e escolha a impressora na janela de impressão.",
        "Para fechar sem imprimir, clique em “Fechar”.",
      ],
      tip: "O botão de imprimir, dentro da janela, só fica ativo quando há etiquetas para a refeição escolhida. Se aparecer o aviso de erro, clique em “Tentar novamente”.",
    },
    registerMeal: {
      title: "Registrar uma refeição",
      imageAlt:
        "Registro do Cuidador no celular, com a busca de residente e os cartões com os botões Registrar Refeição e Registrar Hidratação.",
      steps: [
        "No computador, clique em “Nutrição” no menu lateral e depois em “Registrar Hidratação / Refeição”. No celular, toque em “Mais” e depois em “Registrar Hidratação / Refeição”.",
        "Procure o residente em “Buscar residente” ou filtre por “Pavimento”. No cartão dele, toque em “Registrar Refeição”.",
        "Se houver refeições prescritas, toque na refeição servida. A refeição sugerida pelo horário vem marcada com “Sugestão”.",
        "Em “Aceitação da refeição”, toque em 100%, 75%, 50%, 25% ou “Recusado”.",
        "Se houver uma intercorrência, toque em “Tosse”, “Engasgo” ou “Sonolência”. Se quiser, escreva em “Observações (opcional)”.",
        "Toque em “Salvar registro”.",
      ],
      tip: "Aparece “Prescrição não confirmada” quando a lista de prescrições ativas não carregou por completo e este residente não está nela. Nesse caso, “Salvar registro” fica desabilitado.",
    },
    registerHydration: {
      title: "Registrar hidratação",
      steps: [
        "Abra a tela “Registro do Cuidador”, como no tópico anterior.",
        "No cartão do residente, toque em “Registrar Hidratação”.",
        "Veja “Hoje” e a barra de progresso. Se a prescrição não tiver meta hídrica, aparece “Sem meta hídrica na prescrição ativa”.",
        "Toque em “+100ml”, “+200ml” ou “+300ml” para somar o volume. Para outro valor, digite em “Volume (ml)”.",
        "Toque no botão que mostra o volume, por exemplo “Registrar 300 ml”.",
      ],
      tip: "Os botões “+100ml”, “+200ml” e “+300ml” somam ao volume. Para começar de novo, clique em “Cancelar” e abra a janela outra vez.",
    },
  },
};

export const en: typeof ptBR = {
  title: "SeniorNutri",
  summary:
    "Dashboard, diet prescriptions, kitchen and tray labels, and meal and hydration logs.",
  topics: {
    dashboard: {
      title: "See the Nutrition dashboard",
      imageAlt:
        "Nutrition dashboard on a computer, with today's metrics, real-time alerts and quick actions.",
      steps: [
        "On a computer, click “Nutrition” in the side menu and then “Overview”. On a phone, tap “More” and then “Nutrition”.",
        "Under “Today's metrics”, see the active residents, the residents with an active prescription, the meals served today and the average food acceptance rate.",
        "Under “Real-time alerts”, see the residents listed under “Low intake”, “Dehydration risk” and “Today's incidents”.",
        "To update the numbers right away, click “Refresh”. If the error message appears, click “Try again”.",
        "Under “Quick actions”, tap the shortcut you need. A shortcut marked “No permission” does not open for your role.",
      ],
      tip: "“Low intake” shows who had, in the last 24 hours, two or more meals refused or with only 25% eaten. “Dehydration risk” appears after 3:00 PM, for those who drank less than 60% of the target for the day. While the screen is open, it updates by itself every minute.",
    },
    clinicalList: {
      title: "See the residents and their active prescriptions",
      imageAlt:
        "Clinical Nutrition View on a computer, with the filters and the resident cards, with the “View prescription” and “New prescription” buttons.",
      steps: [
        "On the Nutrition dashboard, under “Quick actions”, click “New Prescription”. This screen is the “Clinical Nutrition View”.",
        "To find a resident, type the name in “Search for a resident” or choose a diet in “Diet type”.",
        "To filter the list, click “Active prescriptions only”, “With allergy or intolerance” or “Needs attention”. To go back to the full list, click “Clear filters”.",
        "On each resident's card, check the “Active” or “Pending” status, the allergies and the diet.",
        "To see the prescription and its history, click “View prescription” on the resident's card.",
      ],
      tip: "The “Needs attention” filter shows the residents who appear in the low intake or dehydration risk alerts of the dashboard.",
    },
    prescribe: {
      title: "Create a dietary prescription",
      steps: [
        "In the “Clinical Nutrition View”, on the resident's card, click “New prescription”.",
        "In the “Targets & Parameters” step, check “Valid from”. Fill in “Caloric target (kcal)” and “Hydration target (ml)”, if there is a target. Then click “Next”.",
        "In the “Clinical Specification” step, choose the “Diet type”. Fill in “Administration route”, “Thickening level” and “Notes”, if needed. Then click “Next”.",
        "In the “Meal Schedule” step, click “Add meal”. Choose the “Meal” and the “Time”. If you want, write the “Instructions for the caregiver”. Repeat for each meal and click “Next”.",
        "In the “Items & Adaptations” step, click “Add item” under each meal. Write the “Menu item” and, if it applies, check “Substitution of the general menu”. Then click “Save prescription”.",
        "If the resident already has an active prescription, the “Confirm prescription” window appears. Read the notice and click “Save prescription” to confirm.",
      ],
      tip: "When you save, the resident's previous active prescription is closed. Use “Back” to correct an earlier step. If you leave the page with unsaved changes, the system asks for confirmation before discarding them.",
    },
    prescriptionVersion: {
      title: "Create a new version or close a prescription",
      steps: [
        "In the “Clinical Nutrition View”, click “View prescription” on the resident's card.",
        "Under “Prescription history”, click a prescription to see its details.",
        "If the prescription is active, click “New version”. The new version starts with the data of the current one. Follow the steps up to “Save prescription”.",
        "To close the active prescription, click “Close prescription”. In the “Close prescription?” window, click “Close prescription” again.",
      ],
      tip: "Closing a prescription removes its meals from kitchen production and from the caregivers' list. The resident stays on the caregivers' list, marked “No active prescription”.",
    },
    kitchen: {
      title: "See the kitchen production",
      imageAlt:
        "Kitchen & Production screen on a computer, with the meal filter, the production summary and the Print Tray Labels button.",
      steps: [
        "On a computer, click “Nutrition” in the side menu. On a phone, tap “More” and then “Nutrition”. If the dashboard opens, click “Kitchen & Service Map” under “Quick actions”.",
        "Under “Shift / Meal”, choose a meal or “All meals”.",
        "Under “Production Consolidation”, see the total of meals and the batches by diet type, consistency and administration route.",
        "Click “Substitution Map by Bed” to see the substitutions and exceptions for each resident.",
      ],
      tip: "For the kitchen staff, “Nutrition” opens this screen directly. It is called “Kitchen & Production” and is for viewing only: changes are made in the prescription.",
    },
    kitchenLabels: {
      title: "Print the tray labels",
      steps: [
        "On the “Kitchen & Production” screen, choose the meal under “Shift / Meal”. With “All meals”, the labels are printed for all meals.",
        "Click “Print Tray Labels”, at the top of the screen.",
        "Check the labels in the window. Each one shows the room, the resident, the diet, the thickening, the route, the allergies and the substitutions, when there are any.",
        "Inside the window, click “Print Tray Labels” and choose the printer in the print window.",
        "To close without printing, click “Close”.",
      ],
      tip: "The print button inside the window is only active when there are labels for the chosen meal. If the error message appears, click “Try again”.",
    },
    registerMeal: {
      title: "Log a meal",
      imageAlt:
        "Caregiver Log on a phone, with the resident search and the cards with the Log Meal and Log Hydration buttons.",
      steps: [
        "On a computer, click “Nutrition” in the side menu and then “Log hydration / meal”. On a phone, tap “More” and then “Log hydration / meal”.",
        "Find the resident with “Search resident” or filter by “Floor”. On the resident's card, tap “Log Meal”.",
        "If there are prescribed meals, tap the meal served. The meal suggested by the time is marked “Suggested”.",
        "Under “Meal acceptance”, tap 100%, 75%, 50%, 25% or “Refused”.",
        "If there is an incident, tap “Coughing”, “Choking” or “Drowsiness”. If you want, write in “Notes (optional)”.",
        "Tap “Save log”.",
      ],
      tip: "“Prescription not confirmed” appears when the list of active prescriptions did not load completely and this resident is not on it. In that case, “Save log” is disabled.",
    },
    registerHydration: {
      title: "Log hydration",
      steps: [
        "Open the “Caregiver Log” screen, as in the previous topic.",
        "On the resident's card, tap “Log Hydration”.",
        "Check “Today” and the progress bar. If the prescription has no hydration target, “No hydration goal in the active prescription” appears.",
        "Tap “+100ml”, “+200ml” or “+300ml” to add the amount. For another amount, type it in “Amount (ml)”.",
        "Tap the button that shows the amount, for example “Log 300 ml”.",
      ],
      tip: "The “+100ml”, “+200ml” and “+300ml” buttons add to the amount. To start again, click “Cancel” and open the window again.",
    },
  },
};
