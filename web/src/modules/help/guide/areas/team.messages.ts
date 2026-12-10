export const ptBR = {
  title: "Equipe e instituição",
  summary: "Cadastro de funcionários e de usuários, troca de senha de outra pessoa, escala semanal, alas e instituições.",
  topics: {
    difference: {
      title: "Funcionário ou usuário: qual cadastrar",
      steps: [
        "Use a tela “Funcionários” para a ficha de quem trabalha na instituição, com nome, CPF, cargo e ala.",
        "Use a tela “Usuários” para quem entra no sistema e precisa de senha e de um perfil de acesso, como um médico de fora da equipe ou um familiar.",
        "Quando a pessoa é da equipe e também entra no sistema, crie o acesso na própria ficha de funcionário, em vez de cadastrar um usuário separado.",
      ],
      tip: "Cargo e perfil de acesso são coisas diferentes. O cargo mostra a função na instituição. O perfil de acesso define o que a pessoa pode fazer no sistema, e um não muda o outro automaticamente.",
    },
    employees: {
      title: "Cadastrar um funcionário",
      imageAlt: "Tela Funcionários no computador, com o botão Novo Funcionário, o campo de busca e a lista com cargo e status de cada pessoa.",
      steps: [
        "No computador, abra “Cadastros” no menu lateral e depois “Funcionários”. No celular, toque em “Mais”, “Administração”, “Cadastros” e “Funcionários”. Depois clique em “Novo Funcionário”.",
        "Em “Dados Pessoais”, preencha “Nome Completo”, “E-mail Institucional”, “CPF” e “Data de Nascimento”. O telefone é opcional.",
        "Em “Dados Profissionais & Lotação”, escolha o “Cargo / Função”. Se quiser, escolha a “Ala / Posto de Atendimento Principal” e preencha o “Registro Profissional / CBO”.",
        "Se aparecer o campo “Unidade”, escolha a instituição.",
        "Para dar acesso ao sistema, ative “Criar acesso” na seção “Acesso ao Sistema”, escolha o “Perfil de acesso” e digite a “Senha”, com pelo menos 8 caracteres. Se a instalação usa convite por e-mail, você pode marcar “Enviar convite por e-mail” em vez de digitar a senha.",
        "Clique em “Cadastrar Funcionário”.",
      ],
      tip: "O acesso ao sistema é opcional, e o login é o e-mail cadastrado. Se já existir um usuário com esse e-mail, aparece a janela “Vincular usuário”: clique em “Continuar” para ligar os dois cadastros. A senha do usuário não muda, e nenhum convite é enviado.",
    },
    users: {
      title: "Cadastrar e manter usuários",
      imageAlt: "Tela Usuários no computador, com o botão Novo usuário, o campo de busca e a lista com função e status de cada pessoa.",
      steps: [
        "No computador, abra “Cadastros” no menu lateral e depois “Usuários”. No celular, toque em “Mais”, “Administração”, “Cadastros” e “Usuários”.",
        "Para encontrar alguém, digite o nome ou o e-mail em “Buscar por nome ou email...”. Para filtrar, clique em “Filtros” e escolha “Status” ou “Função”.",
        "Para cadastrar, clique em “Novo usuário”, preencha “Nome Completo”, “E-mail Profissional”, “Senha” e “Confirmar senha”, e escolha o “Perfil de acesso”. Depois clique em “Salvar”.",
        "Se a instalação usa convite por e-mail, marque “Enviar convite por e-mail” em vez de digitar a senha: a pessoa recebe um link, válido por 48 horas, para criar a própria senha. A lista mostra se o convite foi enviado, falhou ou venceu; use “Reenviar convite” ou “Cancelar convite” na linha da pessoa. Em “Filtros”, “Pendentes de aceite” mostra quem ainda não criou a senha pelo convite. Na edição, salve as alterações de e-mail ou status antes de reenviar.",
        "Para corrigir um cadastro, clique no lápis na linha da pessoa, faça a alteração e clique em “Salvar”.",
        "Para desativar, clique no ícone de bloqueio na linha da pessoa e confirme em “Desativar”. Para voltar a ativar, use o ícone de restaurar e confirme em “Reativar”.",
      ],
      tip: "Um usuário desativado deixa de acessar o sistema. O cadastro continua na lista, com o status “Inativo”.",
    },
    changePassword: {
      title: "Trocar a senha de outra pessoa",
      steps: [
        "Para um usuário, abra “Usuários”, clique no lápis da pessoa, digite a nova senha em “Senha (deixe em branco para manter)” e repita em “Confirmar senha”.",
        "Para um funcionário com acesso, abra a ficha em “Funcionários” e clique no lápis. Depois clique em “Redefinir senha”, digite a “Nova senha” e a “Confirmar nova senha” e clique em “Salvar nova senha”.",
        "Para a troca valer, clique em “Salvar” no fim da tela. Na ficha de funcionário, o botão se chama “Salvar Alterações”.",
      ],
      tip: "Ao redefinir a senha de outra pessoa, todas as sessões dela são encerradas. A nova senha é provisória, vale por 72 horas e precisa ser trocada no primeiro acesso.",
    },
    schedule: {
      title: "Ver e montar a escala semanal",
      imageAlt: "Tela Escalas de um profissional, com o ciclo da escala, a carga horária e a matriz de horários da semana.",
      steps: [
        "No computador, clique em “Escalas” no menu lateral. No celular, toque em “Mais” e depois em “Escalas”.",
        "Busque o profissional em “Buscar por nome ou cargo...” e clique em “Abrir escala” no cartão dele.",
        "Em “Ciclo da escala”, escolha “1 semana (5x2, 6x1…)” ou “2 semanas (12x36)”. Com duas semanas, informe a data de “Início da Semana A” e use as abas “Semana A” e “Semana B”.",
        "Na “Matriz de horários semanais”, ligue ou desligue um dia com o interruptor dele. Use “+ Trabalho” ou “+ Pausa” para incluir uma faixa, escolha o “Tipo da faixa” e preencha “Entrada” e “Saída”.",
        "Clique em “Salvar escala”. O botão só fica ativo quando há alterações.",
        "Para repetir um dia, use “Copiar dia…”. Para copiar a escala inteira para outro profissional, use “Replicar para outros profissionais”, depois de salvar. Essa cópia substitui a escala atual dele.",
      ],
      tip: "A carga horária aparece no topo da tela. Com o ciclo de 2 semanas, ela mostra o total de cada semana e a média.",
    },
    wings: {
      title: "Cadastrar e corrigir alas e postos",
      imageAlt: "Tela Alas, com o botão Nova ala e a lista de alas e postos de atendimento, com tipo, andar e status.",
      steps: [
        "No computador, abra “Cadastros” no menu lateral e depois “Alas”. No celular, toque em “Mais”, “Administração”, “Cadastros” e “Alas”.",
        "Para cadastrar, clique em “Nova ala”. Para corrigir, clique no lápis na linha da ala.",
        "Preencha “Nome” e escolha o “Tipo”: “Ala” ou “Posto de atendimento”. Se quiser, preencha “Andar” e “Descrição”.",
        "Clique em “Salvar”.",
      ],
      tip: "Uma ala cadastrada aparece na ficha do funcionário, no campo “Ala / Posto de Atendimento Principal”.",
    },
    deactivateWing: {
      title: "Desativar uma ala",
      steps: [
        "Abra “Alas” no menu “Cadastros”.",
        "Clique no ícone de bloqueio na linha da ala e confirme em “Desativar”.",
        "Para usar a ala de novo, clique no lápis, escolha “Ativa” em “Status” e clique em “Salvar”.",
      ],
      tip: "A ala desativada continua cadastrada e os vínculos já existentes são mantidos. Ela deixa de ser oferecida para novos vínculos.",
    },
    facilities: {
      title: "Cadastrar e editar instituições",
      steps: [
        "No computador, clique em “Instituição” no menu lateral. No celular, toque em “Mais”, depois em “Administração” e em “Instituição”.",
        "Para cadastrar, clique em “Nova instituição”. Preencha “Nome”, que é obrigatório, e os campos das seções “Dados da Instituição”, “Localização e Endereço”, “Contato e Comunicação” e “Capacidade e Operação”.",
        "Para alterar, no computador clique em “Ações da unidade” na linha da instituição e escolha “Editar”. No celular, use o botão “Editar” no cartão.",
        "Para vincular uma ala, abra uma instituição já cadastrada, digite em “Buscar ala para vincular” e escolha a ala. Uma ala em uso por residentes ou funcionários não mostra o botão “Desvincular”.",
        "Clique em “Salvar” no fim do formulário.",
        "Para fechar, use “Fechar instituição” no menu “Ações da unidade” ou no cartão. Confira a lista e confirme em “Fechar definitivamente”.",
      ],
      tip: "O endereço cadastrado é usado no painel SOS e nas emergências. Enquanto a instituição estiver aberta, todos os dados podem ser corrigidos, inclusive o CNPJ. Uma instituição “Em uso” tem residentes, funcionários ou usuários ativos e não pode ser fechada. O fechamento é definitivo: a instituição sai da lista, não pode mais ser editada nem reaberta, e o CNPJ dela não pode ser usado em outro cadastro. Os registros e o histórico ficam guardados. As evoluções de enfermagem de uma instituição fechada podem ser consultadas no relatório “Evoluções de Enfermagem”, por um administrador com a permissão de consultar o histórico de instituições fechadas.",
    },
  },
};

