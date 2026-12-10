// Catálogo do módulo de Usuários (`modules/users`).
//
// Os rótulos de role NÃO moram aqui: vêm de `common.roles.*` via
// `roleLabelKey()` (fonte única, compartilhada com o shell e o dashboard).
// As descrições de cada role são do módulo e ficam em `form.roleDescriptions`.
const ptBR = {
  users: {
    list: {
      title: "Usuários",
      subtitle: "Gerencie os acessos e perfis da equipe.",
      new: "Novo usuário",
      searchPlaceholder: "Buscar por nome ou email...",
      searchAriaLabel: "Buscar por nome ou email",
      filters: "Filtros",
      clearFilters: "Limpar filtros",
      filter: {
        status: "Status",
        role: "Função",
        all: "Todos",
        allRoles: "Todas",
      },
      empty: "Nenhum usuário encontrado",
      error: "Não foi possível carregar os usuários.",
      retry: "Tentar novamente",
      table: {
        name: "Nome",
        email: "E-mail",
        role: "Função",
        status: "Status",
        actions: "Ações",
      },
      pagination: {
        // {start} a {end} de {total} usuários
        summary: "Mostrando {start} a {end} de {total} usuários",
        summaryOne: "Mostrando {start} de {total} usuário",
        previousAriaLabel: "Página anterior",
        nextAriaLabel: "Próxima página",
      },
      aria: {
        edit: "Editar {name}",
        deactivate: "Desativar {name}",
        reactivate: "Reativar {name}",
      },
    },

    form: {
      accessProfile: "Perfil de acesso",
      newTitle: "Novo Usuário",
      editTitle: "Editar Usuário",
      breadcrumbNew: "Cadastro",
      breadcrumbEdit: "Editar",
      breadcrumbAriaLabel: "Trilha de navegação",
      // {action} muda entre "atualizar o" e "cadastrar um novo" (ver PT).
      subtitleUpdate: "Preencha as informações para atualizar o usuário.",
      subtitleCreate: "Preencha as informações para cadastrar um novo usuário.",
      sections: {
        identification: "Identificação & Avatar",
        credentials: "Credenciais & Segurança",
      },
      requiredHint: "* Campos obrigatórios",
      photo: {
        title: "Foto de Perfil & Identificação",
        description:
          "Foto para exibição no cabeçalho institucional e registros de auditoria.",
        change: "Alterar Foto",
        remove: "Remover",
        removing: "Removendo...",
        initialsHint: "Iniciais usadas quando não há foto",
        urlLabel: "Foto (URL)",
        urlPlaceholder: "Ex: https://exemplo.com/foto.png",
        errors: {
          invalidFormat: "Formato de imagem inválido. Use JPEG, PNG ou WebP.",
          tooLarge: "Arquivo muito grande. Tamanho máximo: 2MB.",
          updated: "Foto atualizada com sucesso.",
          uploadFailed: "Erro ao fazer upload da foto.",
          removed: "Foto removida com sucesso.",
          removeFailed: "Erro ao remover a foto.",
          pendingRemoved: "Foto selecionada removida.",
        },
      },
      fields: {
        name: "Nome Completo",
        namePlaceholder: "Ex: Maria Silva Santos",
        email: "E-mail Profissional",
        emailPlaceholder: "Ex: maria.santos{'@'}instituicao.com.br",
        phone: "Telefone / WhatsApp",
        phoneModal: "Telefone",
        phonePlaceholder: "(00) 00000-0000",
        password: "Senha",
        passwordPlaceholder: "Mínimo de 8 caracteres",
        passwordNewPlaceholder: "Mínimo de 8 caracteres",
        passwordConfirmPlaceholder: "Repita a senha",
        // Parêntese do label de senha quando o usuário já existe.
        passwordKeepHint: "(deixe em branco para manter)",
        passwordConfirmation: "Confirmar senha",
        status: "Status",
      },
      roleDescriptions: {
        nutritionist: "Acesso à avaliação nutricional, refeições e hidratação.",
        kitchen: "Acesso à produção e às informações da cozinha.",
        admin: "Acesso total a relatórios, usuários, configurações e auditoria.",
        nurse: "Gestão clínica, triagem, prescrições e sinais vitais.",
        caregiver: "Registro de rotina, administração de doses e alertas SOS.",
        familiar: "Visualização restrita ao diário e evolução do seu residente.",
        head_nurse: "Acesso de enfermagem e gestão dos contatos de emergência e da lista de plantão.",
        doctor: "Consulta dos contatos de emergência e da lista de plantão.",
      },
      password: {
        show: "Mostrar senha",
        hide: "Ocultar senha",
        confirmPassword: "Confirmar senha",
        mismatch: "As senhas não coincidem",
        confirmRequired: "Repita a senha para confirmar.",
        sessionsEnd: "Ao salvar, esta pessoa será desconectada de todos os dispositivos.",
        ownSessionsEnd: "Ao salvar, suas outras sessões serão encerradas.",
      },
      actions: {
        save: "Salvar",
        saving: "Salvando...",
        cancel: "Cancelar",
      },
    },

    status: {
      active: "Ativo",
      inactive: "Inativo",
    },

    invitation: {
      send: "Enviar convite por e-mail",
      sendHelp: "A pessoa recebe um link para criar a própria senha. O link vale por 48 horas e só funciona uma vez.",
      disabledHelp: "O convite por e-mail não está ativo nesta instalação. Informe uma senha provisória.",
      title: "Convite por e-mail",
      expiresAt: "Válido até {date}",
      status: {
        pending: "Convite na fila",
        sent: "Convite enviado",
        send_failed: "Falha no envio do convite",
        expired: "Convite vencido",
        revoked: "Convite cancelado",
      },
      resend: "Reenviar convite",
      revoke: "Cancelar convite",
      sendAria: "Enviar convite para {name}",
      saveFirst: "Salve as alterações de e-mail ou status antes de enviar o convite.",
      filter: { label: "Convite", open: "Pendentes de aceite" },
      queued: "Convite na fila de envio.",
      resendAria: "Reenviar convite para {name}",
      revokeAria: "Cancelar convite de {name}",
      resent: "Convite reenviado.",
      revoked: "Convite cancelado.",
      failed: "Não foi possível atualizar o convite.",
    },

    confirm: {
      deactivateTitle: "Desativar usuário?",
      reactivateTitle: "Reativar usuário?",
      deactivateMessage: "O usuário não poderá mais acessar o sistema.",
      reactivateMessage: "O usuário voltará a ter acesso ao sistema.",
      deactivateAction: "Desativar",
      reactivateAction: "Reativar",
    },

    messages: {
      created: "Usuário criado com sucesso.",
      updated: "Usuário atualizado com sucesso.",
      deactivated: "Usuário desativado com sucesso.",
      reactivated: "Usuário reativado com sucesso.",
      statusFailed: "Não foi possível atualizar o status do usuário.",
      saveFailed: "Não foi possível salvar o usuário.",
      loadFailed: "Não foi possível carregar os dados do usuário.",
      loadError: "Não foi possível carregar os usuários.",
      createdPhotoFailed: "Usuário criado, mas houve erro ao enviar a foto.",
      // Mensagens de validação do próprio formulário (422 continua no shared).
      errors: {
        name: "Nome é obrigatório.",
        email: "E-mail é obrigatório.",
        emailInvalid: "E-mail inválido.",
        password: "Senha é obrigatória.",
        role: "Função é obrigatória.",
      },
    },

    access: {
      noPermissionTitle: "Sem permissão",
      noPermissionMessage:
        "Você não tem acesso a esta página. Entre em contato com o administrador.",
    },
  },
};

