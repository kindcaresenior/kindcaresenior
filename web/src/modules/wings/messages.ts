// Catálogo do módulo de Alas (`modules/wings`, TASK-711). Os valores de tipo e
// status vindos da API seguem em inglês; a chave é o próprio valor do enum.
const ptBR = {
  wings: {
    list: {
      title: "Alas",
      subtitle: "Alas e postos de atendimento da unidade.",
      new: "Nova ala",
      empty: "Nenhuma ala cadastrada.",
      loadError: "Não foi possível carregar as alas.",
      table: {
        name: "Nome",
        type: "Tipo",
        floor: "Andar",
        status: "Status",
        actions: "Ações",
      },
      edit: "Editar {name}",
      deactivate: "Desativar {name}",
      noFloor: "Sem andar",
    },
    form: {
      newTitle: "Nova ala",
      editTitle: "Editar ala",
      subtitle: "Cadastre alas e postos de atendimento da unidade.",
      name: "Nome",
      namePlaceholder: "Ex.: Ala A - Cuidados especiais",
      type: "Tipo",
      floor: "Andar",
      floorPlaceholder: "Ex.: Térreo",
      description: "Descrição",
      status: "Status",
      save: "Salvar",
      saving: "Salvando...",
      cancel: "Cancelar",
      created: "Ala cadastrada.",
      updated: "Ala atualizada.",
      loadError: "Não foi possível carregar a ala.",
      saveError: "Não foi possível salvar a ala.",
      nameRequired: "Informe o nome da ala.",
    },
    confirm: {
      title: "Desativar ala",
      message: "A ala deixa de aparecer para novos vínculos. O registro e os vínculos atuais são mantidos.",
      action: "Desativar",
    },
    messages: {
      deactivated: "Ala desativada.",
      deactivateError: "Não foi possível desativar a ala.",
    },
    types: {
      wing: "Ala",
      care_station: "Posto de atendimento",
    },
    status: {
      active: "Ativa",
      inactive: "Inativa",
    },
  },
};

export type WingsMessages = typeof ptBR;

const en: WingsMessages = {
  wings: {
    list: {
      title: "Wings",
      subtitle: "Wings and care stations of the facility.",
      new: "New wing",
      empty: "No wings registered.",
      loadError: "Could not load the wings.",
      table: {
        name: "Name",
        type: "Type",
        floor: "Floor",
        status: "Status",
        actions: "Actions",
      },
      edit: "Edit {name}",
      deactivate: "Deactivate {name}",
      noFloor: "No floor",
    },
    form: {
      newTitle: "New wing",
      editTitle: "Edit wing",
      subtitle: "Register the wings and care stations of the facility.",
      name: "Name",
      namePlaceholder: "E.g. Wing A - Special care",
      type: "Type",
      floor: "Floor",
      floorPlaceholder: "E.g. Ground floor",
      description: "Description",
      status: "Status",
      save: "Save",
      saving: "Saving...",
      cancel: "Cancel",
      created: "Wing registered.",
      updated: "Wing updated.",
      loadError: "Could not load the wing.",
      saveError: "Could not save the wing.",
      nameRequired: "Enter the wing name.",
    },
    confirm: {
      title: "Deactivate wing",
      message: "The wing will no longer be offered for new links. The record and current links are kept.",
      action: "Deactivate",
    },
    messages: {
      deactivated: "Wing deactivated.",
      deactivateError: "Could not deactivate the wing.",
    },
    types: {
      wing: "Wing",
      care_station: "Care station",
    },
    status: {
      active: "Active",
      inactive: "Inactive",
    },
  },
};

export { ptBR, en };
