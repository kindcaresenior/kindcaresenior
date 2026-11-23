// Catálogo do módulo RESIDENTES (TASK-603) — este arquivo é o TEMPLATE de
// referência para os demais módulos (TASK-604/605/606 copiam esta estrutura).
//
// Três regras que os módulos seguintes devem respeitar:
//
// 1. **Um namespace por módulo**, com sub-namespaces por TELA/TEMA
//    (`list`, `form`, `detail`, `overview`, `healthRecords`…). Nunca
//    `common`: texto de tela não mora no shell.
// 2. **A chave é o valor em inglês do domínio** quando o texto rotula um enum
//    da API (`residents.status.pre_admission`), então o `.ts` puro só precisa
//    devolver a CHAVE e o componente traduz no call site — sem mapa de
//    conversão e sem `t()` dentro de arquivo puro.
// 3. **Os dois idiomas no MESMO arquivo**, exportados lado a lado (`ptBR` e
//    `en`). Isso mantém a paridade de chaves visível na revisão; o teste
//    `i18n/__tests__/locales.test.ts` continua sendo a garantia final.
//
// Interpolação: `{chave}` para valores nomeados. Plural nativo do vue-i18n
// ("a | b") onde o texto varia por quantidade.
//
// DETALHE QUE QUEBRA SILENCIOSAMENTE: no vue-i18n quem decide o plural é o
// param `count` (ou o número posicional), NÃO um param qualquer. Uma mensagem
// `"{age} ano | {age} anos"` chamada com `{ age: 82 }` renderiza "82 ano"
// porque não há `count` e o padrão é a forma singular. Por isso TODA mensagem
// plural deste arquivo interpola `{count}` — mesmo quando o valor é uma idade,
// um mês ou um nome — e o call site passa `t(chave, { count: resident.age })`.
//
// NÃO é texto de UI e por isso NÃO entra aqui (e NÃO deve ser traduzido):
// - o catálogo de alergias de exemplo (`Dipirona`, `Penicilina`…): é DADO salvo
//   no banco, traduzir quebra o registro;
// - o prefixo `"Profissional: "` que o histórico de saúde grava dentro de
//   `description` e depois re-parseia por regex: é formato de serialização;
// - siglas clínicas `PA`, `FC`, `Temp`, `SpO2`: convenção internacional.

