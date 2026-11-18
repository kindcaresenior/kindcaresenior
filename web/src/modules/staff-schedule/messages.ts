// Catálogo do módulo de escala de funcionários (`modules/staff-schedule`,
// TASK-703). Valores de enum da API (`block_type`) ficam como CHAVE; só o
// rótulo é traduzido. Nome e cargo dos profissionais são DADOS da API.
const ptBR = {
  staff: {
    schedule: {
      title: "Grade Horária Semanal",
      loading: "Carregando…",
      breadcrumbAria: "Caminho de navegação",
      entry: "Escala",

      list: {
        title: "Escalas",
        subtitle: "Escolha um profissional para ver ou montar a escala semanal.",
        searchLabel: "Buscar profissional",
        searchPlaceholder: "Buscar por nome ou cargo...",
        count: "{count} profissionais",
        countOne: "{count} profissional",
        empty: "Nenhum profissional encontrado.",
        emptySearch: "Nenhum profissional corresponde à busca.",
        open: "Abrir escala",
        openFor: "Abrir a escala de {name}",
        hint: "Aparecem aqui os usuários ativos da instituição. Funcionários sem acesso ao sistema só entram depois que o acesso for habilitado no cadastro.",
        error: "Não foi possível carregar os profissionais.",
      },

      header: {
        workload: "Carga horária:",
        perWeek: "{hours} / semana",
        average: "Média semanal",
      },

      cycle: {
        title: "Ciclo da escala",
        weeks: {
          1: "1 semana (5x2, 6x1…)",
          2: "2 semanas (12x36)",
        },
        anchorLabel: "Início da Semana A",
        anchorHint:
          "A semana que contém esta data é a Semana A, a seguinte é a Semana B, e o padrão se repete a cada 14 dias. Na 12x36 os dias de trabalho se invertem de uma semana para a outra.",
        tabsAria: "Semanas do ciclo",
        shrinkTitle: "Voltar para 1 semana?",
        shrinkMessage:
          "As faixas da Semana B serão descartadas quando você salvar a escala. Esta ação só vale depois de salvar.",
        shrinkConfirm: "Descartar Semana B",
      },

      week: {
        a: "Semana A",
        b: "Semana B",
      },

      days: {
        sun: { short: "Dom", full: "Domingo" },
        mon: { short: "Seg", full: "Segunda" },
        tue: { short: "Ter", full: "Terça" },
        wed: { short: "Qua", full: "Quarta" },
        thu: { short: "Qui", full: "Quinta" },
        fri: { short: "Sex", full: "Sexta" },
        sat: { short: "Sáb", full: "Sábado" },
      },

      blockType: {
        work: "Trabalho",
        break: "Pausa / Intervalo",
        on_call: "Plantão / Sobreaviso",
      },

      matrix: {
        title: "Matriz de horários semanais",
        dayOff: "Folga / Inativo",
      },

      day: {
        subtotal: "Subtotal",
        off: "Folga",
        activate: "Ativar {day}",
        deactivate: "Desativar {day}",
        addWork: "+ Trabalho",
        addBreak: "+ Pausa",
      },

      block: {
        type: "Tipo da faixa",
        start: "Entrada",
        end: "Saída",
        notes: "Observação",
        notesPlaceholder: "Ex.: Almoço",
        remove: "Remover faixa",
        overnight: "Termina no dia seguinte",
      },

      summary: {
        worked: "Horas trabalhadas:",
        breaks: "Horas de pausa:",
        daysOff: "Dias de folga:",
      },

      toolbar: {
        copyDay: "Copiar dia…",
        copyDayHint: "Copiar as faixas de {day} para outros dias",
        copySchedule: "Replicar para outros profissionais",
        copyScheduleSaveFirst: "Salve a escala antes de replicá-la.",
        addBlock: "Adicionar faixa",
        addBlockHint: "Adicionar uma faixa de trabalho em {day}",
        save: "Salvar escala",
        saving: "Salvando…",
        unsaved: "Alterações não salvas",
      },

      copyDay: {
        title: "Copiar dia",
        description: "Copiar as faixas de {day} para os dias marcados.",
        replaceNote: "As faixas que os dias de destino já tinham serão substituídas ao salvar.",
        confirm: "Copiar",
      },

      copySchedule: {
        title: "Replicar escala",
        description: "Copie esta escala (já salva) para outro profissional da instituição.",
        targetLabel: "Profissional",
        targetPlaceholder: "Selecione um profissional",
        noTargets: "Não há outros profissionais para receber a escala.",
        alternationTitle: "Semanas do ciclo",
        sameWeeks: "Mesmas semanas (trabalham nos mesmos dias)",
        oppositeWeeks: "Semanas invertidas (um trabalha quando o outro folga)",
        replaceNote: "A escala atual do profissional escolhido será substituída.",
        confirm: "Replicar",
        copying: "Replicando…",
      },

      leave: {
        title: "Sair sem salvar?",
        message: "Há alterações na escala que ainda não foram salvas e serão perdidas.",
        confirm: "Sair sem salvar",
      },

      messages: {
        loadError: "Não foi possível carregar a escala.",
        memberNotFound: "Profissional não encontrado entre os usuários ativos da instituição.",
        saveError: "Não foi possível salvar a escala.",
        fixErrors: "Corrija os pontos destacados antes de salvar.",
        saved: "Escala salva com sucesso.",
        dayCopied: "Dia copiado. Salve a escala para confirmar.",
        copied: "Escala replicada com sucesso.",
        copyError: "Não foi possível replicar a escala.",
      },

      errors: {
        invalidTime: "Informe um horário válido (HH:MM).",
        sameTime: "A entrada e a saída devem ser diferentes.",
        overlap: "Este horário se sobrepõe a outra faixa.",
        overlapAny: "Há faixas sobrepostas na escala.",
        weekOutsideCycle: "Esta faixa está numa semana fora do ciclo.",
        anchorRequired: "Informe a data de início da Semana A.",
        copyOverlap: "As faixas copiadas se sobrepõem às que o profissional já tem.",
        differentCycles: "Os profissionais têm ciclos diferentes. Replique a escala inteira.",
      },
    },
  },
};