export type UsersMessages = typeof ptBR;

const en: UsersMessages = {
  users: {
    list: {
      title: "Users",
      subtitle: "Manage team access and profiles.",
      new: "New user",
      searchPlaceholder: "Search by name or email...",
      searchAriaLabel: "Search by name or email",
      filters: "Filters",
      clearFilters: "Clear filters",
      filter: {
        status: "Status",
        role: "Role",
        all: "All",
        allRoles: "All",
      },
      empty: "No user found",
      error: "Could not load the users.",
      retry: "Try again",
      table: {
        name: "Name",
        email: "Email",
        role: "Role",
        status: "Status",
        actions: "Actions",
      },
      pagination: {
        summary: "Showing {start} to {end} of {total} users",
        summaryOne: "Showing {start} of {total} user",
        previousAriaLabel: "Previous page",
        nextAriaLabel: "Next page",
      },
      aria: {
        edit: "Edit {name}",
        deactivate: "Deactivate {name}",
        reactivate: "Reactivate {name}",
      },
    },

    form: {
      accessProfile: "Access profile",
      newTitle: "New user",
      editTitle: "Edit user",
      breadcrumbNew: "Registration",
      breadcrumbEdit: "Edit",
      breadcrumbAriaLabel: "Breadcrumb",
      subtitleUpdate: "Fill in the details to update the user.",
      subtitleCreate: "Fill in the details to register a new user.",
      sections: {
        identification: "Identification & Avatar",
        credentials: "Credentials & Security",
      },
      requiredHint: "* Required fields",
      photo: {
        title: "Profile Photo & Identification",
        description:
          "Photo displayed in the institutional header and in audit records.",
        change: "Change photo",
        remove: "Remove",
        removing: "Removing...",
        initialsHint: "Initials used when there is no photo",
        urlLabel: "Photo (URL)",
        urlPlaceholder: "E.g. https://example.com/photo.png",
        errors: {
          invalidFormat: "Invalid image format. Use JPEG, PNG or WebP.",
          tooLarge: "File too large. Maximum size: 2MB.",
          updated: "Photo updated successfully.",
          uploadFailed: "Error while uploading the photo.",
          removed: "Photo removed successfully.",
          removeFailed: "Error while removing the photo.",
          pendingRemoved: "Selected photo removed.",
        },
      },
      fields: {
        name: "Full name",
        namePlaceholder: "E.g. Maria Silva Santos",
        email: "Professional email",
        emailPlaceholder: "E.g. maria.santos{'@'}facility.com",
        phone: "Phone / WhatsApp",
        phoneModal: "Phone",
        phonePlaceholder: "(00) 00000-0000",
        password: "Password",
        passwordPlaceholder: "At least 8 characters",
        passwordNewPlaceholder: "At least 8 characters",
        passwordConfirmPlaceholder: "Repeat the password",
        passwordKeepHint: "(leave blank to keep)",
        passwordConfirmation: "Confirm password",
        status: "Status",
      },
      roleDescriptions: {
        nutritionist: "Access to nutritional assessment, meals and hydration.",
        kitchen: "Access to kitchen production and information.",
        admin: "Full access to reports, users, settings and audit.",
        nurse: "Clinical management, triage, prescriptions and vital signs.",
        caregiver: "Routine records, dose administration and SOS alerts.",
        familiar: "Restricted view of the diary and progress of their resident.",
        head_nurse: "Nursing access plus management of emergency contacts and the on-call list.",
        doctor: "View emergency contacts and the on-call list.",
      },
      password: {
        show: "Show password",
        hide: "Hide password",
        confirmPassword: "Confirm password",
        mismatch: "Passwords do not match",
        confirmRequired: "Repeat the password to confirm it.",
        sessionsEnd: "When you save, this person will be signed out of all devices.",
        ownSessionsEnd: "When you save, your other sessions will be ended.",
      },
      actions: {
        save: "Save",
        saving: "Saving...",
        cancel: "Cancel",
      },
    },

    status: {
      active: "Active",
      inactive: "Inactive",
    },

    invitation: {
      send: "Send an e-mail invitation",
      sendHelp: "The person receives a link to create their own password. The link is valid for 48 hours and works only once.",
      disabledHelp: "E-mail invitations are not enabled in this installation. Enter a temporary password.",
      title: "E-mail invitation",
      expiresAt: "Valid until {date}",
      status: {
        pending: "Invitation queued",
        sent: "Invitation sent",
        send_failed: "Invitation delivery failed",
        expired: "Invitation expired",
        revoked: "Invitation cancelled",
      },
      resend: "Resend invitation",
      revoke: "Cancel invitation",
      sendAria: "Send invitation to {name}",
      saveFirst: "Save the e-mail or status changes before sending the invitation.",
      filter: { label: "Invitation", open: "Awaiting acceptance" },
      queued: "Invitation queued for delivery.",
      resendAria: "Resend invitation to {name}",
      revokeAria: "Cancel invitation of {name}",
      resent: "Invitation resent.",
      revoked: "Invitation cancelled.",
      failed: "Could not update the invitation.",
    },

    confirm: {
      deactivateTitle: "Deactivate user?",
      reactivateTitle: "Reactivate user?",
      deactivateMessage: "The user will no longer be able to access the system.",
      reactivateMessage: "The user will regain access to the system.",
      deactivateAction: "Deactivate",
      reactivateAction: "Reactivate",
    },

    messages: {
      created: "User created successfully.",
      updated: "User updated successfully.",
      deactivated: "User deactivated successfully.",
      reactivated: "User reactivated successfully.",
      statusFailed: "Could not update the user status.",
      saveFailed: "Could not save the user.",
      loadFailed: "Could not load the user details.",
      loadError: "Could not load the users.",
      createdPhotoFailed: "User created, but there was an error while uploading the photo.",
      errors: {
        name: "Name is required.",
        email: "Email is required.",
        emailInvalid: "Invalid email.",
        password: "Password is required.",
        role: "Role is required.",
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