export const en: typeof ptBR = {
  title: "Team and facility",
  summary: "Staff and user records, changing another person's password, weekly schedules, wings and facilities.",
  topics: {
    difference: {
      title: "Employee or user: which one to register",
      steps: [
        "Use the “Employees” screen for the record of anyone who works at the facility, with name, CPF, position and wing.",
        "Use the “Users” screen for people who sign in to the system and need a password and an access profile, such as a doctor from outside the team or a family member.",
        "When the person is on the team and also signs in, create the access in their employee record, instead of a separate user.",
      ],
      tip: "Position and access profile are different things. The position shows the role at the facility. The access profile sets what the person can do in the system, and one does not change the other automatically.",
    },
    employees: {
      title: "Register an employee",
      imageAlt: "Employees screen on a computer, with the New employee button, the search field and the list with the position and status of each person.",
      steps: [
        "On a computer, open “Records” in the side menu and then “Staff”. On a phone, tap “More”, “Administration”, “Records” and “Staff”. Then click “New employee”.",
        "In “Personal data”, fill in “Full name”, “Institutional email”, “CPF” and “Date of birth”. The phone is optional.",
        "In “Professional data & assignment”, choose “Position / Role”. If you want, choose “Main wing / care station” and fill in “Professional registry / CBO”.",
        "If the “Facility” field appears, choose the facility.",
        "To give system access, turn on “Create access” in the “System access” section, choose the “Access profile” and type the “Password”, with at least 8 characters. If the installation uses e-mail invitations, you can check “Send an e-mail invitation” instead of typing the password.",
        "Click “Register employee”.",
      ],
      tip: "System access is optional, and the login is the registered email. If a user with that email already exists, the “Link user” window appears: click “Continue” to connect the two records. The user's password does not change, and no invitation is sent.",
    },
    users: {
      title: "Register and maintain users",
      imageAlt: "Users screen on a computer, with the New user button, the search field and the list with the role and status of each person.",
      steps: [
        "On a computer, open “Records” in the side menu and then “Users”. On a phone, tap “More”, “Administration”, “Records” and “Users”.",
        "To find someone, type their name or email in “Search by name or email...”. To filter, click “Filters” and choose “Status” or “Role”.",
        "To register, click “New user”, fill in “Full name”, “Professional email”, “Password” and “Confirm password”, and choose the “Access profile”. Then click “Save”.",
        "If the installation uses e-mail invitations, check “Send an e-mail invitation” instead of typing the password: the person receives a link, valid for 48 hours, to create their own password. The list shows whether the invitation was sent, failed or expired; use “Resend invitation” or “Cancel invitation” on the person's row. Under “Filters”, “Awaiting acceptance” shows who has not created a password from the invitation yet. When editing, save e-mail or status changes before resending.",
        "To correct a record, click the pencil on the person's row, make the change and click “Save”.",
        "To deactivate, click the block icon on the person's row and confirm with “Deactivate”. To reactivate, use the restore icon and confirm with “Reactivate”.",
      ],
      tip: "A deactivated user can no longer access the system. The record stays in the list, with the status “Inactive”.",
    },
    changePassword: {
      title: "Change another person's password",
      steps: [
        "For a user, open “Users”, click the pencil on the person's row, type the new password in “Password (leave blank to keep)” and repeat it in “Confirm password”.",
        "For an employee with access, open their record in “Employees” and click the pencil. Then click “Reset password”, type the “New password” and the “Confirm new password” and click “Save new password”.",
        "For the change to take effect, click “Save” at the end of the screen. On the employee record, the button is called “Save changes”.",
      ],
      tip: "Resetting another person's password signs them out of all devices. The temporary password is valid for 72 hours and must be changed at first sign-in.",
    },
    schedule: {
      title: "View and build the weekly schedule",
      imageAlt: "Schedule screen for a staff member, with the schedule cycle, the workload and the weekly time matrix.",
      steps: [
        "On a computer, click “Shift schedules” in the side menu. On a phone, tap “More” and then “Shift schedules”.",
        "Search for the staff member in “Search by name or position...” and click “Open schedule” on their card.",
        "Under “Schedule cycle”, choose “1 week (5x2, 6x1…)” or “2 weeks (12x36)”. With two weeks, enter the date in “Week A starts on” and use the “Week A” and “Week B” tabs.",
        "In the “Weekly time matrix”, turn a day on or off with the switch on that day. Use “+ Work” or “+ Break” to add a block, choose the “Block type” and fill in “Start” and “End”.",
        "Click “Save schedule”. The button is only active when there are changes.",
        "To repeat one day, use “Copy day…”. To copy the whole schedule to another staff member, use “Replicate to other staff” after saving. This replaces that person's current schedule.",
      ],
      tip: "The workload appears at the top of the screen. With the 2-week cycle, it shows the total for each week and the average.",
    },
    wings: {
      title: "Register and correct wings and stations",
      imageAlt: "Wings screen, with the New wing button and the list of wings and care stations, with type, floor and status.",
      steps: [
        "On a computer, open “Records” in the side menu and then “Wings”. On a phone, tap “More”, “Administration”, “Records” and “Wings”.",
        "To register, click “New wing”. To correct, click the pencil on the wing's row.",
        "Fill in “Name” and choose the “Type”: “Wing” or “Care station”. If you want, fill in “Floor” and “Description”.",
        "Click “Save”.",
      ],
      tip: "A registered wing can be chosen in the “Main wing / care station” field of an employee record.",
    },
    deactivateWing: {
      title: "Deactivate a wing",
      steps: [
        "Open “Wings” in the “Records” menu.",
        "Click the block icon on the wing's row and confirm with “Deactivate”.",
        "To use the wing again, click the pencil, choose “Active” in “Status” and click “Save”.",
      ],
      tip: "A deactivated wing stays registered and existing links are kept. It is no longer offered for new links.",
    },
    facilities: {
      title: "Register and edit facilities",
      steps: [
        "On a computer, click “Facility” in the side menu. On a phone, tap “More”, then “Administration” and then “Facility”.",
        "To register, click “New facility”. Fill in “Name”, which is required, and the fields in the sections “Institution details”, “Location and address”, “Contact and communication” and “Capacity and operations”.",
        "To change a facility, on a computer click “Facility actions” on its row and choose “Edit”. On a phone, use the “Edit” button on its card.",
        "To link a wing, open a facility that is already registered, type in “Search for a wing to link” and choose the wing. A wing in use by residents or employees does not show the “Unlink” button.",
        "Click “Save facility” at the end of the form.",
        "To close it, use “Close facility” in the “Facility actions” menu or on the card. Review the list and confirm with “Close permanently”.",
      ],
      tip: "The registered address is used in the SOS panel and in emergencies. While the facility is open, all its data can be corrected, including the CNPJ. A facility “In use” has active residents, employees or users and cannot be closed. Closing is permanent: the facility leaves the list, can no longer be edited or reopened, and its CNPJ cannot be used by another record. Its records and history are kept. The nursing evolutions of a closed facility can be viewed in the “Nursing Evolutions” report, by an administrator with the permission to view the history of closed facilities.",
    },
  },
};
