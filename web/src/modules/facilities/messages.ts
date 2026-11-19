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
      sections: {
        institution: "Dados da Instituição",
        location: "Localização e Endereço",
        communication: "Contato e Comunicação",
        operation: "Capacidade e Operação",
      },
      addressHelp: "Endereço usado no painel SOS e em emergências.",
      authorizedHelp: "Os dados ficam disponíveis para a equipe autorizada.",
      unitTypes: { headquarters: "Matriz", branch: "Filial" },
      fields: {
        unit_type: "Tipo de unidade",
        legal_name: "Razão social",
        health_license: "Alvará ANVISA / Registro sanitário",
        tax_registration: "Inscrição municipal / estadual",
        address_complement: "Complemento",
        neighborhood: "Bairro",
        whatsapp: "WhatsApp institucional",
        technical_manager: "Responsável técnico / Diretor clínico",
        bed_capacity: "Capacidade total de leitos",
        name: "Nome",
        namePlaceholder: "Ex: Residencial Bem Viver",
        cnpj: "CNPJ",
        cnpjPlaceholder: "12.ABC.345/01DE-35",
        address: "Endereço",
        addressPlaceholder: "Ex: Rua das Acácias, 120",
        city: "Cidade",
        cityPlaceholder: "Ex: São Paulo",
        state: "UF",
        statePlaceholder: "Selecione a UF",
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
        saving: "Salvando…",
        cancel: "Cancelar",
      },
    },

    wings: {
      title: "Alas da unidade",
      search: "Buscar ala para vincular",
      noOptions: "Nenhuma ala disponível para esse nome.",
      loadError: "Não foi possível carregar as alas.",
      empty: "Nenhuma ala vinculada.",
      inUse: "Ala vinculada a residentes ou funcionários.",
      unlink: "Desvincular",
      attachError: "Uma das alas selecionadas não está mais disponível.",
      detachError: "Uma das alas selecionadas não pode ser desvinculada.",
    },

    status: {
      active: "Ativa",
      inactive: "Inativa",
    },

    messages: {
      created: "Instituição cadastrada.",
      updated: "Instituição atualizada.",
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
      sections: {
        institution: "Institution details",
        location: "Location and address",
        communication: "Contact and communication",
        operation: "Capacity and operations",
      },
      addressHelp: "Address used in the SOS panel and in emergencies.",
      authorizedHelp: "The data is available to authorized staff.",
      unitTypes: { headquarters: "Headquarters", branch: "Branch" },
      fields: {
        unit_type: "Unit type",
        legal_name: "Legal name",
        health_license: "Health license / sanitary registration",
        tax_registration: "Municipal / state tax registration",
        address_complement: "Address complement",
        neighborhood: "Neighborhood",
        whatsapp: "Institutional WhatsApp",
        technical_manager: "Technical manager / Clinical director",
        bed_capacity: "Total bed capacity",
        name: "Name",
        namePlaceholder: "E.g. Residencial Bem Viver",
        cnpj: "CNPJ",
        cnpjPlaceholder: "12.ABC.345/01DE-35",
        address: "Address",
        addressPlaceholder: "E.g. 120 Acacias Street",
        city: "City",
        cityPlaceholder: "E.g. São Paulo",
        state: "State",
        statePlaceholder: "Select a state",
        zip: "ZIP code",
        zipPlaceholder: "00000-000",
        phone: "Phone",
        phonePlaceholder: "(00) 00000-0000",
        email: "Email",
        emailPlaceholder: "E.g. contact{'@'}facility.com",
        status: "Status",
      },
      actions: {
        save: "Save facility",
        saving: "Saving…",
        cancel: "Cancel",
      },
    },

    wings: {
      title: "Facility wings",
      search: "Search for a wing to link",
      noOptions: "No available wings match this name.",
      loadError: "Could not load wings.",
      empty: "No linked wings.",
      inUse: "This wing is assigned to residents or employees.",
      unlink: "Unlink",
      attachError: "One of the selected wings is no longer available.",
      detachError: "One of the selected wings cannot be unlinked.",
    },

    status: {
      active: "Active",
      inactive: "Inactive",
    },

    messages: {
      created: "Facility created.",
      updated: "Facility updated.",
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
