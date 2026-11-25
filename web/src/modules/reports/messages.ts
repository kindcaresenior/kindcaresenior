/**
 * Catálogo de texto do módulo de Relatórios (TASK-312).
 *
 * Padrão (referência: TASK-604): os DOIS idiomas vivem neste arquivo e `en` é
 * tipado como `typeof ptBR`, então a paridade é exigida pelo compilador, não
 * por disciplina. O catálogo raiz (`src/i18n/catalogs/{pt-BR,en}/index.ts`) só
 * faz o spread do namespace `reports`.
 *
 * Chaves de enum são o VALOR que a API devolve (ver AGENTS.md): o backend é
 * English-only e devolve `active`, `low`, `breakfast`...; aqui a chave É o
 * valor e o texto é a tradução. Valores vindos da API nunca são traduzidos no
 * código — só os rótulos.
 */
export const ptBR = {
  // Envelope `reports`: o catálogo raiz espalha este arquivo inteiro, então o
  // namespace precisa ser a CHAVE de topo.
  reports: {
    residentEvolution: {
      title: "Evolução do residente",
      subtitle: "Sinais vitais, peso, alimentação, medicação e evoluções do residente no período.",
      view: "Ver evolução",
      choose: "Escolha um residente para ver a evolução.",
      select: "Selecione um residente",
      search: "Buscar residente",
      diagnoses: "Diagnósticos",
      allergies: "Alergias",
      allergy: "{name} · {severity}",
      contact: "Contato de emergência",
      years: "{age} ano | {age} anos",
      room: "Quarto {room}",
      notes: "Evoluções",
      perDay: "Média de {value} por dia",
      pressure: "Pressão arterial média",
      pressureValue: "{systolic}/{diastolic} mmHg",
      peak: "Pico {value} em {date}",
      glucose: "Glicemia média",
      glucoseValue: "{value} mg/dL",
      range: "Mínima {min} · máxima {max}",
      oxygen: "SpO2 média",
      percentValue: "{value}%",
      minimum: "Mínima {value}",
      weight: "Peso",
      weightValue: "{value} kg",
      weightDetails: "IMC {bmi} · {date}",
      estimated: "Estimado",
      change: "{weight} kg ({percent}%) em {days} dia | {weight} kg ({percent}%) em {days} dias",
      noMeasurements: "Sem aferições no período",
      noWeight: "Nenhum peso registrado",
      historyTitle: "Histórico de evoluções",
      historyCount: "{count} registro | {count} registros",
      historyShift: "Turno do histórico de evoluções",
      medication: {
        title: "Medicação no período",
        subtitle: "Doses previstas no período e uso de medicamentos se necessário",
        administered: "Doses administradas",
        cancelled: "Doses canceladas",
        not_administered: "Doses não administradas",
        overdue: "horário vencido sem registro",
        cancellation: "{date} · {medication} · {reason}",
        noReason: "Motivo não informado",
        asNeeded: "Medicamentos se necessário",
        times: "{times} vez | {times} vezes",
        noUse: "Nenhum uso no período",
      },
    },

    // Gráficos SVG do relatório de evolução (TASK-724e). Cores e formatos
    // ficam no componente; aqui só o texto.
    charts: {
      /** Dia sem lançamento na fonte (`logs: 0`) — nunca "0". */
      noLog: "Sem registro",
      vitalSigns: {
        title: "Pressão arterial e frequência cardíaca",
        subtitle: "Aferições seriadas no intervalo selecionado",
        systolic: "Sistólica",
        diastolic: "Diastólica",
        heartRate: "FC (bpm)",
        heartRateValue: "{value} bpm",
        empty: "Sem aferições no período",
        aria: "Pressão arterial de {from} a {to}",
        ariaPeak: "Pressão arterial de {from} a {to}, pico {value} em {date}",
        table: "Aferições de pressão arterial e frequência cardíaca no período",
        dateTime: "Data e hora",
      },
      weight: {
        title: "Evolução do peso corporal",
        subtitle: "Medições em balança física e estimativas indiretas",
        measured: "Balança",
        estimated: "Estimado",
        empty: "Nenhum peso registrado no período",
        aria: "Peso corporal de {from} a {to}",
        table: "Pesagens registradas no período",
        dateTime: "Data e hora",
        amount: "Peso",
        origin: "Origem",
      },
      hydration: {
        title: "Hidratação diária (ml)",
        subtitle: "Volume hídrico total ingerido por dia",
        target: "Meta {value} ml",
        met: "Meta atingida em {met} de {total} dia | Meta atingida em {met} de {total} dias",
        noTarget: "Sem meta de hidratação na prescrição nutricional",
        empty: "Sem registros de hidratação no período",
        aria: "Hidratação diária de {from} a {to}",
        ariaTarget: "Hidratação diária de {from} a {to}, meta de {target} ml",
        table: "Volume hídrico ingerido por dia",
        date: "Data",
        volume: "Volume (ml)",
      },
      meals: {
        title: "Aceitação média das refeições diárias (%)",
        subtitle: "Percentual médio diário de aceitação alimentar",
        accepted: "Aceita",
        refusal: "Recusa registrada",
        empty: "Sem registros de refeição no período",
        noRefusals: "Nenhuma recusa no período",
        refusalCount: "{count} recusa no período | {count} recusas no período",
        refusalFooter: "{count} · {types}",
        aria: "Aceitação das refeições de {from} a {to}",
        ariaRefusals: "{summary} · {count} recusa no período | {summary} · {count} recusas no período",
        table: "Aceitação média diária das refeições",
        date: "Data",
        acceptance: "Aceitação (%)",
        refusals: "Recusas",
      },
    },
    evolution: { newEvolution: "Nova evolução", total: "Evoluções registradas", residents: "Residentes com registro", author: "Autor", date: "Data e hora", shift: "Turno", unavailable: "Autor indisponível", search: "Buscar residente", more: "Carregar mais", details: "Ver evolução", hide: "Ocultar evolução", retry: "Tentar novamente", searchError: "Não foi possível buscar residentes.", eyebrow: "Prontuário eletrônico • Enfermagem", subtitle: "Consulte e filtre os registros de evolução, a avaliação e os sinais vitais de cada turno.", searchPlaceholder: "Nome do residente...", action: "Ação", vitalsTitle: "Sinais vitais registrados", descriptionTitle: "Descrição da evolução", noText: "Sem descrição em texto.", viewResident: "Ver ficha do residente", listTitle: "Registros do período", filteredCount: "Filtrado ({count})" },
    terms: {
      unknownValue: "—",
      notAvailable: "—",
      resident: "Residente",
      caregiver: "Cuidador(a)",
      medication: "Medicamento",
      total: "Total",
    },

    // Chaves nunca podem ter leaf === valor no pt-BR (guarda de tradução),
    // por isso `milliliters` e não `ml`.
    units: {
      milliliters: "ml",
      days: "dias",
      meals: "refeições",
      people: "pessoas",
      items: "itens",
    },

    actions: {
      export: "Exportar CSV",
      exporting: "Exportando...",
      exportAria: "Exportar o relatório em formato CSV",
      apply: "Aplicar",
      reset: "Limpar filtros",
      backToReports: "Voltar para Relatórios",
      viewHistory: "Histórico de atividades",
      select: "Selecione",
    },

    states: {
      loading: "Carregando relatório...",
      empty: "Nenhum registro encontrado para os filtros selecionados.",
      error: "Não foi possível carregar o relatório.",
      exportError: "Não foi possível exportar o CSV.",
    },

    period: {
      title: "Período",
      summary: "Período: {from} a {to}",
      from: "De",
      to: "Até",
      quick7: "7 dias",
      quick30: "30 dias",
      quick90: "90 dias",
      generatedAt: "Gerado em",
      snapshot: "Foto do momento — não depende do período",
    },

    pagination: {
      summary: "Mostrando {start} a {end} de {total} registros",
      page: "Página {page} de {total}",
      previous: "Página anterior",
      next: "Próxima página",
    },

    filters: {
      title: "Filtros",
      resident: "Residente",
      status: "Status",
      dietType: "Tipo de dieta",
      mealType: "Tipo de refeição",
      belowMinimum: "Abaixo do mínimo",
      controlled: "Controlados",
      expiringInDays: "Vence em até (dias)",
      search: "Buscar por nome, princípio ativo ou lote",
      all: "Todos",
    },

    hub: {
      badge: "Relatórios",
      title: "Central de Relatórios",
      subtitle:
        "Indicadores operacionais da sua instituição, em modo somente leitura.",
      historyHint:
        "Precisa consultar quem acessou ou alterou um registro? Veja o histórico de atividades.",
      cards: {
        "resident-evolution": { title: "Evolução do residente", description: "Indicadores e histórico de um residente." },
        "nursing-evolutions": { title: "Evoluções de Enfermagem", description: "Registros de enfermagem por período e residente." },
        occupancy: {
          title: "Ocupação",
          description:
            "Distribuição atual dos residentes por status, cuidado e faixa etária.",
        },
        "medication-adherence": {
          title: "Adesão à medicação",
          description:
            "Doses agendadas, administradas, atrasadas e pendentes no período.",
        },
        stock: {
          title: "Estoque",
          description:
            "Posição de medicamentos, rupturas, itens abaixo do mínimo e validade.",
        },
        nutrition: {
          title: "Nutrição",
          description:
            "Aceitação de refeições, recusas e ingestão de líquidos vs. meta.",
        },
      },
    },

    kpi: {
      activeNow: "Residentes ativos",
      admitted: "Admissões no período",
      discharged: "Altas no período",
      scheduled: "Doses agendadas",
      administered: "Administradas",
      late: "Atrasadas",
      pending: "Pendentes",
      cancelled: "Canceladas",
      adherenceRate: "Taxa de adesão",
      totalItems: "Itens no estoque",
      activeItems: "Itens ativos",
      belowMinimum: "Abaixo do mínimo",
      outOfStock: "Em estoque zero",
      expiringIn90Days: "Vencem em 90 dias",
      expired: "Vencidos",
      controlled: "Controlados",
      mealsLogged: "Refeições registradas",
      residentsWithIntake: "Residentes com ingestão",
      averageAcceptance: "Aceitação média",
      refusals: "Recusas",
      incidents: "Intercorrências",
      hydrationMlTotal: "Líquidos ingeridos",
      residentsBelowHydrationTarget: "Abaixo da meta de hidratação",
    },

    sections: {
      byStatus: "Por status",
      byCareStatus: "Por nível de cuidado",
      byAgeRange: "Por faixa etária",
      byResident: "Por residente",
      byCaregiver: "Por cuidador(a)",
      byMealType: "Por tipo de refeição",
      byDietType: "Por tipo de dieta",
      rows: "Detalhamento",
    },

    occupancy: {
      title: "Relatório de Ocupação",
      subtitle:
        "Retrato atual da população da instituição. Não há taxa de ocupação: o modelo não guarda capacidade de leitos.",
      table: {
        resident: "Residente",
        room: "Quarto",
        status: "Status",
        careStatus: "Nível de cuidado",
        birthDate: "Nascimento",
        age: "Idade",
        admissionDate: "Admissão",
        dischargeDate: "Alta",
      },
    },

    adherence: {
      title: "Adesão à Medicação",
      subtitle:
        "Doses agendadas no período. Canceladas saem do denominador da taxa de adesão.",
      table: {
        resident: "Residente",
        room: "Quarto",
        scheduled: "Agendadas",
        administered: "Administradas",
        late: "Atrasadas",
        pending: "Pendentes",
        cancelled: "Canceladas",
        rate: "Adesão",
        caregiver: "Cuidador(a)",
      },
      noRate: "Sem doses",
    },

    stock: {
      title: "Posição de Estoque",
      subtitle:
        "Foto do momento do estoque. Não há tabela de movimentação, então não há histórico de entradas e saídas.",
      table: {
        name: "Medicamento",
        activeIngredient: "Princípio ativo",
        form: "Forma",
        stock: "Estoque",
        minimum: "Mínimo",
        level: "Nível",
        lot: "Lote",
        expiration: "Validade",
        daysToExpire: "Dias p/ vencer",
        controlled: "Controlado",
        prescriptionType: "Tipo de receita",
        status: "Status",
      },
    },

    nutrition: {
      title: "Nutrição e Hidratação",
      subtitle:
        "Aceitação das refeições registradas e ingestão de líquidos comparada à meta da prescrição.",
      table: {
        resident: "Residente",
        room: "Quarto",
        meals: "Refeições",
        acceptance: "Aceitação",
        refusals: "Recusas",
        incidents: "Intercorrências",
        hydrationMl: "Líquidos",
        hydrationDays: "Dias com registro",
        hydrationTarget: "Meta diária",
        hydrationPct: "% da meta",
        type: "Tipo",
        count: "Registros",
        average: "Aceitação média",
      },
      belowTarget: "Abaixo da meta",
    },

    /** `stock_level` (derivado no backend: `out`/`low`/`regular`). */
    stockLevel: {
      out: "Zerado",
      low: "Abaixo do mínimo",
      regular: "Normal",
    },

    /** `ResidentStatus` (enum PHP). */
    residentStatus: {
      active: "Ativo",
      leave: "Afastado",
      hospitalized: "Internado",
      pre_admission: "Pré-admissão",
      discharged: "Alta",
      transferred: "Transferido",
      deceased: "Falecido",
    },

    /** `ResidentCareStatus` (enum PHP). */
    careStatus: {
      stable: "Estável",
      under_observation: "Em observação",
      special_care: "Cuidado especial",
    },

    /** Faixas etárias fixas do relatório de ocupação. */
    ageRange: {
      "0-59": "0–59 anos",
      "60-69": "60–69 anos",
      "70-79": "70–79 anos",
      "80-89": "80–89 anos",
      "90_plus": "90+ anos",
    },

    /** `MedicationScheduleStatus` (enum PHP). */
    scheduleStatus: {
      pending: "Pendente",
      administered: "Administrada",
      late: "Atrasada",
      cancelled: "Cancelada",
    },

    /** `MealType` (enum PHP). */
    mealType: {
      breakfast: "Café da manhã",
      morning_snack: "Lanche da manhã",
      lunch: "Almoço",
      afternoon_snack: "Lanche da tarde",
      dinner: "Jantar",
      supper: "Ceia",
    },

    /** `DietType` (enum PHP). */
    dietType: {
      general: "Normal",
      soft: "Mole",
      pureed: "Amassada",
      liquid: "Líquida",
      enteral: "Enteral",
    },

    bands: {
      good: "Boa",
      attention: "Atenção",
      critical: "Crítica",
    },
  },
};

