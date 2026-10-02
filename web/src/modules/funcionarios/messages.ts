// Catálogo do módulo de Funcionários (`modules/funcionarios`).
//
// Rótulos de role NÃO moram aqui: vêm de `common.roles.*` via `roleLabelKey()`.
// Nome de cargo e nome de ala são DADOS vindos da API — nunca traduzidos
// (só o rótulo do enum vai pro catálogo).
const ptBR = {
  employees: {
    list: {
      title: "Funcionários",
      subtitle: "Gerencie a equipe da instituição.",
      new: "Novo Funcionário",
      searchPlaceholder: "Buscar por nome ou email...",
      searchAriaLabel: "Buscar por nome ou email",
      filters: "Filtros",
      clearFilters: "Limpar filtros",
      filter: {
        position: "Cargo",
        status: "Status",
        all: "Todos",
      },
      empty: "Nenhum funcionário encontrado",
      error: "Não foi possível carregar os funcionários.",
      retry: "Tentar novamente",
      table: {
        name: "Nome",
        email: "E-mail",
        position: "Cargo",
        status: "Status",
        actions: "Ações",
      },
      pagination: {
        summary: "Mostrando {start} a {end} de {total} funcionários",
        summaryOne: "Mostrando {start} de {total} funcionário",
        previousAriaLabel: "Página anterior",
        nextAriaLabel: "Próxima página",
      },
      aria: {
        details: "Detalhes de {name}",
        edit: "Editar {name}",
      },
    },

    form: {
      newTitle: "Novo Funcionário",
      editTitle: "Editar Funcionário",
      breadcrumbNew: "Cadastro",
      breadcrumbEdit: "Editar",
      breadcrumbAriaLabel: "Trilha de navegação",
      subtitleUpdate:
        "Preencha as informações para atualizar o cadastro e as atribuições do colaborador na instituição.",
      subtitleCreate:
        "Preencha as informações para cadastrar o colaborador e definir suas atribuições na instituição.",
      requiredHint: "* Campos obrigatórios",
      sections: {
        personal: "Dados Pessoais",
        professional: "Dados Profissionais & Lotação",
      },
      photo: {
        title: "Foto de Perfil & Identificação do Crachá",
        description:
          "Foto nítida em alta resolução para exibição nas prescrições, crachá funcional e prontuários.",
        add: "+ Adicionar Foto",
        uploading: "Enviando...",
        remove: "Remover",
        removing: "Removendo...",
        formats: "Formatos aceitos: JPG, PNG ou WebP até 5MB",
        errors: {
          invalidFormat: "Formato de imagem inválido. Use JPEG, PNG ou WebP.",
          tooLarge: "Arquivo muito grande. Tamanho máximo: 5MB.",
          updated: "Foto atualizada com sucesso.",
          uploadFailed: "Erro ao fazer upload da foto.",
          pendingRemoved: "Foto selecionada removida.",
          removed: "Foto removida com sucesso.",
          removeFailed: "Erro ao remover a foto.",
        },
      },
      fields: {
        name: "Nome Completo",
        email: "E-mail Institucional",
        cpf: "CPF",
        cpfPlaceholder: "000.000.000-00",
        phone: "Telefone / WhatsApp",
        phonePlaceholder: "(00) 00000-0000",
        birthDate: "Data de Nascimento",
        position: "Cargo / Função",
        positionPlaceholder: "Selecione o cargo...",
        operationalStatus: "Status Operacional",
        registry: "Registro Profissional / CBO",
        registryPlaceholder: "Ex.: CBO 5162-10 (Cuidador)",
        wing: "Ala / Posto de Atendimento Principal",
        wingPlaceholder: "Selecione a ala...",
      },
      statusOptions: {
        active: "Ativo (Regular)",
        inactive: "Inativo / Desligado",
      },
      access: {
        title: "Acesso ao Sistema",
        linkedTitle: "Vínculo de Acesso ao Sistema",
        linkedHint: "Usuário vinculado a este funcionário.",
        createHint:
          "Opcional. Crie uma conta para permitir que este funcionário acesse o sistema.",
        createAction: "Criar acesso",
        noneConfigured: "Nenhum acesso configurado. O acesso é opcional.",
        login: "Login de Acesso",
        loginHint: "O login será o e-mail cadastrado.",
        permissionProfile: "Perfil de Permissão",
        profilePlaceholder: "Selecione o perfil...",
        enabled: "Ativo",
        disabled: "Desabilitado",
        disableLabel: "Desabilitar acesso",
        enableLabel: "Habilitar acesso",
        sendInstructions: "Enviar e-mail com instruções de primeiro acesso",
        disabledNote:
          "Este usuário está vinculado ao funcionário, mas o acesso está desabilitado.",
        newWing: "Nova Ala",
      },
      password: {
        label: "Senha",
        placeholder: "Mín. 8 caracteres",
        set: "Senha definida",
        setHint: "A senha atual não é exibida por segurança.",
        reset: "Redefinir senha",
        newLabel: "Nova senha",
        newPlaceholder: "Mín. 8 caracteres",
        confirmLabel: "Confirmar nova senha",
        confirmPlaceholder: "Repita a nova senha",
        save: "Salvar nova senha",
        mismatch: "As senhas não coincidem.",
        tooShort: "A nova senha deve ter no mínimo 8 caracteres.",
      },
      actions: {
        save: "Salvar Alterações",
        create: "Cadastrar Funcionário",
        saving: "Salvando...",
        cancel: "Cancelar",
        deactivate: "Desativar Funcionário",
      },
    },

    detail: {
      loading: "Carregando...",
      retry: "Tentar novamente",
      edit: "Editar",
      toggle: {
        activate: "Ativar",
        deactivate: "Desativar",
      },
      sections: {
        main: "Informações Principais",
        access: "Vínculo de Acesso",
        status: "Status",
        quickActions: "Ações Rápidas",
      },
      labels: {
        name: "Nome",
        email: "Email",
        phone: "Telefone",
        birthDate: "Data de Nascimento",
        cpf: "CPF",
        position: "Cargo",
        wing: "Ala / Posto",
        admission: "Admissão",
        registry: "Registro / CBO",
        linkedLogin: "Login vinculado",
        accessAccount: "Conta de acesso",
        createdAt: "Data de Criação",
        updatedAt: "Última Atualização",
      },
      noAccessAccount: "Sem conta vinculada",
    },

    status: {
      active: "Ativo",
      inactive: "Inativo",
    },

    wingType: {
      wing: "Ala",
      care_station: "Posto de Atendimento",
    },

    wingModal: {
      title: "Nova Ala / Posto de Atendimento",
      name: "Nome",
      namePlaceholder: "Ex.: Ala D - Reabilitação",
      type: "Tipo",
      floor: "Andar / Localização",
      floorPlaceholder: "Ex.: Térreo",
      description: "Descrição",
      actions: {
        cancel: "Cancelar",
        save: "Cadastrar Ala",
        saving: "Salvando...",
      },
    },

    messages: {
      catalogsFailed: "Não foi possível carregar cargos e alas.",
      wingCreated: "Ala cadastrada com sucesso.",
      updated: "Funcionário atualizado com sucesso.",
      created: "Funcionário cadastrado com sucesso.",
      createdPhotoFailed:
        "Funcionário cadastrado, mas houve erro ao enviar a foto.",
      notFound: "Funcionário não encontrado.",
      activated: "Funcionário ativado.",
      deactivated: "Funcionário desativado.",
      statusFailed: "Não foi possível alterar o status.",
      passwordResetReady: "Redefinição de senha pronta. Salve para aplicar.",
      loadError: "Erro ao carregar funcionários",
      loadOneError: "Erro ao carregar funcionário",
      createError: "Erro ao criar funcionário",
      updateError: "Erro ao atualizar funcionário",
      deleteError: "Erro ao excluir funcionário",
      wingErrors: {
        name: "Informe o nome da ala/posto.",
      },
      errors: {
        name: "Nome é obrigatório.",
        email: "E-mail é obrigatório.",
        emailInvalid: "E-mail inválido.",
        cpf: "CPF é obrigatório.",
        cpfInvalid: "CPF inválido.",
        birthDate: "Data de nascimento é obrigatória.",
        position: "Cargo é obrigatório.",
        accessRole: "Perfil de permissão é obrigatório.",
        password: "Defina uma senha para o primeiro acesso.",
      },
    },

    access: {
      noPermissionTitle: "Sem permissão",
      noPermissionMessage:
        "Você não tem acesso a esta página. Entre em contato com o administrador.",
    },
  },
};

