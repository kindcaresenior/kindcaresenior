// Catálogo do módulo de Instituições (`modules/facilities`).
//
// REGRA (AGENTS.md / TASK-600): todo texto visível mora aqui. Os valores de
// status que a API devolve (`active`, `inactive`) continuam em inglês — a
// chave é o próprio valor do enum, então o mapa vira `Record<status, string>`
// de chaves e nunca de texto.
const ptBR = {
  facilities: {
    list: {
      title: "Instituições",
      subtitle: "Gerencie as unidades e estabelecimentos da rede.",
      new: "Nova instituição",
      loading: "Carregando...",
      table: {
        name: "Nome",
        city: "Cidade",
        state: "UF",
        status: "Status",
        actions: "Ações",
      },
      actions: {
        edit: "Editar",
        delete: "Excluir",
      },
    },

    form: {
      newTitle: "Nova instituição",
      editTitle: "Editar instituição",
      fields: {
        name: "Nome",
        cnpj: "CNPJ",
        address: "Endereço",
        city: "Cidade",
        state: "UF",
        phone: "Telefone",
        email: "E-mail",
        status: "Status",
      },
      actions: {
        save: "Salvar",
        cancel: "Cancelar",
      },
    },

    status: {
      active: "Ativa",
      inactive: "Inativa",
    },

    messages: {
      saveFailed: "Não foi possível salvar a instituição.",
      loadFailed: "Não foi possível carregar os dados da instituição.",
    },
  },
};

export type FacilitiesMessages = typeof ptBR;

const en: FacilitiesMessages = {
  facilities: {
    list: {
      title: "Facilities",
      subtitle: "Manage the units and establishments of the network.",
      new: "New facility",
      loading: "Loading...",
      table: {
        name: "Name",
        city: "City",
        state: "State",
        status: "Status",
        actions: "Actions",
      },
      actions: {
        edit: "Edit",
        delete: "Delete",
      },
    },

    form: {
      newTitle: "New facility",
      editTitle: "Edit facility",
      fields: {
        name: "Name",
        cnpj: "CNPJ",
        address: "Address",
        city: "City",
        state: "State",
        phone: "Phone",
        email: "Email",
        status: "Status",
      },
      actions: {
        save: "Save",
        cancel: "Cancel",
      },
    },

    status: {
      active: "Active",
      inactive: "Inactive",
    },

    messages: {
      saveFailed: "Could not save the facility.",
      loadFailed: "Could not load the facility details.",
    },
  },
};

export { ptBR, en };