export const en: typeof ptBR = {
  reports: {
    residentEvolution: {
      title: "Resident evolution",
      subtitle: "Vital signs, weight, nutrition, medication and resident notes in the period.",
      view: "View evolution",
      choose: "Choose a resident to view their evolution.",
      select: "Select a resident",
      search: "Search residents",
      diagnoses: "Diagnoses",
      allergies: "Allergies",
      allergy: "{name} · {severity}",
      contact: "Emergency contact",
      years: "{age} year | {age} years",
      room: "Room {room}",
      notes: "Notes",
      perDay: "Average of {value} per day",
      pressure: "Average blood pressure",
      pressureValue: "{systolic}/{diastolic} mmHg",
      peak: "Peak {value} on {date}",
      glucose: "Average blood glucose",
      glucoseValue: "{value} mg/dL",
      range: "Minimum {min} · maximum {max}",
      oxygen: "Average SpO2",
      percentValue: "{value}%",
      minimum: "Minimum {value}",
      weight: "Weight",
      weightValue: "{value} kg",
      weightDetails: "BMI {bmi} · {date}",
      estimated: "Estimated",
      change: "{weight} kg ({percent}%) in {days} day | {weight} kg ({percent}%) in {days} days",
      noMeasurements: "No measurements in this period",
      noWeight: "No weight recorded",
      historyTitle: "Evolution history",
      historyCount: "{count} record | {count} records",
      historyShift: "Evolution history shift filter",
      medication: {
        title: "Medication in the period",
        subtitle: "Scheduled doses and as-needed medication use",
        administered: "Administered doses",
        cancelled: "Cancelled doses",
        not_administered: "Doses not administered",
        overdue: "scheduled time passed without a record",
        cancellation: "{date} · {medication} · {reason}",
        noReason: "Reason not provided",
        asNeeded: "As-needed medications",
        times: "{times} time | {times} times",
        noUse: "No use in this period",
      },
    },

    charts: {
      noLog: "No log",
      vitalSigns: {
        title: "Blood pressure and heart rate",
        subtitle: "Serial measurements in the selected range",
        systolic: "Systolic",
        diastolic: "Diastolic",
        heartRate: "HR (bpm)",
        heartRateValue: "{value} bpm",
        empty: "No measurements in this period",
        aria: "Blood pressure from {from} to {to}",
        ariaPeak: "Blood pressure from {from} to {to}, peak {value} on {date}",
        table: "Blood pressure and heart rate measurements in the period",
        dateTime: "Date and time",
      },
      weight: {
        title: "Body weight evolution",
        subtitle: "Measurements from scale and indirect estimates",
        measured: "Scale",
        estimated: "Estimated",
        empty: "No weight recorded in this period",
        aria: "Body weight from {from} to {to}",
        table: "Weighings recorded in the period",
        dateTime: "Date and time",
        amount: "Weight",
        origin: "Source",
      },
      hydration: {
        title: "Daily hydration (ml)",
        subtitle: "Total daily fluid intake",
        target: "Target {value} ml",
        met: "Target met on {met} of {total} day | Target met on {met} of {total} days",
        noTarget: "No hydration target in the nutritional prescription",
        empty: "No hydration records in this period",
        aria: "Daily hydration from {from} to {to}",
        ariaTarget: "Daily hydration from {from} to {to}, {target} ml target",
        table: "Daily fluid intake",
        date: "Date",
        volume: "Volume (ml)",
      },
      meals: {
        title: "Average daily meal acceptance (%)",
        subtitle: "Average daily food acceptance percentage",
        accepted: "Accepted",
        refusal: "Recorded refusal",
        empty: "No meal records in this period",
        noRefusals: "No refusals in this period",
        refusalCount: "{count} refusal in this period | {count} refusals in this period",
        refusalFooter: "{count} · {types}",
        aria: "Meal acceptance from {from} to {to}",
        ariaRefusals: "{summary} · {count} refusal in this period | {summary} · {count} refusals in this period",
        table: "Average daily meal acceptance",
        date: "Date",
        acceptance: "Acceptance (%)",
        refusals: "Refusals",
      },
    },
    evolution: { newEvolution: "New evolution", total: "Recorded evolutions", residents: "Residents with records", author: "Author", date: "Date and time", shift: "Shift", unavailable: "Author unavailable", search: "Search residents", more: "Load more", details: "View evolution", hide: "Hide evolution", retry: "Try again", searchError: "Could not search residents.", eyebrow: "Electronic record • Nursing", subtitle: "Review and filter the evolution records, the assessment and the vital signs of each shift.", searchPlaceholder: "Resident name...", action: "Action", vitalsTitle: "Recorded vital signs", descriptionTitle: "Evolution description", noText: "No text description.", viewResident: "View resident record", listTitle: "Records in the period", filteredCount: "Filtered ({count})" },
    terms: {
      unknownValue: "—",
      notAvailable: "—",
      resident: "Resident",
      caregiver: "Caregiver",
      medication: "Medication",
      total: "Total",
    },

    units: {
      milliliters: "ml",
      days: "days",
      meals: "meals",
      people: "people",
      items: "items",
    },

    actions: {
      export: "Export CSV",
      exporting: "Exporting...",
      exportAria: "Export the report as CSV",
      apply: "Apply",
      reset: "Clear filters",
      backToReports: "Back to Reports",
      viewHistory: "Activity history",
      select: "Select",
    },

    states: {
      loading: "Loading report...",
      empty: "No records found for the selected filters.",
      error: "The report could not be loaded.",
      exportError: "The CSV could not be exported.",
    },

    period: {
      title: "Period",
      summary: "Period: {from} to {to}",
      from: "From",
      to: "To",
      quick7: "7 days",
      quick30: "30 days",
      quick90: "90 days",
      generatedAt: "Generated on",
      snapshot: "Point-in-time snapshot — does not depend on the period",
    },

    pagination: {
      summary: "Showing {start} to {end} of {total} records",
      page: "Page {page} of {total}",
      previous: "Previous page",
      next: "Next page",
    },

    filters: {
      title: "Filters",
      resident: "Resident",
      status: "Status",
      dietType: "Diet type",
      mealType: "Meal type",
      belowMinimum: "Below minimum",
      controlled: "Controlled",
      expiringInDays: "Expires within (days)",
      search: "Search by name, active ingredient or lot",
      all: "All",
    },

    hub: {
      badge: "Reports",
      title: "Reports Hub",
      subtitle:
        "Operational indicators for your facility, in read-only mode.",
      historyHint:
        "Need to check who viewed or changed a record? See the activity history.",
      cards: {
        "resident-evolution": { title: "Resident evolution", description: "Indicators and history for a resident." },
        "nursing-evolutions": { title: "Nursing Evolutions", description: "Nursing records by period and resident." },
        occupancy: {
          title: "Occupancy",
          description:
            "Current resident distribution by status, care level and age range.",
        },
        "medication-adherence": {
          title: "Medication adherence",
          description:
            "Scheduled, administered, late and pending doses in the period.",
        },
        stock: {
          title: "Stock",
          description:
            "Medication position, stockouts, items below minimum and expiry.",
        },
        nutrition: {
          title: "Nutrition",
          description:
            "Meal acceptance, refusals and fluid intake vs. target.",
        },
      },
    },

    kpi: {
      activeNow: "Active residents",
      admitted: "Admissions in period",
      discharged: "Discharges in period",
      scheduled: "Scheduled doses",
      administered: "Administered",
      late: "Late",
      pending: "Pending",
      cancelled: "Cancelled",
      adherenceRate: "Adherence rate",
      totalItems: "Items in stock",
      activeItems: "Active items",
      belowMinimum: "Below minimum",
      outOfStock: "Out of stock",
      expiringIn90Days: "Expiring in 90 days",
      expired: "Expired",
      controlled: "Controlled",
      mealsLogged: "Meals logged",
      residentsWithIntake: "Residents with intake",
      averageAcceptance: "Average acceptance",
      refusals: "Refusals",
      incidents: "Incidents",
      hydrationMlTotal: "Fluids consumed",
      residentsBelowHydrationTarget: "Below hydration target",
    },

    sections: {
      byStatus: "By status",
      byCareStatus: "By care level",
      byAgeRange: "By age range",
      byResident: "By resident",
      byCaregiver: "By caregiver",
      byMealType: "By meal type",
      byDietType: "By diet type",
      rows: "Details",
    },

    occupancy: {
      title: "Occupancy Report",
      subtitle:
        "Current snapshot of the facility population. There is no occupancy rate: the model does not store bed capacity.",
      table: {
        resident: "Resident",
        room: "Room",
        status: "Status",
        careStatus: "Care level",
        birthDate: "Birth date",
        age: "Age",
        admissionDate: "Admission",
        dischargeDate: "Discharge",
      },
    },

    adherence: {
      title: "Medication Adherence",
      subtitle:
        "Doses scheduled in the period. Cancelled doses leave the adherence rate denominator.",
      table: {
        resident: "Resident",
        room: "Room",
        scheduled: "Scheduled",
        administered: "Administered",
        late: "Late",
        pending: "Pending",
        cancelled: "Cancelled",
        rate: "Adherence",
        caregiver: "Caregiver",
      },
      noRate: "No doses",
    },

    stock: {
      title: "Stock Position",
      subtitle:
        "Current stock snapshot. There is no movement table, so there is no in/out history.",
      table: {
        name: "Medication",
        activeIngredient: "Active ingredient",
        form: "Form",
        stock: "Stock",
        minimum: "Minimum",
        level: "Level",
        lot: "Lot",
        expiration: "Expiration",
        daysToExpire: "Days to expire",
        controlled: "Controlled",
        prescriptionType: "Prescription type",
        status: "Status",
      },
    },

    nutrition: {
      title: "Nutrition & Hydration",
      subtitle:
        "Acceptance of logged meals and fluid intake compared to the prescription target.",
      table: {
        resident: "Resident",
        room: "Room",
        meals: "Meals",
        acceptance: "Acceptance",
        refusals: "Refusals",
        incidents: "Incidents",
        hydrationMl: "Fluids",
        hydrationDays: "Days logged",
        hydrationTarget: "Daily target",
        hydrationPct: "% of target",
        type: "Type",
        count: "Records",
        average: "Average acceptance",
      },
      belowTarget: "Below target",
    },

    /** `stock_level` (derived backend-side: `out`/`low`/`regular`). */
    stockLevel: {
      out: "Out of stock",
      low: "Below minimum",
      regular: "Regular",
    },

    /** `ResidentStatus` (PHP enum). */
    residentStatus: {
      active: "Active",
      leave: "On leave",
      hospitalized: "Hospitalized",
      pre_admission: "Pre-admission",
      discharged: "Discharged",
      transferred: "Transferred",
      deceased: "Deceased",
    },

    /** `ResidentCareStatus` (PHP enum). */
    careStatus: {
      stable: "Stable",
      under_observation: "Under observation",
      special_care: "Special care",
    },

    /** Fixed age buckets from the occupancy report. */
    ageRange: {
      "0-59": "0–59 years",
      "60-69": "60–69 years",
      "70-79": "70–79 years",
      "80-89": "80–89 years",
      "90_plus": "90+ years",
    },

    /** `MedicationScheduleStatus` (PHP enum). */
    scheduleStatus: {
      pending: "Pending",
      administered: "Administered",
      late: "Late",
      cancelled: "Cancelled",
    },

    /** `MealType` (PHP enum). */
    mealType: {
      breakfast: "Breakfast",
      morning_snack: "Morning snack",
      lunch: "Lunch",
      afternoon_snack: "Afternoon snack",
      dinner: "Dinner",
      supper: "Supper",
    },

    /** `DietType` (PHP enum). */
    dietType: {
      general: "General",
      soft: "Soft",
      pureed: "Pureed",
      liquid: "Liquid",
      enteral: "Enteral",
    },

    bands: {
      good: "Good",
      attention: "Attention",
      critical: "Critical",
    },
  },
};