export type EmployeesMessages = typeof ptBR;

const en: EmployeesMessages = {
  employees: {
    list: {
      title: "Employees",
      subtitle: "Manage the institution team.",
      new: "New employee",
      searchPlaceholder: "Search by name or email...",
      searchAriaLabel: "Search by name or email",
      filters: "Filters",
      clearFilters: "Clear filters",
      filter: {
        position: "Position",
        status: "Status",
        all: "All",
      },
      empty: "No employee found",
      error: "Could not load the employees.",
      retry: "Try again",
      table: {
        name: "Name",
        email: "Email",
        position: "Position",
        status: "Status",
        actions: "Actions",
      },
      pagination: {
        summary: "Showing {start} to {end} of {total} employees",
        summaryOne: "Showing {start} of {total} employee",
        previousAriaLabel: "Previous page",
        nextAriaLabel: "Next page",
      },
      aria: {
        details: "Details of {name}",
        edit: "Edit {name}",
      },
    },

    form: {
      newTitle: "New employee",
      editTitle: "Edit employee",
      breadcrumbNew: "Registration",
      breadcrumbEdit: "Edit",
      breadcrumbAriaLabel: "Breadcrumb",
      subtitleUpdate:
        "Fill in the details to update the record and the staff assignments in the institution.",
      subtitleCreate:
        "Fill in the details to register the staff member and define their assignments in the institution.",
      requiredHint: "* Required fields",
      sections: {
        personal: "Personal data",
        professional: "Professional data & assignment",
      },
      photo: {
        title: "Profile photo & badge identification",
        description:
          "Sharp, high-resolution photo displayed on prescriptions, staff badge and records.",
        add: "+ Add photo",
        uploading: "Uploading...",
        remove: "Remove",
        removing: "Removing...",
        formats: "Accepted formats: JPG, PNG or WebP up to 5MB",
        errors: {
          invalidFormat: "Invalid image format. Use JPEG, PNG or WebP.",
          tooLarge: "File too large. Maximum size: 5MB.",
          updated: "Photo updated successfully.",
          uploadFailed: "Error while uploading the photo.",
          pendingRemoved: "Selected photo removed.",
          removed: "Photo removed successfully.",
          removeFailed: "Error while removing the photo.",
        },
      },
      fields: {
        name: "Full name",
        email: "Institutional email",
        cpf: "CPF",
        cpfPlaceholder: "000.000.000-00",
        phone: "Phone / WhatsApp",
        phonePlaceholder: "(00) 00000-0000",
        birthDate: "Date of birth",
        position: "Position / Role",
        positionPlaceholder: "Select the position...",
        operationalStatus: "Operational status",
        registry: "Professional registry / CBO",
        registryPlaceholder: "Ex.: CBO 5162-10 (Caregiver)",
        wing: "Main wing / care station",
        wingPlaceholder: "Select the wing...",
      },
      statusOptions: {
        active: "Active (regular)",
        inactive: "Inactive / off payroll",
      },
      access: {
        title: "System access",
        linkedTitle: "System access link",
        linkedHint: "User linked to this employee.",
        createHint:
          "Optional. Create an account to allow this employee to access the system.",
        createAction: "Create access",
        noneConfigured: "No access configured. Access is optional.",
        login: "Access login",
        loginHint: "The login will be the registered email.",
        permissionProfile: "Permission profile",
        profilePlaceholder: "Select the profile...",
        enabled: "Active",
        disabled: "Disabled",
        disableLabel: "Disable access",
        enableLabel: "Enable access",
        sendInstructions: "Send an email with first access instructions",
        disabledNote:
          "This user is linked to the employee, but access is disabled.",
        newWing: "New wing",
      },
      password: {
        label: "Password",
        placeholder: "Min. 8 characters",
        set: "Password set",
        setHint: "The current password is not displayed for security reasons.",
        reset: "Reset password",
        newLabel: "New password",
        newPlaceholder: "Min. 8 characters",
        confirmLabel: "Confirm new password",
        confirmPlaceholder: "Repeat the new password",
        save: "Save new password",
        mismatch: "Passwords do not match.",
        tooShort: "The new password must have at least 8 characters.",
      },
      actions: {
        save: "Save changes",
        create: "Register employee",
        saving: "Saving...",
        cancel: "Cancel",
        deactivate: "Deactivate employee",
      },
    },

    detail: {
      loading: "Loading...",
      retry: "Try again",
      edit: "Edit",
      toggle: {
        activate: "Activate",
        deactivate: "Deactivate",
      },
      sections: {
        main: "Main information",
        access: "Access link",
        status: "Status",
        quickActions: "Quick actions",
      },
      labels: {
        name: "Name",
        email: "Email",
        phone: "Phone",
        birthDate: "Date of birth",
        cpf: "CPF",
        position: "Position",
        wing: "Wing / station",
        admission: "Admission",
        registry: "Registry / CBO",
        linkedLogin: "Linked login",
        accessAccount: "Access account",
        createdAt: "Created at",
        updatedAt: "Last update",
      },
      noAccessAccount: "No linked account",
    },

    status: {
      active: "Active",
      inactive: "Inactive",
    },

    wingType: {
      wing: "Wing",
      care_station: "Care station",
    },

    wingModal: {
      title: "New wing / care station",
      name: "Name",
      namePlaceholder: "Ex.: Wing D - Rehabilitation",
      type: "Type",
      floor: "Floor / location",
      floorPlaceholder: "Ex.: Ground floor",
      description: "Description",
      actions: {
        cancel: "Cancel",
        save: "Register wing",
        saving: "Saving...",
      },
    },

    messages: {
      catalogsFailed: "Could not load positions and wings.",
      wingCreated: "Wing registered successfully.",
      updated: "Employee updated successfully.",
      created: "Employee registered successfully.",
      createdPhotoFailed:
        "Employee registered, but there was an error while uploading the photo.",
      notFound: "Employee not found.",
      activated: "Employee activated.",
      deactivated: "Employee deactivated.",
      statusFailed: "Could not change the status.",
      passwordResetReady: "Password reset ready. Save to apply it.",
      loadError: "Could not load employees",
      loadOneError: "Could not load employee",
      createError: "Could not create employee",
      updateError: "Could not update employee",
      deleteError: "Could not delete employee",
      wingErrors: {
        name: "Enter the name of the wing/station.",
      },
      errors: {
        name: "Name is required.",
        email: "Email is required.",
        emailInvalid: "Invalid email.",
        cpf: "CPF is required.",
        cpfInvalid: "Invalid CPF.",
        birthDate: "Date of birth is required.",
        position: "Position is required.",
        accessRole: "Permission profile is required.",
        password: "Set a password for the first access.",
      },
    },

    access: {
      noPermissionTitle: "No permission",
      noPermissionMessage:
        "You do not have access to this page. Contact the administrator.",
    },
  },
};

export { ptBR, en };