export const ptBR = {
  residents: {
    // Enums da API — a chave é o valor que a API devolve.
    status: {
      active: "Ativo",
      leave: "Ausente / Licença",
      hospitalized: "Hospitalizado",
      pre_admission: "Pré-admissão",
      discharged: "Alta / Demitido",
      transferred: "Transferido",
      deceased: "Óbito",
    },
    careStatus: {
      stable: "Estável",
      under_observation: "Observação",
      special_care: "Cuidados Especiais",
    },

    // Ações compartilhadas por mais de uma tela do módulo.
    actions: {
      saving: "Salvando...",
    },

    // ---- Tela: listagem ----
    list: {
      title: "Listagem de Residentes",
      subtitle: "Gerencie os perfis e prontuários ativos na instituição.",
      searchPlaceholder: "Buscar residente...",
      filters: "Filtros",
      addResident: "Adicionar Residente",
      filterBy: "Filtrar por:",
      clearFilters: "Limpar filtros",
      pagination: "Página {page} de {total}",
      paginationNavigation: "Paginação de residentes",
      previousPage: "Anterior",
      nextPage: "Próxima",
      filtersBy: {
        birthdayLabel: "Aniversariantes",
        allBirthdays: "Todos",
        birthdayToday: "Hoje (24 horas)",
        birthdayWeek: "Próximos 7 dias",
        birthdayMonth: "Este mês",
        statusLabel: "Status do Cadastro",
        careStatusLabel: "Condição Clínica",
        allStatuses: "Todos",
        allCareStatuses: "Todas",
      },
    },

    // ---- Componente: card da listagem ----
    card: {
      age: "{count} ano | {count} anos",
      room: "Qto {room}",
      admission: "Adm: {date}",
      view: "Ficha",
      editTitle: "Editar {name}",
    },

    // ---- Componente: estado vazio da listagem ----
    emptyState: {
      noResults: "Nenhum residente encontrado",
      noResultsDescription: "Nenhum residente corresponde à busca ou aos filtros selecionados.",
      clearSearch: "Limpar busca e filtros",
      title: "Nenhum residente cadastrado",
      description:
        "Comece adicionando seu primeiro residente para gerenciar prontuários, medicamentos e cuidados de forma eficiente e humanizada.",
      addFirst: "Adicionar Primeiro Residente",
    },

    // ---- Tela: ficha do residente ----
    detail: {
      back: "Voltar para Residentes",
      backAriaLabel: "Voltar para lista de residentes",
      recordLabel: "Ficha do Residente",
      tabsAriaLabel: "Abas de seções",
      tabs: {
        overview: "Geral",
        allergies: "Alergias",
        health: "Histórico de Saúde",
        notes: "Evoluções de Enfermagem",
        medications: "Medicamentos",
      },
      header: {
        age: "{count} ano | {count} anos",
        accommodation: "Acomodação",
        room: "Quarto {room}",
        wing: "Ala {name}",
        admission: "Admissão",
        allergies: "Alergias: {list}",
        allergiesLoading: "Verificando alergias...",
        allergiesError: "Não foi possível verificar as alergias.",
        editProfile: "Editar Perfil Completo",
      },
    },

    // ---- Tela: cadastro/edição ----
    form: {
      breadcrumbAriaLabel: "Trilha de navegação",
      breadcrumbRegister: "Cadastro",
      title: {
        edit: "Editar Residente",
        new: "Novo Residente",
      },
      subtitle: {
        edit: "Preencha as informações para atualizar o residente no sistema.",
        new: "Preencha as informações para registrar um novo residente no sistema.",
      },
      badge: {
        edit: "Editar",
        new: "Novo",
      },
      sections: {
        identification: "Identificação",
        emergencyContacts: "Contatos de Emergência",
      },
      photo: {
        label: "Foto",
        caption: "Foto de Perfil",
        uploading: "Enviando...",
        change: "Alterar",
        upload: "Upload",
        removing: "Removendo...",
        remove: "Remover",
      },
      fields: {
        name: "Nome",
        namePlaceholder: "Ex: Maria Silva Santos",
        birthDate: "Data de nascimento",
        birthDateInFuture: "Data de nascimento não pode ser futura",
        cpf: "CPF",
        admissionDate: "Data de admissão",
        room: "Quarto",
        roomPlaceholder: "Ex: 204A",
        wing: "Ala",
        wingNone: "Sem ala",
        wingInactive: "{name} (inativa)",
        wingLoadError: "Não foi possível carregar as alas.",
        status: "Status do Cadastro",
        careStatus: "Condição/Alerta Clínico",
        emergencyContactName: "Contato de emergência - Nome",
        emergencyContactNamePlaceholder: "Ex: Ana Silva Santos",
        emergencyContactPhone: "Contato de emergência - Telefone",
        emergencyContactPhonePlaceholder: "(00) 00000-0000",
        cpfPlaceholder: "000.000.000-00",
      },
      actions: {
        saveTitle: {
          create: "Criar residente",
          update: "Atualizar residente",
        },
      },
      toasts: {
        invalidImageFormat: "Formato de imagem inválido. Use JPEG, PNG ou WebP.",
        fileTooLarge: "Arquivo muito grande. Tamanho máximo: 5MB.",
        photoUpdated: "Foto atualizada com sucesso.",
        photoUploadError: "Erro ao fazer upload da foto.",
        photoRemovedFromSelection: "Foto selecionada removida.",
        photoRemoved: "Foto removida com sucesso.",
        photoRemoveError: "Erro ao remover a foto.",
        createdWithPhotoError: "Residente criado, mas houve erro ao enviar a foto.",
      },
    },

    // ---- Aba: visão geral ----
    overview: {
      diagnoses: {
        title: "Diagnósticos Principais",
        activeCount: "{count} Ativo | {count} Ativos",
        empty: "Nenhum diagnóstico registrado.",
        otherRecords:
          "{count} outro registro ativo no histórico de saúde | {count} outros registros ativos no histórico de saúde",
      },
      allergies: {
        title: "Alergias",
        empty: "Nenhuma alergia registrada.",
      },
      vitals: {
        title: "Últimos Sinais Vitais",
        empty: "Nenhum sinal vital registrado nas evoluções.",
        recordedAt: "Aferido em {date} às {time}",
      },
      emergency: {
        title: "Contato de Emergência",
        label: "Emergência",
        empty: "Nenhum contato de emergência cadastrado.",
        callAriaLabel: "Ligar para {name}",
        whatsappAriaLabel: "Conversar no WhatsApp com {name}",
      },
    },

    // ---- Aba: alergias ----
    allergies: {
      title: "Alergias",
      severity: {
        mild: "Leve",
        moderate: "Moderada",
        severe: "Grave",
        unknown: "—",
      },
      reactionLabel: "Reação:",
      empty: "Nenhuma alergia registrada.",
      actions: {
        add: "Adicionar alergia",
      },
      modal: {
        title: "Adicionar Alergia",
        fields: {
          name: "Nome da Alergia",
          namePlaceholder: "Ex: Amendoim",
          severity: "Nível de Gravidade",
          identifiedAt: "Data de Identificação",
          notes: "Descrição da Reação",
          notesPlaceholder: "Descreva os sintomas...",
        },
      },
      messages: {
        confirmRemove: "Remover esta alergia?",
      },
    },

    // ---- Aba: histórico de saúde ----
    healthRecords: {
      title: "Histórico de Saúde",
      subtitle:
        "Condições clínicas, diagnósticos, procedimentos e antecedentes do residente.",
      groups: {
        diagnoses: "Diagnósticos ({count})",
        surgeriesHospitalizations: "Cirurgias e Internações ({count})",
        exams: "Exames ({count})",
        otherConditions: "Outros registros ({count})",
      },
      status: {
        active: "Ativo",
        in_monitoring: "Em acompanhamento",
        resolved: "Resolvido",
      },
      fields: {
        category: "Categoria / Tipo de Registro",
        status: "Status / Gravidade",
        condition: "Título do Registro / Diagnóstico",
        diagnosedAt: "Data do Evento / Diagnóstico",
        doctor: "Profissional / Especialista Responsável",
        description: "Observações Clínicas e Detalhes",
        diagnosed: "Diagnosticado",
        diagnosedOn: "Diagnosticado em {date}",
        recordedOn: "Registrado em: {date}",
        categoryOptions: {
          diagnosis: "Diagnóstico",
          surgery_hospitalization: "Cirurgia / Internação",
          exam: "Exame",
          other: "Outros",
        },
        statusOptions: {
          active: "Ativo / Em tratamento",
          in_monitoring: "Em acompanhamento",
          resolved: "Resolvido",
        },
        conditionPlaceholder: "Ex: Hipertensão Arterial, Colecistectomia...",
        doctorPlaceholder: "Ex: Dr. Roberto Santos - Cardiologia",
        descriptionPlaceholder:
          "Descreva particularidades, condutas médicas associadas, sintomas recorrentes ou medicações vinculadas...",
      },
      actions: {
        add: "+ Adicionar registro",
        addFirst: "Adicionar primeiro registro",
        save: "Salvar Registro",
      },
      modal: {
        editTitle: "Editar Registro de Saúde",
        addTitle: "Adicionar Registro ao Histórico",
        subtitle:
          "Insira um novo diagnóstico, cirurgia ou antecedente médico relevante.",
      },
      empty: {
        title: "Nenhum registro de saúde cadastrado",
        description:
          "Insira diagnósticos ativos, cirurgias, procedimentos prévios ou antecedentes médicos do residente.",
        examFallback: "Exame registrado.",
      },
      messages: {
        confirmRemove: "Excluir este registro de saúde?",
      },
    },

    // ---- Aba: evoluções de enfermagem ----
    nursingNotes: {
      title: "Evoluções de Enfermagem",
      subtitle: "Registro diário de intercorrências e rotina clínica.",
      actions: {
        addNote: "Nova evolução",
        addNoteEmpty: "Nova evolução",
        loadMore: "Carregar mais evoluções",
        loadingMore: "Carregando...",
        prevDay: "Dia anterior",
        clearFilter: "Limpar filtro",
        nextDay: "Próximo dia",
        view: "Visualizar",
        edit: "Editar",
        remove: "Excluir",
        close: "Fechar",
        cancel: "Cancelar",
        editFromView: "Editar",
        save: "Salvar Evolução",
      },
      shift: {
        morning: "Manhã",
        afternoon: "Tarde",
        night: "Noite",
        unknown: "—",
      },
      category: {
        routine: "Evolução de Rotina",
        clinicalIncident: "Intercorrência Clínica",
        complaint: "Queixa do Residente",
        postMedication: "Pós-Medicação",
        other: "Outros",
        unknown: "—",
      },
      options: {
        shiftMorning: "Matutino (Manhã)",
        shiftAfternoon: "Vespertino (Tarde)",
        shiftNight: "Noturno (Noite)",
        categoryRoutine: "Evolução de Rotina",
        categoryClinicalIncident: "Intercorrência Clínica",
        categoryComplaint: "Queixa do Residente",
        categoryPostMedication: "Pós-Medicação",
        categoryOther: "Outros",
        consciousnessLucid: "Lúcido e orientado",
        consciousnessDrowsy: "Sonolento / Calmo",
        consciousnessAgitated: "Agitado / Confuso",
        consciousnessAttention: "Requer Atenção",
      },
      fields: {
        recordedAt: "Data e Hora da Evolução",
        shift: "Turno",
        vitalsTitle: "Sinais Vitais Aferidos",
        vitalPa: "Pressão (PA)",
        vitalFc: "Freq. Cardíaca (FC)",
        vitalTemp: "Temperatura (Temp)",
        vitalSpo2: "Saturação (SpO2)",
        category: "Tipo / Categoria de Registro",
        consciousness: "Nível de Consciência / Humor",
        note: "Descrição da Evolução Clínica",
        professional: "Profissional Responsável",
        authenticatedBadge: "Autenticado",
      },
      placeholders: {
        vitalPa: "Ex: 120/80 mmHg",
        vitalFc: "Ex: 72 bpm",
        vitalTemp: "Ex: 36.5 ºC",
        vitalSpo2: "Ex: 98%",
        note: "Descreva detalhadamente o estado geral do residente, queixas relatadas, aceitação da dieta, diurese/evacuação, deambulação e condutas adotadas...",
      },
      modal: {
        titleView: "Visualizar Evolução",
        titleEdit: "Editar Evolução",
        titleCreate: "Nova Evolução de Enfermagem",
        descriptionCreate:
          "Registre a evolução clínica, sinais vitais e intercorrências do residente.",
        descriptionView: "Detalhes da evolução registrada.",
      },
      empty: {
        noNotes: "Nenhuma evolução registrada para este residente",
        noNotesForDate: "Nenhuma evolução encontrada para a data selecionada.",
        registerFirst: "Registre a primeira evolução de enfermagem.",
      },
      defaults: {
        professional: "Profissional",
        unknownAuthor: "Usuário #{id}",
      },
      messages: {
        confirmDelete: "Excluir esta evolução?",
      },
    },

    // ---- Aba: medicamentos em uso pelo residente ----
    medications: {
      title: "Gestão de Medicamentos",
      panelTitle: "Medicamentos em Uso",
      nextDose: {
        title: "Próximo Medicamento",
        routeMeta: "Via {route}",
        confirmAdministration: "Confirmar Administração",
      },
      table: {
        column: {
          medication: "Medicamento",
          dosage: "Dosagem",
          frequency: "Frequência",
          route: "Via",
          status: "Status",
          actions: "Ações",
        },
      },
      filters: {
        title: "Filtrar Lista",
        label: "Filtros",
        buttonTitle: "Filtrar Medicamentos",
        clear: "Limpar",
        statusLegend: "Status",
        typeLegend: "Tipo",
        apply: "Aplicar Filtros",
        status: {
          active: "Ativos",
          suspended: "Suspensos",
          closed: "Concluídos",
        },
        type: {
          all: "Todos",
          continuous: "Contínuo",
          temporary: "Temporário (SOS)",
        },
      },
      route: {
        oral: "Oral",
        subcutaneous: "Subcutânea",
        intramuscular: "Intramuscular",
        topical: "Tópica",
        other: "Outra",
      },
      status: {
        active: "Ativo",
        suspended: "Suspenso",
        closed: "Concluído",
      },
      frequency: {
        sos: "Quando necessário (SOS)",
        interval: "{interval}/{interval}h",
        notAvailable: "—",
      },
      actions: {
        newSchedule: "Novo Agendamento",
        newScheduleTitle: "Criar agendamento de medicamento",
        menuFor: "Ações para {medication}",
        viewDetails: "Visualizar Detalhes",
        editSchedule: "Editar Agendamento",
        suspend: "Suspender Medicamento",
      },
      details: {
        ariaLabel: "Detalhes do Medicamento",
        subtitle: "Detalhes da prescrição",
        dosage: "Dosagem",
        route: "Via",
        frequency: "Frequência",
        status: "Status",
        startDate: "Início",
        endDate: "Fim",
        ongoingUse: "Uso Contínuo",
        instructions: "Instruções",
        doctor: "Médico Prescritor",
      },
      empty: {
        title: "Nenhum medicamento encontrado",
        adjustFilters: "Ajuste os filtros para encontrar prescrições.",
        noPrescriptions: "Nenhuma prescrição registrada para este residente.",
        allDosesAdministered: "Todas as doses de hoje foram administradas",
        noDosesToday: "Nenhuma dose agendada para hoje.",
      },
      medicationFallback: "Medicamento #{id}",
      messages: {
        confirmSuspend: "Suspender o medicamento {medication}?",
        noPendingDose: "Não há dose pendente para confirmar neste agendamento.",
      },
    },

    // ---- Fallbacks de erro do store do módulo ----
    messages: {
      unknownValue: "—",
      loadError: "Erro ao carregar residentes",
      loadOneError: "Erro ao carregar residente",
      createError: "Erro ao criar residente",
      updateError: "Erro ao atualizar residente",
      deleteError: "Erro ao excluir residente",
      activeCountError: "Erro ao carregar contagem de residentes",
    },
  },
};

