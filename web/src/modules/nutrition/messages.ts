/**
 * Catálogo de texto do módulo de Nutrição / SeniorNutri (TASK-306).
 *
 * Padrão (referência: TASK-603/604): os DOIS idiomas vivem neste arquivo e
 * `en` é tipado como `typeof ptBR`, então a paridade é exigida pelo
 * compilador, não por disciplina. O catálogo raiz só faz o spread
 * (`i18n/catalogs/pt-BR/index.ts` e `i18n/catalogs/en/index.ts`).
 *
 * PLURAL: o vue-i18n só pluraliza pelo parâmetro `count` — use `{count}`
 * na mensagem (mesma regra do módulo de Medicações).
 *
 * `incident_type` da API é string livre (max:50) vinda do backend: NÃO tem
 * chave de catálogo — exibe o valor cru.
 */
export const ptBR = {
  // Envelope `nutrition`: o catálogo raiz espalha este arquivo inteiro, então
  // o namespace precisa ser a CHAVE de topo — sem ela as chaves vazariam para
  // a raiz (`dashboard.title` em vez de `nutrition.dashboard.title`).
  nutrition: {
    dashboard: {
      title: "Nutrição",
      subtitle: "Visão geral do SeniorNutri — indicadores, alertas e ações rápidas",
      loadError: "Não foi possível carregar o painel de nutrição.",
      retry: "Tentar novamente",
      loading: "Carregando painel de nutrição…",
      refresh: "Atualizar",
      updatedAt: "Atualizado às {time}",
      refreshError: "Não foi possível atualizar. Mostrando dados das {time}.",

      kpis: {
        sectionTitle: "Indicadores do dia",
        activeResidents: "Residentes ativos",
        activePrescriptions: "Com prescrição ativa",
        mealsServed: "Refeições servidas hoje",
        averageAcceptance: "Taxa de aceitação média",
      },

      alerts: {
        sectionTitle: "Alertas em tempo real",
        lowIntake: {
          title: "Baixa ingestão",
          hint: "Recusas ou ingestão mínima nas últimas 24h",
          empty: "Nenhuma recusa recorrente nas últimas 24h.",
          records: "{count} refeições qualificadas nas últimas 24h",
        },
        hydration: {
          title: "Risco de desidratação",
          hint: "Abaixo de 60% da meta do dia, avaliado após as 15:00",
          empty: "Nenhum residente abaixo da meta hoje.",
          percentage: "{percentage}% da meta diária",
        },
        incidents: {
          title: "Intercorrências do dia",
          hint: "Linha do tempo de hoje",
          empty: "Nenhuma intercorrência registrada hoje.",
        },
        room: "Quarto {room}",
        unknownResident: "Residente não identificado",
      },

      quickActions: {
        sectionTitle: "Ações rápidas",
        newPrescription: "Nova Prescrição",
        newPrescriptionHint: "Visão clínica",
        kitchenMap: "Mapa de Copa & Cozinha",
        kitchenMapHint: "Produção da cozinha",
        registerIntake: "Registrar Ingestão",
        registerIntakeHint: "Visão dos cuidadores",
        comingSoon: "Em breve",
        noPermission: "Sem permissão",
      },
    },

    // -------------------------------------------------------------------------
    // TASK-307 — Visão Clínica da Nutricionista + Wizard de prescrição.
    // Os rótulos de enum (`dietTypes`, `routes`, `thickeningLevels`,
    // `mealTypes`) usam a CHAVE == valor do backend (regra do TASK-600).
    // -------------------------------------------------------------------------
    clinical: {
      title: "Visão Clínica da Nutrição",
      subtitle: "Prescrições dietéticas por residente",
      loadError: "Não foi possível carregar a visão clínica.",
      retry: "Tentar novamente",
      loading: "Carregando a visão clínica…",
      empty: "Nenhum residente encontrado.",
      room: "Quarto {room}",
      noActivePrescription: "Sem prescrição ativa",
      pagination: "Página {page} de {lastPage} · {total} residentes",
      previousPage: "Anterior",
      nextPage: "Próxima",

      filters: {
        sectionTitle: "Filtros",
        clear: "Limpar filtros",
        searchResident: "Buscar residente",
        searchPlaceholder: "Nome do residente…",
        dietType: "Tipo de dieta",
        allDiets: "Todas as dietas",
        onlyActive: "Apenas prescrições ativas",
        allergies: "Com alergia ou intolerância",
        attention: "Em atenção",
        attentionCriteria: "Critério “Em atenção”",
        attentionHint:
          "Baixa ingestão: dois ou mais registros de refeição recusada ou com consumo de 25% nas últimas 24 horas. Hidratação abaixo da meta: consumo inferior a 60% da meta no dia local, avaliado a partir das 15h no fuso do sistema.",
        attentionLoading: "Carregando alertas…",
        attentionError:
          "Não foi possível carregar os alertas. O filtro “Em atenção” está indisponível.",
      },

      allergies: {
        tag: "Alergia: {name}",
        more: "+{total}",
        pending: "Verificando alergias…",
        unavailable: "Alergias indisponíveis",
        checking: "Verificando alergias…",
        warning:
          "Alergias de {count} residente não puderam ser verificadas | Alergias de {count} residentes não puderam ser verificadas",
      },

      attention: {
        badge: "Em atenção",
        low_intake: "Baixa ingestão",
        hydration_risk: "Hidratação abaixo da meta",
      },

      notices: {
        residentsTruncated: "A lista mostra apenas os primeiros {count} residentes.",
      },

      status: {
        active: "Ativa",
        pending: "Pendente",
      },

      row: {
        prescribe: "Nova prescrição",
        viewPrescription: "Ver prescrição",
      },

      prescriptionView: {
        title: "Prescrição Dietética",
        back: "Voltar para a Visão Clínica",
        history: "Histórico de prescrições",
        empty: "Nenhuma prescrição encontrada para este residente.",
        loadingResident: "Carregando residente…",
        loadingDetail: "Carregando prescrição…",
        loadingHistory: "Carregando histórico…",
        residentError: "Não foi possível carregar o residente.",
        detailError: "Não foi possível carregar a prescrição.",
        historyError: "Não foi possível carregar o histórico de prescrições.",
        wrongResident: "Esta prescrição não pertence a este residente.",
        backToHistory: "Ver histórico deste residente",
        newVersion: "Nova versão",
        close: "Encerrar prescrição",
        closing: "Encerrando…",
        closeTitle: "Encerrar prescrição?",
        closeMessage:
          "As refeições desta prescrição sairão da produção da cozinha e da lista de refeições dos cuidadores. O residente continua na lista do cuidador e aparecerá como “Sem prescrição ativa” até que tenha uma nova prescrição.",
        closeSuccess: "Prescrição encerrada.",
        closeError: "Não foi possível encerrar a prescrição.",
        loadMore: "Carregar mais",
        active: "Ativa",
        closed: "Encerrada",
        validity: "Vigência",
        currentPeriod: "Desde {start} · em vigor",
        openPeriod: "Desde {start}",
        closedPeriod: "{start} a {end}",
        prescribedBy: "Prescrito por",
        prescribedAt: "Prescrito em",
        notes: "Observações",
        meals: "Refeições",
        noMeals: "Nenhuma refeição prescrita.",
        kcal: "{value} kcal",
        ml: "{value} ml",
      },

      // Enums compartilhados: a linha da tabela, o filtro e o wizard exibem
      // dieta/espessamento, então ficam na raiz (não dentro de `wizard`).
      dietTypes: {
        general: "Normal",
        soft: "Mole",
        pureed: "Purê",
        liquid: "Líquida",
        enteral: "Enteral",
      },
      thickeningLevels: {
        none: "Nenhum",
        level_1: "Nível 1",
        level_2: "Nível 2",
        level_3_honey: "Nível 3 (mel)",
        level_4_pudding: "Nível 4 (pudim)",
      },

      wizard: {
        title: "Nova Prescrição Dietética",
        stepIndicator: "Etapa {current} de {total}",
        stepsNav: "Etapas da prescrição",
        steps: {
          targets: "Metas & Parâmetros",
          specification: "Especificação Clínica",
          schedule: "Cronograma de Refeições",
          items: "Itens & Adaptações",
        },
        context: {
          age: "{age} anos",
          currentDiet: "Dieta atual",
          currentTargets: "Metas atuais",
          noPrevious: "Sem prescrição anterior",
          willClose: "Será encerrada ao salvar a nova prescrição",
        },
        fields: {
          validFrom: "Vigente desde",
          caloricTarget: "Meta calórica (kcal)",
          hydrationTarget: "Meta hídrica (ml)",
          dietType: "Tipo de dieta",
          route: "Via de administração",
          thickeningLevel: "Nível de espessamento",
          selectPlaceholder: "Selecione…",
          mealType: "Refeição",
          scheduledTime: "Horário",
          caregiverInstructions: "Orientações para o cuidador",
          itemDescription: "Item do cardápio",
          itemDescriptionPlaceholder: "Ex.: Arroz integral com legumes",
          preparationNotes: "Instruções de preparo",
          isSubstitution: "Substituição do cardápio geral",
          notes: "Observações",
        },
        meals: {
          sectionTitle: "Refeições previstas",
          add: "Adicionar refeição",
          remove: "Remover",
          empty: "Nenhuma refeição definida ainda.",
        },
        items: {
          add: "Adicionar item",
          remove: "Remover",
          empty: "Nenhum item adicionado.",
          mealHeading: "{meal} · {time}",
        },
        actions: {
          back: "Voltar",
          next: "Avançar",
          save: "Salvar prescrição",
          saving: "Salvando…",
        },
        errors: {
          invalidDate: "Informe a data de início da vigência.",
          futureDate: "A vigência não pode começar no futuro.",
          invalidTarget:
            "As metas precisam ser números inteiros maiores ou iguais a zero.",
          selectDietType: "Selecione o tipo de dieta.",
          atLeastOneMeal: "Adicione pelo menos uma refeição ao cronograma.",
          mealIncomplete: "Cada refeição precisa de tipo e horário.",
          itemIncomplete: "Cada item precisa de uma descrição.",
          noChanges: "Nenhuma alteração em relação à prescrição atual.",
        },
        confirm: {
          title: "Confirmar prescrição",
          message:
            "Atenção: Salvar esta nova prescrição encerrará a prescrição ativa anterior do residente.",
          activeChanged:
            "A prescrição ativa do residente mudou desde que você abriu a página. Revise o contexto da etapa 1 e confirme para salvar.",
          activeReplaced:
            "A prescrição ativa do residente mudou. Salvar agora encerrará a prescrição ativa atual: {diet}, vigente desde {since}.",
        },
        version: {
          title: "Nova versão da prescrição",
          basedOn: "Baseada na prescrição vigente desde {since}",
          invalidSource:
            "Não é possível criar uma nova versão a partir desta prescrição: ela não existe, não pertence a este residente ou não é mais a prescrição ativa.",
          backToPrescriptions: "Ver prescrições do residente",
        },
        page: {
          back: "Voltar para a Visão Clínica",
          loading: "Carregando o residente…",
          loadError: "Não foi possível carregar o residente.",
        },
        leave: {
          title: "Descartar alterações?",
          message:
            "Você tem alterações não salvas nesta prescrição. Se sair agora, elas serão perdidas.",
          confirm: "Descartar e sair",
          cancel: "Continuar editando",
        },
        messages: {
          created: "Prescrição criada com sucesso.",
          createError: "Não foi possível salvar a prescrição.",
        },
        routes: {
          oral: "Oral",
          enteral_tube: "Sonda enteral",
          nasogastric_tube: "Sonda nasogástrica",
        },
        mealTypes: {
          breakfast: "Café da manhã",
          morning_snack: "Lanche da manhã",
          lunch: "Almoço",
          afternoon_snack: "Lanche da tarde",
          dinner: "Jantar",
          supper: "Ceia",
        },
      },
    },

    // -------------------------------------------------------------------------
    // TASK-308 — Cozinha & Produção (KDS / Mapa de Copa). Visão de alto
    // contraste, somente leitura, SEM dado clínico sensível: exibe dieta,
    // consistência, via, substituições e alergias — nunca peso/IMC/diagnóstico.
    // -------------------------------------------------------------------------
    kitchen: {
      title: "Cozinha & Produção",
      subtitle:
        "Consolidado de panela, mapa de substituições e etiquetas de bandeja",
      loadError: "Não foi possível carregar a produção da cozinha.",
      retry: "Tentar novamente",
      loading: "Carregando a produção da cozinha…",

      mealType: {
        label: "Turno / Refeição",
        all: "Todas as refeições",
        // CHAVE == valor do enum MealType do backend.
        types: {
          breakfast: "Café da manhã",
          morning_snack: "Lanche da manhã",
          lunch: "Almoço",
          afternoon_snack: "Lanche da tarde",
          dinner: "Jantar",
          supper: "Ceia",
        },
      },

      tabs: {
        summary: "Consolidado de Produção",
        exceptions: "Mapa de Substituições por Leito",
      },

      summary: {
        sectionTitle: "Consolidado de Panela",
        totalMeals: "Total de refeições",
        byDiet: "Por tipo de dieta",
        byThickening: "Por consistência",
        byRoute: "Por via de administração",
        groupsTitle: "Lotes por dieta × consistência × via",
        mealsCount: "{total} refeições",
        empty: "Nenhuma produção para esta refeição.",
      },

      exceptions: {
        sectionTitle: "Substituições e exceções",
        room: "Quarto {room}",
        substitution: "Substituir por: {item}",
        item: "Item: {item}",
        preparationNote: "Preparo: {note}",
        caregiverInstructions: "Atenção: {instruction}",
        empty: "Nenhuma substituição ou exceção para esta refeição.",
      },

      labels: {
        title: "Etiquetas de Bandeja",
        print: "Imprimir Etiquetas de Bandeja",
        close: "Fechar",
        diet: "Dieta",
        consistency: "Consistência",
        thickening: "Espessamento",
        route: "Via",
        allergies: "Alergias",
        substitutions: "Substituições",
        noAllergies: "Sem alergias",
        noSubstitutions: "Sem substituições",
        empty: "Nenhuma etiqueta para esta refeição.",
        loading: "Carregando etiquetas…",
        loadError: "Não foi possível carregar as etiquetas de bandeja.",
        retry: "Tentar novamente",
      },

      // Rótulos de enum do domínio (chave == valor do backend): a tela não
      // depende do idioma da API. Copiados aqui porque o módulo é o dono do
      // próprio texto — não há dependência do catálogo `clinical`.
      dietTypes: {
        general: "Normal",
        soft: "Mole",
        pureed: "Purê",
        liquid: "Líquida",
        enteral: "Enteral",
      },
      thickeningLevels: {
        none: "Nenhum",
        level_1: "Nível 1",
        level_2: "Nível 2",
        level_3_honey: "Nível 3 (mel)",
        level_4_pudding: "Nível 4 (pudim)",
      },
      routes: {
        oral: "Oral",
        enteral_tube: "Sonda enteral",
        nasogastric_tube: "Sonda nasogástrica",
      },
    },

    // -------------------------------------------------------------------------
    // TASK-309 — Registro do Cuidador (mobile/tablet à beira do leito). Os
    // cartões reutilizam `clinical.dietTypes`/`clinical.thickeningLevels`
    // (mesmos enums, mesma tradução); só o que é exclusivo desta visão mora
    // aqui — inclusive os tokens de `incident_type` (`coughing` etc.) e o
    // enum `IngestionStatus` (chave == valor do backend).
    // -------------------------------------------------------------------------
    caregiver: {
      title: "Registro do Cuidador",
      titleByKind: {
        meal: "Registrar refeição",
        hydration: "Registrar hidratação",
      },
      showBoth: "Mostrar os dois registros",
      subtitle: "Refeições e hidratação à beira do leito",
      loadError: "Não foi possível carregar os residentes.",
      retry: "Tentar novamente",
      loading: "Carregando residentes…",
      empty: "Nenhum residente encontrado.",

      filters: {
        searchLabel: "Buscar residente",
        searchPlaceholder: "Buscar por nome ou quarto",
        floor: "Pavimento",
        floors: {
          all: "Todos",
          value: "{n}º andar",
          unknown: "Sem pavimento",
        },
      },

      notices: {
        allergiesUnavailable:
          "Não foi possível carregar as alergias de alguns residentes. Os cartões marcados como “Alergias indisponíveis” não confirmam a ausência de alergia.",
        residentsTruncated: "A lista mostra apenas os primeiros {count} residentes.",
        prescriptionsTruncated: "Não foi possível carregar todas as prescrições ativas.",
      },

      card: {
        room: "Quarto {room}",
        noRoom: "Sem quarto",
        allergyTag: "Alergia: {name}",
        moreAllergies: "+{total}",
        thickenedTag: "Espessado: {level}",
        noPrescription: "Sem prescrição ativa",
        prescriptionUnconfirmed: "Prescrição não confirmada",
        allergiesUnavailable: "Alergias indisponíveis",
        allergiesPending: "Verificando alergias…",
        registerMeal: "Registrar Refeição",
        registerHydration: "Registrar Hidratação",
        todayHydration: "Hoje: {ml} ml",
      },

      meal: {
        title: "Registrar Refeição",
        forResident: "{name}",
        prescribedMeal: "Refeição prescrita",
        suggestedMeal: "Sugestão",
        selectMeal: "Selecione a refeição servida para continuar.",
        substitution: "Substituição",
        statusLabel: "Aceitação da refeição",
        incidentsLabel: "Intercorrências (opcional)",
        notesLabel: "Observações (opcional)",
        notesPlaceholder: "Ex.: comeu devagar, recusou o lanche…",
        save: "Salvar registro",
        saving: "Salvando…",
        success: "Refeição de {name} registrada.",
        saveError: "Não foi possível registrar a refeição.",
        selectStatus: "Selecione a aceitação da refeição.",
        // CHAVE == valor do enum IngestionStatus do backend.
        ingestionStatuses: {
          full_100: "100%",
          partial_75: "75%",
          half_50: "50%",
          minimal_25: "25%",
          refused: "Recusado",
        },
        // Tokens estáveis de `incident_type` (ver INCIDENT_TYPES em
        // `constants.ts`).
        incidents: {
          coughing: "Tosse",
          choking: "Engasgo",
          drowsiness: "Sonolência",
        },
      },

      hydration: {
        title: "Registrar Hidratação",
        forResident: "{name}",
        today: "Hoje",
        todayAmount: "{ml} ml",
        goal: "Meta diária",
        noGoal: "Sem meta hídrica na prescrição ativa",
        progress: "{today} ml de {goal} ml",
        quickAdd: "Incrementos rápidos",
        amountLabel: "Volume (ml)",
        amountPlaceholder: "Ex.: 200",
        pending: "A registrar: {ml} ml",
        save: "Registrar {ml} ml",
        saving: "Salvando…",
        success: "{ml} ml registrados para {name}.",
        saveError: "Não foi possível registrar a hidratação.",
        amountRequired: "Informe um volume maior que zero.",
      },
    },
  },
};

