// Catálogo PT-BR — apenas o texto do shell (sidebar, topbar, bottom nav,
// drawer móvel, modais, toasts) e rótulos genéricos.
//
// Textos de telas (módulos) NÃO vivem aqui: cada módulo declara o seu
// próprio `messages.ts` e o registra em `../pt-BR/index.ts`.
//
// Convenção: a chave é o valor em inglês do domínio (o mesmo que a API
// retorna) quando o texto rotula um valor de enum. Ex.: `roles.admin`
// traduz o valor `admin` do UserRole.
export default {
  common: {
    actions: {
      add: "Adicionar",
      back: "Voltar",
      cancel: "Cancelar",
      clear: "Limpar",
      close: "Fechar",
      confirm: "Confirmar",
      delete: "Excluir",
      edit: "Editar",
      remove: "Remover",
      retry: "Tentar novamente",
      save: "Salvar",
      search: "Buscar",
      view: "Visualizar",
    },
    field: {
      optional: "opcional",
      required: "obrigatório",
    },
    states: {
      empty: "Nada cadastrado por aqui ainda.",
      error: "Ocorreu um erro inesperado.",
      loading: "Carregando…",
      noResults: "Nada encontrado",
    },
    // Rótulos de role — a chave é o valor do enum UserRole (inglês, vindo da API).
    roles: {
      admin: "Administrador",
      caregiver: "Cuidador",
      familiar: "Familiar",
      nurse: "Enfermeiro",
    },
    nav: {
      dashboard: "Dashboard",
      residents: "Residentes",
      medications: "Medicamentos",
      medicationsOverview: "Visão Geral",
      medicationsSchedule: "Agenda de Medicamentos",
      pharmacy: "Farmácia",
      scales: "Escalas",
      reports: "Relatórios",
      facility: "Instituição",
      facilities: "Instituições",
      records: "Cadastros",
      employees: "Funcionários",
      users: "Usuários",
      settings: "Configurações",
      // Sufixo exibido no item de menu da rota ativa.
      activeSuffix: "(Ativo)",
      // Plural nativo do vue-i18n: uma forma por "|".
      details: "Detalhes",
      list: "Listagem",
      new: "Novo",
      newFeminine: "Nova",
      newSchedule: "Novo Agendamento",
      editSchedule: "Editar Agendamento",
      schedule: "Agenda",
      submodules: "● {count} submódulo | ● {count} submódulos",
    },
    sidebar: {
      administration: "Administração",
      emergency: "EMERGÊNCIA",
      emergencyMedical: "Emergência médica",
      quickEmergency: "Emergência Rápida",
      mainMenu: "Menu lateral",
      expand: "Expandir barra de navegação",
      collapse: "Recolher barra de navegação",
      logout: "Sair",
      logoutSystem: "Sair do sistema",
      fallbackUser: "Usuário",
    },
    topbar: {
      search: "Buscar",
      notifications: "Notificações",
      help: "Ajuda",
      darkMode: "Modo Escuro",
      closeSearch: "Fechar busca",
      language: "Idioma",
    },
    mobile: {
      nav: "Navegação móvel",
      home: "Início",
      more: "Mais",
      closeMenu: "Fechar menu",
      emergency: "Emergência",
      emergencyButton: "Botão de Emergência",
    },
  },
};