export type StaffScheduleMessages = typeof ptBR;

const en: StaffScheduleMessages = {
  staff: {
    schedule: {
      title: "Weekly schedule",
      loading: "Loading…",
      breadcrumbAria: "Breadcrumb",
      entry: "Schedule",

      list: {
        title: "Schedules",
        subtitle: "Choose a staff member to view or build their weekly schedule.",
        searchLabel: "Search staff",
        searchPlaceholder: "Search by name or position...",
        count: "{count} staff members",
        countOne: "{count} staff member",
        empty: "No staff member found.",
        emptySearch: "No staff member matches the search.",
        open: "Open schedule",
        openFor: "Open {name}'s schedule",
        hint: "Active users of the facility appear here. Employees without system access only show up once access is enabled in their record.",
        error: "Could not load the staff members.",
      },

      header: {
        workload: "Workload:",
        perWeek: "{hours} / week",
        average: "Weekly average",
      },

      cycle: {
        title: "Schedule cycle",
        weeks: {
          1: "1 week (5x2, 6x1…)",
          2: "2 weeks (12x36)",
        },
        anchorLabel: "Week A starts on",
        anchorHint:
          "The week containing this date is Week A, the next one is Week B, and the pattern repeats every 14 days. On a 12x36 schedule the working days flip from one week to the next.",
        tabsAria: "Cycle weeks",
        shrinkTitle: "Go back to 1 week?",
        shrinkMessage:
          "Week B blocks will be discarded when you save the schedule. This only takes effect after saving.",
        shrinkConfirm: "Discard Week B",
      },

      week: {
        a: "Week A",
        b: "Week B",
      },

      days: {
        sun: { short: "Sun", full: "Sunday" },
        mon: { short: "Mon", full: "Monday" },
        tue: { short: "Tue", full: "Tuesday" },
        wed: { short: "Wed", full: "Wednesday" },
        thu: { short: "Thu", full: "Thursday" },
        fri: { short: "Fri", full: "Friday" },
        sat: { short: "Sat", full: "Saturday" },
      },

      blockType: {
        work: "Work",
        break: "Break / Rest",
        on_call: "On call",
      },

      matrix: {
        title: "Weekly time matrix",
        dayOff: "Day off / Inactive",
      },

      day: {
        subtotal: "Subtotal",
        off: "Day off",
        activate: "Turn {day} on",
        deactivate: "Turn {day} off",
        addWork: "+ Work",
        addBreak: "+ Break",
      },

      block: {
        type: "Block type",
        start: "Start",
        end: "End",
        notes: "Note",
        notesPlaceholder: "E.g.: Lunch",
        remove: "Remove block",
        overnight: "Ends the next day",
      },

      summary: {
        worked: "Hours worked:",
        breaks: "Break hours:",
        daysOff: "Days off:",
      },

      toolbar: {
        copyDay: "Copy day…",
        copyDayHint: "Copy the blocks of {day} to other days",
        copySchedule: "Replicate to other staff",
        copyScheduleSaveFirst: "Save the schedule before replicating it.",
        addBlock: "Add block",
        addBlockHint: "Add a work block on {day}",
        save: "Save schedule",
        saving: "Saving…",
        unsaved: "Unsaved changes",
      },

      copyDay: {
        title: "Copy day",
        description: "Copy the blocks of {day} to the selected days.",
        replaceNote: "Whatever the target days already had will be replaced when you save.",
        confirm: "Copy",
      },

      copySchedule: {
        title: "Replicate schedule",
        description: "Copy this (saved) schedule to another staff member of the facility.",
        targetLabel: "Staff member",
        targetPlaceholder: "Select a staff member",
        noTargets: "There is no other staff member to receive the schedule.",
        alternationTitle: "Cycle weeks",
        sameWeeks: "Same weeks (they work on the same days)",
        oppositeWeeks: "Swapped weeks (one works while the other is off)",
        replaceNote: "The chosen staff member's current schedule will be replaced.",
        confirm: "Replicate",
        copying: "Replicating…",
      },

      leave: {
        title: "Leave without saving?",
        message: "There are schedule changes that have not been saved and will be lost.",
        confirm: "Leave without saving",
      },

      messages: {
        loadError: "Could not load the schedule.",
        memberNotFound: "Staff member not found among the facility's active users.",
        saveError: "Could not save the schedule.",
        fixErrors: "Fix the highlighted items before saving.",
        saved: "Schedule saved successfully.",
        dayCopied: "Day copied. Save the schedule to confirm.",
        copied: "Schedule replicated successfully.",
        copyError: "Could not replicate the schedule.",
      },

      errors: {
        invalidTime: "Enter a valid time (HH:MM).",
        sameTime: "Start and end must be different.",
        overlap: "This time overlaps another block.",
        overlapAny: "The schedule has overlapping blocks.",
        weekOutsideCycle: "This block is in a week outside the cycle.",
        anchorRequired: "Enter the date when Week A starts.",
        copyOverlap: "The copied blocks overlap the ones this staff member already has.",
        differentCycles: "The staff members have different cycles. Replicate the whole schedule.",
      },
    },
  },
};

export { ptBR, en };