export const en: typeof ptBR = {
  nutrition: {
    dashboard: {
      title: "Nutrition",
      subtitle: "SeniorNutri overview — metrics, alerts and quick actions",
      loadError: "Could not load the nutrition dashboard.",
      retry: "Try again",
      loading: "Loading nutrition dashboard…",
      refresh: "Refresh",
      updatedAt: "Updated at {time}",
      refreshError: "Could not refresh. Showing data from {time}.",

      kpis: {
        sectionTitle: "Today's metrics",
        activeResidents: "Active residents",
        activePrescriptions: "With active prescription",
        mealsServed: "Meals served today",
        averageAcceptance: "Average food acceptance rate",
      },

      alerts: {
        sectionTitle: "Real-time alerts",
        lowIntake: {
          title: "Low intake",
          hint: "Refusals or minimal intake in the last 24h",
          empty: "No recurrent refusals in the last 24h.",
          records: "{count} qualifying meals in the last 24h",
        },
        hydration: {
          title: "Dehydration risk",
          hint: "Below 60% of today's target, evaluated after 3:00 PM",
          empty: "No resident below the target today.",
          percentage: "{percentage}% of daily target",
        },
        incidents: {
          title: "Today's incidents",
          hint: "Today's timeline",
          empty: "No incidents recorded today.",
        },
        room: "Room {room}",
        unknownResident: "Unknown resident",
      },

      quickActions: {
        sectionTitle: "Quick actions",
        newPrescription: "New Prescription",
        newPrescriptionHint: "Clinical view",
        kitchenMap: "Kitchen & Service Map",
        kitchenMapHint: "Kitchen production",
        registerIntake: "Record Intake",
        registerIntakeHint: "Caregiver view",
        comingSoon: "Coming soon",
        noPermission: "No permission",
      },
    },

    clinical: {
      title: "Clinical Nutrition View",
      subtitle: "Dietary prescriptions by resident",
      loadError: "Could not load the clinical view.",
      retry: "Try again",
      loading: "Loading the clinical view…",
      empty: "No residents found.",
      room: "Room {room}",
      noActivePrescription: "No active prescription",
      pagination: "Page {page} of {lastPage} · {total} residents",
      previousPage: "Previous",
      nextPage: "Next",

      filters: {
        sectionTitle: "Filters",
        clear: "Clear filters",
        searchResident: "Search for a resident",
        searchPlaceholder: "Resident name…",
        dietType: "Diet type",
        allDiets: "All diets",
        onlyActive: "Active prescriptions only",
        allergies: "With allergy or intolerance",
        attention: "Needs attention",
        attentionCriteria: "“Needs attention” criteria",
        attentionHint:
          "Low intake: two or more refused or 25%-eaten meal records in the last 24 hours. Hydration below target: less than 60% of the target on the local day, evaluated from 3 pm system time.",
        attentionLoading: "Loading alerts…",
        attentionError:
          "Could not load the alerts. The “Needs attention” filter is unavailable.",
      },

      allergies: {
        tag: "Allergy: {name}",
        more: "+{total}",
        pending: "Checking allergies…",
        unavailable: "Allergies unavailable",
        checking: "Checking allergies…",
        warning:
          "Allergies of {count} resident could not be checked | Allergies of {count} residents could not be checked",
      },

      attention: {
        badge: "Needs attention",
        low_intake: "Low intake",
        hydration_risk: "Hydration below target",
      },

      notices: {
        residentsTruncated: "The list shows only the first {count} residents.",
      },

      status: {
        active: "Active",
        pending: "Pending",
      },

      row: {
        prescribe: "New prescription",
        viewPrescription: "View prescription",
      },

      prescriptionView: {
        title: "Dietary Prescription",
        back: "Back to Clinical View",
        history: "Prescription history",
        empty: "No prescriptions were found for this resident.",
        loadingResident: "Loading resident…",
        loadingDetail: "Loading prescription…",
        loadingHistory: "Loading history…",
        residentError: "Could not load the resident.",
        detailError: "Could not load the prescription.",
        historyError: "Could not load the prescription history.",
        wrongResident: "This prescription does not belong to this resident.",
        backToHistory: "View this resident's history",
        newVersion: "New version",
        close: "Close prescription",
        closing: "Closing…",
        closeTitle: "Close prescription?",
        closeMessage:
          "Meals from this prescription will be removed from kitchen production and from the caregivers’ meal list. The resident will remain on the caregiver list as “No active prescription” until a new prescription is created.",
        closeSuccess: "Prescription closed.",
        closeError: "Could not close the prescription.",
        loadMore: "Load more",
        active: "Active",
        closed: "Closed",
        validity: "Validity",
        currentPeriod: "In effect since {start}",
        openPeriod: "Since {start}",
        closedPeriod: "{start} to {end}",
        prescribedBy: "Prescribed by",
        prescribedAt: "Prescribed on",
        notes: "Notes",
        meals: "Meals",
        noMeals: "No meals were prescribed.",
        kcal: "{value} kcal",
        ml: "{value} ml",
      },

      dietTypes: {
        general: "Regular",
        soft: "Soft",
        pureed: "Pureed",
        liquid: "Liquid",
        enteral: "Enteral",
      },
      thickeningLevels: {
        none: "None",
        level_1: "Level 1",
        level_2: "Level 2",
        level_3_honey: "Level 3 (honey)",
        level_4_pudding: "Level 4 (pudding)",
      },

      wizard: {
        title: "New Dietary Prescription",
        stepIndicator: "Step {current} of {total}",
        stepsNav: "Prescription steps",
        steps: {
          targets: "Targets & Parameters",
          specification: "Clinical Specification",
          schedule: "Meal Schedule",
          items: "Items & Adaptations",
        },
        context: {
          age: "{age} years old",
          currentDiet: "Current diet",
          currentTargets: "Current targets",
          noPrevious: "No previous prescription",
          willClose: "Will be closed when the new prescription is saved",
        },
        fields: {
          validFrom: "Valid from",
          caloricTarget: "Caloric target (kcal)",
          hydrationTarget: "Hydration target (ml)",
          dietType: "Diet type",
          route: "Administration route",
          thickeningLevel: "Thickening level",
          selectPlaceholder: "Select…",
          mealType: "Meal",
          scheduledTime: "Time",
          caregiverInstructions: "Instructions for the caregiver",
          itemDescription: "Menu item",
          itemDescriptionPlaceholder: "E.g. Brown rice with vegetables",
          preparationNotes: "Preparation notes",
          isSubstitution: "Substitution of the general menu",
          notes: "Notes",
        },
        meals: {
          sectionTitle: "Scheduled meals",
          add: "Add meal",
          remove: "Remove",
          empty: "No meals defined yet.",
        },
        items: {
          add: "Add item",
          remove: "Remove",
          empty: "No items added yet.",
          mealHeading: "{meal} · {time}",
        },
        actions: {
          back: "Back",
          next: "Next",
          save: "Save prescription",
          saving: "Saving…",
        },
        errors: {
          invalidDate: "Enter the start date of the validity period.",
          futureDate: "The validity period cannot start in the future.",
          invalidTarget: "Targets must be whole numbers greater than or equal to zero.",
          selectDietType: "Select the diet type.",
          atLeastOneMeal: "Add at least one meal to the schedule.",
          mealIncomplete: "Each meal needs a type and a time.",
          itemIncomplete: "Each item needs a description.",
          noChanges: "No changes from the current prescription.",
        },
        confirm: {
          title: "Confirm prescription",
          message:
            "Attention: Saving this new prescription will close the resident's current active prescription.",
          activeChanged:
            "The resident's active prescription changed since you opened this page. Review the context in step 1 and confirm to save.",
          activeReplaced:
            "The resident's active prescription changed. Saving now will close the current active prescription: {diet}, in effect since {since}.",
        },
        version: {
          title: "New prescription version",
          basedOn: "Based on the prescription in effect since {since}",
          invalidSource:
            "A new version cannot be created from this prescription: it does not exist, does not belong to this resident or is no longer the active prescription.",
          backToPrescriptions: "View the resident's prescriptions",
        },
        page: {
          back: "Back to Clinical View",
          loading: "Loading resident…",
          loadError: "Could not load the resident.",
        },
        leave: {
          title: "Discard changes?",
          message:
            "You have unsaved changes in this prescription. If you leave now, they will be lost.",
          confirm: "Discard and leave",
          cancel: "Keep editing",
        },
        messages: {
          created: "Prescription created successfully.",
          createError: "Could not save the prescription.",
        },
        routes: {
          oral: "Oral",
          enteral_tube: "Enteral tube",
          nasogastric_tube: "Nasogastric tube",
        },
        mealTypes: {
          breakfast: "Breakfast",
          morning_snack: "Morning snack",
          lunch: "Lunch",
          afternoon_snack: "Afternoon snack",
          dinner: "Dinner",
          supper: "Supper",
        },
      },
    },

    kitchen: {
      title: "Kitchen & Production",
      subtitle: "Batch consolidation, substitution map and tray labels",
      loadError: "Could not load kitchen production.",
      retry: "Try again",
      loading: "Loading kitchen production…",

      mealType: {
        label: "Shift / Meal",
        all: "All meals",
        types: {
          breakfast: "Breakfast",
          morning_snack: "Morning snack",
          lunch: "Lunch",
          afternoon_snack: "Afternoon snack",
          dinner: "Dinner",
          supper: "Supper",
        },
      },

      tabs: {
        summary: "Production Consolidation",
        exceptions: "Substitution Map by Bed",
      },

      summary: {
        sectionTitle: "Batch Consolidation",
        totalMeals: "Total meals",
        byDiet: "By diet type",
        byThickening: "By consistency",
        byRoute: "By administration route",
        groupsTitle: "Batches by diet × consistency × route",
        mealsCount: "{total} meals",
        empty: "No production for this meal.",
      },

      exceptions: {
        sectionTitle: "Substitutions and exceptions",
        room: "Room {room}",
        substitution: "Replace with: {item}",
        item: "Item: {item}",
        preparationNote: "Preparation: {note}",
        caregiverInstructions: "Attention: {instruction}",
        empty: "No substitutions or exceptions for this meal.",
      },

      labels: {
        title: "Tray Labels",
        print: "Print Tray Labels",
        close: "Close",
        diet: "Diet",
        consistency: "Consistency",
        thickening: "Thickening",
        route: "Route",
        allergies: "Allergies",
        substitutions: "Substitutions",
        noAllergies: "No allergies",
        noSubstitutions: "No substitutions",
        empty: "No labels for this meal.",
        loading: "Loading labels…",
        loadError: "Could not load the tray labels.",
        retry: "Try again",
      },

      dietTypes: {
        general: "Regular",
        soft: "Soft",
        pureed: "Pureed",
        liquid: "Liquid",
        enteral: "Enteral",
      },
      thickeningLevels: {
        none: "None",
        level_1: "Level 1",
        level_2: "Level 2",
        level_3_honey: "Level 3 (honey)",
        level_4_pudding: "Level 4 (pudding)",
      },
      routes: {
        oral: "Oral",
        enteral_tube: "Enteral tube",
        nasogastric_tube: "Nasogastric tube",
      },
    },

    caregiver: {
      title: "Caregiver Log",
      titleByKind: {
        meal: "Log a meal",
        hydration: "Log hydration",
      },
      showBoth: "Show both logs",
      subtitle: "Meals and hydration at the bedside",
      loadError: "Could not load residents.",
      retry: "Try again",
      loading: "Loading residents…",
      empty: "No residents found.",

      filters: {
        searchLabel: "Search resident",
        searchPlaceholder: "Search by name or room",
        floor: "Floor",
        floors: {
          all: "All",
          value: "Floor {n}",
          unknown: "No floor",
        },
      },

      notices: {
        allergiesUnavailable:
          "Could not load the allergies of some residents. Cards marked “Allergies unavailable” do not confirm that there are no allergies.",
        residentsTruncated: "The list shows only the first {count} residents.",
        prescriptionsTruncated: "Could not load all active prescriptions.",
      },

      card: {
        room: "Room {room}",
        noRoom: "No room",
        allergyTag: "Allergy: {name}",
        moreAllergies: "+{total}",
        thickenedTag: "Thickened: {level}",
        noPrescription: "No active prescription",
        prescriptionUnconfirmed: "Prescription not confirmed",
        allergiesUnavailable: "Allergies unavailable",
        allergiesPending: "Checking allergies…",
        registerMeal: "Log Meal",
        registerHydration: "Log Hydration",
        todayHydration: "Today: {ml} ml",
      },

      meal: {
        title: "Log Meal",
        forResident: "{name}",
        prescribedMeal: "Prescribed meal",
        suggestedMeal: "Suggested",
        selectMeal: "Select the meal served to continue.",
        substitution: "Substitution",
        statusLabel: "Meal acceptance",
        incidentsLabel: "Incidents (optional)",
        notesLabel: "Notes (optional)",
        notesPlaceholder: "e.g. ate slowly, refused the snack…",
        save: "Save log",
        saving: "Saving…",
        success: "{name}'s meal was logged.",
        saveError: "Could not log the meal.",
        selectStatus: "Select the meal acceptance.",
        ingestionStatuses: {
          full_100: "100%",
          partial_75: "75%",
          half_50: "50%",
          minimal_25: "25%",
          refused: "Refused",
        },
        incidents: {
          coughing: "Coughing",
          choking: "Choking",
          drowsiness: "Drowsiness",
        },
      },

      hydration: {
        title: "Log Hydration",
        forResident: "{name}",
        today: "Today",
        todayAmount: "{ml} ml",
        goal: "Daily goal",
        noGoal: "No hydration goal in the active prescription",
        progress: "{today} ml of {goal} ml",
        quickAdd: "Quick increments",
        amountLabel: "Amount (ml)",
        amountPlaceholder: "E.g. 200",
        pending: "Logging: {ml} ml",
        save: "Log {ml} ml",
        saving: "Saving…",
        success: "{ml} ml logged for {name}.",
        saveError: "Could not log the hydration.",
        amountRequired: "Enter an amount greater than zero.",
      },
    },
  },
};
