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
        namePlaceholder: "Ex: Residencial Bem Viver",
        cnpj: "CNPJ",
        cnpjPlaceholder: "00.000.000/0000-00",
        address: "Endereço",
        addressPlaceholder: "Ex: Rua das Acácias, 120",
        city: "Cidade",
        cityPlaceholder: "Ex: São Paulo",
        state: "UF",
        statePlaceholder: "Ex: SP",
        zip: "CEP",
        zipPlaceholder: "00000-000",
        phone: "Telefone",
        phonePlaceholder: "(00) 00000-0000",
        email: "E-mail",
        emailPlaceholder: "Ex: contato{'@'}instituicao.com.br",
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

    select: {
      label: "Unidade",
      loadError: "Não foi possível carregar as unidades.",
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
        namePlaceholder: "E.g. Residencial Bem Viver",
        cnpj: "CNPJ",
        cnpjPlaceholder: "00.000.000/0000-00",
        address: "Address",
        addressPlaceholder: "E.g. 120 Acacias Street",
        city: "City",
        cityPlaceholder: "E.g. São Paulo",
        state: "State",
        statePlaceholder: "E.g. SP",
        zip: "ZIP code",
        zipPlaceholder: "00000-000",
        phone: "Phone",
        phonePlaceholder: "(00) 00000-0000",
        email: "Email",
        emailPlaceholder: "E.g. contact{'@'}facility.com",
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

    select: {
      label: "Facility",
      loadError: "Could not load the facilities.",
    },
  },
};

export { ptBR, en };