export const en: typeof ptBR = {
  residents: {
    status: {
      active: "Active",
      leave: "On leave",
      hospitalized: "Hospitalized",
      pre_admission: "Pre-admission",
      discharged: "Discharged",
      transferred: "Transferred",
      deceased: "Deceased",
    },
    careStatus: {
      stable: "Stable",
      under_observation: "Observation",
      special_care: "Special care",
    },

    actions: {
      saving: "Saving…",
    },

    list: {
      title: "Residents",
      subtitle: "Manage the institution's active profiles and records.",
      searchPlaceholder: "Search resident…",
      filters: "Filters",
      addResident: "Add resident",
      filterBy: "Filter by:",
      clearFilters: "Clear filters",
      pagination: "Page {page} of {total}",
      paginationNavigation: "Residents pagination",
      previousPage: "Previous",
      nextPage: "Next",
      filtersBy: {
        birthdayLabel: "Birthdays",
        allBirthdays: "All",
        birthdayToday: "Today (24 hours)",
        birthdayWeek: "Next 7 days",
        birthdayMonth: "This month",
        statusLabel: "Registration status",
        careStatusLabel: "Clinical condition",
        allStatuses: "All",
        allCareStatuses: "All",
      },
    },

    card: {
      age: "{count} year old | {count} years old",
      room: "Room {room}",
      admission: "Admitted: {date}",
      view: "Record",
      editTitle: "Edit {name}",
    },

    emptyState: {
      noResults: "No residents found",
      noResultsDescription: "No residents match the search or selected filters.",
      clearSearch: "Clear search and filters",
      title: "No residents registered",
      description:
        "Start by adding your first resident to manage records, medications and care efficiently and humanely.",
      addFirst: "Add first resident",
    },

    detail: {
      back: "Back to residents",
      backAriaLabel: "Back to the resident list",
      recordLabel: "Resident record",
      tabsAriaLabel: "Section tabs",
      tabs: {
        overview: "Overview",
        allergies: "Allergies",
        health: "Health history",
        notes: "Nursing notes",
        medications: "Medications",
      },
      header: {
        age: "{count} year old | {count} years old",
        accommodation: "Accommodation",
        room: "Room {room}",
        wing: "Wing {name}",
        admission: "Admission",
        allergies: "Allergies: {list}",
        allergiesLoading: "Checking allergies...",
        allergiesError: "Could not verify allergies.",
        editProfile: "Edit full profile",
      },
    },

    form: {
      breadcrumbAriaLabel: "Breadcrumb",
      breadcrumbRegister: "Register",
      title: {
        edit: "Edit resident",
        new: "New resident",
      },
      subtitle: {
        edit: "Fill in the details to update the resident in the system.",
        new: "Fill in the details to register a new resident in the system.",
      },
      badge: {
        edit: "Edit",
        new: "New",
      },
      sections: {
        identification: "Identification",
        emergencyContacts: "Emergency contacts",
      },
      photo: {
        label: "Photo",
        caption: "Profile photo",
        uploading: "Uploading…",
        change: "Change",
        upload: "Upload",
        removing: "Removing…",
        remove: "Remove",
      },
      fields: {
        name: "Name",
        namePlaceholder: "E.g. Maria Silva Santos",
        birthDate: "Date of birth",
        birthDateInFuture: "Date of birth cannot be in the future",
        cpf: "CPF",
        cpfPlaceholder: "000.000.000-00",
        admissionDate: "Admission date",
        room: "Room",
        roomPlaceholder: "E.g. 204A",
        wing: "Wing",
        wingNone: "No wing",
        wingInactive: "{name} (inactive)",
        wingLoadError: "Could not load the wings.",
        status: "Registration status",
        careStatus: "Clinical condition / alert",
        emergencyContactName: "Emergency contact - Name",
        emergencyContactNamePlaceholder: "E.g. Ana Silva Santos",
        emergencyContactPhone: "Emergency contact - Phone",
        emergencyContactPhonePlaceholder: "(00) 00000-0000",
      },
      actions: {
        saveTitle: {
          create: "Create resident",
          update: "Update resident",
        },
      },
      toasts: {
        invalidImageFormat: "Invalid image format. Use JPEG, PNG or WebP.",
        fileTooLarge: "File too large. Maximum size: 5MB.",
        photoUpdated: "Photo updated successfully.",
        photoUploadError: "Error while uploading the photo.",
        photoRemovedFromSelection: "Selected photo removed.",
        photoRemoved: "Photo removed successfully.",
        photoRemoveError: "Error while removing the photo.",
        createdWithPhotoError: "Resident created, but the photo could not be uploaded.",
      },
    },

    overview: {
      diagnoses: {
        title: "Main diagnoses",
        activeCount: "{count} Active | {count} Active",
        empty: "No diagnoses recorded.",
        otherRecords:
          "{count} other active record in the health history | {count} other active records in the health history",
      },
      allergies: {
        title: "Allergies",
        empty: "No allergies recorded.",
      },
      vitals: {
        title: "Latest vital signs",
        empty: "No vital signs recorded in the notes.",
        recordedAt: "Taken on {date} at {time}",
      },
      emergency: {
        title: "Emergency contact",
        label: "Emergency",
        empty: "No emergency contact registered.",
        callAriaLabel: "Call {name}",
        whatsappAriaLabel: "Chat on WhatsApp with {name}",
      },
    },

    allergies: {
      title: "Allergies",
      severity: {
        mild: "Mild",
        moderate: "Moderate",
        severe: "Severe",
        unknown: "—",
      },
      reactionLabel: "Reaction:",
      empty: "No allergies recorded.",
      actions: {
        add: "Add allergy",
      },
      modal: {
        title: "Add allergy",
        fields: {
          name: "Allergy name",
          namePlaceholder: "E.g.: Peanuts",
          severity: "Severity level",
          identifiedAt: "Identification date",
          notes: "Reaction description",
          notesPlaceholder: "Describe the symptoms…",
        },
      },
      messages: {
        confirmRemove: "Remove this allergy?",
      },
    },

    healthRecords: {
      title: "Health history",
      subtitle:
        "Clinical conditions, diagnoses, procedures and the resident's background.",
      groups: {
        diagnoses: "Diagnoses ({count})",
        surgeriesHospitalizations: "Surgeries and hospitalizations ({count})",
        exams: "Exams ({count})",
        otherConditions: "Other records ({count})",
      },
      status: {
        active: "Active",
        in_monitoring: "Under monitoring",
        resolved: "Resolved",
      },
      fields: {
        category: "Category / record type",
        status: "Status / severity",
        condition: "Record title / diagnosis",
        diagnosedAt: "Event / diagnosis date",
        doctor: "Responsible professional / specialist",
        description: "Clinical notes and details",
        diagnosed: "Diagnosed",
        diagnosedOn: "Diagnosed on {date}",
        recordedOn: "Recorded on: {date}",
        categoryOptions: {
          diagnosis: "Diagnosis",
          surgery_hospitalization: "Surgery / hospitalization",
          exam: "Exam",
          other: "Other",
        },
        statusOptions: {
          active: "Active / under treatment",
          in_monitoring: "Under monitoring",
          resolved: "Resolved",
        },
        conditionPlaceholder: "E.g.: Hypertension, Cholecystectomy...",
        doctorPlaceholder: "E.g.: Dr. Robert Santos - Cardiology",
        descriptionPlaceholder:
          "Describe particularities, associated medical conduct, recurring symptoms or linked medications...",
      },
      actions: {
        add: "+ Add record",
        addFirst: "Add first record",
        save: "Save record",
      },
      modal: {
        editTitle: "Edit health record",
        addTitle: "Add record to the history",
        subtitle: "Enter a new diagnosis, surgery or relevant medical history.",
      },
      empty: {
        title: "No health records registered",
        description:
          "Enter active diagnoses, surgeries, past procedures or the resident's medical history.",
        examFallback: "Exam recorded.",
      },
      messages: {
        confirmRemove: "Delete this health record?",
      },
    },

    nursingNotes: {
      title: "Nursing notes",
      subtitle: "Daily log of incidents and clinical routine.",
      actions: {
        addNote: "New note",
        addNoteEmpty: "New note",
        loadMore: "Load more notes",
        loadingMore: "Loading…",
        prevDay: "Previous day",
        clearFilter: "Clear filter",
        nextDay: "Next day",
        view: "View",
        edit: "Edit",
        remove: "Delete",
        close: "Close",
        cancel: "Cancel",
        editFromView: "Edit",
        save: "Save note",
      },
      shift: {
        morning: "Morning",
        afternoon: "Afternoon",
        night: "Night",
        unknown: "—",
      },
      category: {
        routine: "Routine note",
        clinicalIncident: "Clinical incident",
        complaint: "Resident complaint",
        postMedication: "Post-medication",
        other: "Other",
        unknown: "—",
      },
      options: {
        shiftMorning: "Morning shift",
        shiftAfternoon: "Afternoon shift",
        shiftNight: "Night shift",
        categoryRoutine: "Routine note",
        categoryClinicalIncident: "Clinical incident",
        categoryComplaint: "Resident complaint",
        categoryPostMedication: "Post-medication",
        categoryOther: "Other",
        consciousnessLucid: "Lucid and oriented",
        consciousnessDrowsy: "Drowsy / calm",
        consciousnessAgitated: "Agitated / confused",
        consciousnessAttention: "Requires attention",
      },
      fields: {
        recordedAt: "Note date and time",
        shift: "Shift",
        vitalsTitle: "Recorded vital signs",
        vitalPa: "Blood pressure (BP)",
        vitalFc: "Heart rate (HR)",
        vitalTemp: "Temperature (Temp)",
        vitalSpo2: "Saturation (SpO2)",
        category: "Record type / category",
        consciousness: "Level of consciousness / mood",
        note: "Clinical note description",
        professional: "Responsible professional",
        authenticatedBadge: "Authenticated",
      },
      placeholders: {
        vitalPa: "E.g.: 120/80 mmHg",
        vitalFc: "E.g.: 72 bpm",
        vitalTemp: "E.g.: 36.5 ºC",
        vitalSpo2: "E.g.: 98%",
        note: "Describe in detail the resident's general condition, reported complaints, diet acceptance, urination/defecation, mobility and the measures adopted...",
      },
      modal: {
        titleView: "View note",
        titleEdit: "Edit note",
        titleCreate: "New nursing note",
        descriptionCreate:
          "Record the clinical evolution, vital signs and incidents of the resident.",
        descriptionView: "Details of the recorded note.",
      },
      empty: {
        noNotes: "No notes recorded for this resident",
        noNotesForDate: "No notes found for the selected date.",
        registerFirst: "Record the first nursing note.",
      },
      defaults: {
        professional: "Professional",
        unknownAuthor: "User #{id}",
      },
      messages: {
        confirmDelete: "Delete this note?",
      },
    },

    medications: {
      title: "Medication management",
      panelTitle: "Medications in use",
      nextDose: {
        title: "Next medication",
        routeMeta: "Via {route}",
        confirmAdministration: "Confirm administration",
      },
      table: {
        column: {
          medication: "Medication",
          dosage: "Dosage",
          frequency: "Frequency",
          route: "Route",
          status: "Status",
          actions: "Actions",
        },
      },
      filters: {
        title: "Filter list",
        label: "Filters",
        buttonTitle: "Filter medications",
        clear: "Clear",
        statusLegend: "Status",
        typeLegend: "Type",
        apply: "Apply filters",
        status: {
          active: "Active",
          suspended: "Suspended",
          closed: "Completed",
        },
        type: {
          all: "All",
          continuous: "Continuous",
          temporary: "Temporary (PRN)",
        },
      },
      route: {
        oral: "Oral",
        subcutaneous: "Subcutaneous",
        intramuscular: "Intramuscular",
        topical: "Topical",
        other: "Other",
      },
      status: {
        active: "Active",
        suspended: "Suspended",
        closed: "Completed",
      },
      frequency: {
        sos: "As needed (PRN)",
        interval: "{interval}/{interval}h",
        notAvailable: "—",
      },
      actions: {
        newSchedule: "New schedule",
        newScheduleTitle: "Create a medication schedule",
        menuFor: "Actions for {medication}",
        viewDetails: "View details",
        editSchedule: "Edit schedule",
        suspend: "Suspend medication",
      },
      details: {
        ariaLabel: "Medication details",
        subtitle: "Prescription details",
        dosage: "Dosage",
        route: "Route",
        frequency: "Frequency",
        status: "Status",
        startDate: "Start",
        endDate: "End",
        ongoingUse: "Ongoing use",
        instructions: "Instructions",
        doctor: "Prescribing doctor",
      },
      empty: {
        title: "No medications found",
        adjustFilters: "Adjust the filters to find prescriptions.",
        noPrescriptions: "No prescriptions registered for this resident.",
        allDosesAdministered: "All of today's doses have been administered",
        noDosesToday: "No doses scheduled for today.",
      },
      medicationFallback: "Medication #{id}",
      messages: {
        confirmSuspend: "Suspend the medication {medication}?",
        noPendingDose: "There is no pending dose to confirm in this schedule.",
      },
    },

    messages: {
      unknownValue: "—",
      loadError: "Error while loading residents",
      loadOneError: "Error while loading the resident",
      createError: "Error while creating the resident",
      updateError: "Error while updating the resident",
      deleteError: "Error while deleting the resident",
      activeCountError: "Error while loading the resident count",
    },
  },
};