export const ptBR = {
  title: "Residentes",
  summary:
    "Lista e busca de residentes, cadastro e edição, a ficha com suas abas, alergias, histórico de saúde, sinais vitais, peso e evoluções de enfermagem.",
  topics: {
    list: {
      title: "Buscar e filtrar a lista de residentes",
      imageAlt:
        "Tela Listagem de Residentes no computador, com o campo de busca, o botão Filtros, o botão Adicionar Residente e os cartões com Ficha e lápis.",
      steps: [
        "No computador, clique em “Residentes” no menu lateral. No celular, toque em “Residentes” na barra de baixo.",
        "Para buscar, digite o nome no campo “Buscar residente...”. Em celular e tablet, toque antes na lupa no topo.",
        "Para filtrar, clique em “Filtros”. Escolha em “Aniversariantes”, “Status do Cadastro” ou “Condição Clínica”.",
        "Para limpar os filtros, clique em “Limpar filtros”. Esse botão aparece quando algum filtro está marcado.",
        "Para abrir o prontuário, clique em “Ficha” no cartão do residente.",
        "Use “Anterior” e “Próxima” para ver outras páginas, quando houver mais de uma.",
      ],
      tip: "Por padrão, a lista mostra residentes de todos os status. Para ver só os ativos, escolha “Ativo” em “Status do Cadastro”. Em “Aniversariantes”, a opção “Hoje (24 horas)” mostra quem faz aniversário hoje.",
    },
    register: {
      title: "Cadastrar ou editar um residente",
      steps: [
        "Para cadastrar, clique em “Adicionar Residente” na lista. Para editar, clique no lápis no cartão do residente ou em “Editar Perfil Completo” na ficha.",
        "Preencha “Nome”, “Data de nascimento”, “Data de admissão” e “Status do Cadastro”. Esses campos são obrigatórios.",
        "Se souber, preencha “CPF”, “Quarto”, “Ala” e “Condição/Alerta Clínico”.",
        "Em “Contatos de Emergência”, preencha “Contato de emergência - Nome” e “Contato de emergência - Telefone”.",
        "Para pôr ou trocar a foto, clique em “Upload” ou em “Alterar”, ao lado da foto.",
        "Clique em “Salvar”. Ao terminar, a lista volta a aparecer.",
      ],
      tip: "Ao cadastrar, o status começa como “Ativo”. Ao escolher “Alta / Demitido”, “Transferido” ou “Óbito”, informe a “Data e hora da saída”: ao salvar, as prescrições são encerradas e as doses a partir da saída são canceladas. Se o residente voltar, cadastre prescrições novas. A foto deve ser JPEG, PNG ou WebP, de até 5 MB.",
    },
    page: {
      title: "Abrir a ficha do residente",
      imageAlt:
        "Ficha do residente no computador, com o cabeçalho com nome, quarto, ala e alergias, o botão Editar Perfil Completo, o link Ver evolução e as abas.",
      steps: [
        "Na lista, clique em “Ficha” no cartão do residente.",
        "Para ver outra parte do prontuário, escolha uma das abas: “Geral”, “Alergias”, “Histórico de Saúde”, “Evoluções de Enfermagem” ou “Medicamentos”.",
        "Para ver a evolução do residente em um período, clique em “Ver evolução”, acima das abas.",
        "Para voltar à lista, clique em “Voltar para Residentes”.",
      ],
      tip: "Na aba “Geral”, você vê os diagnósticos, as alergias, os últimos sinais vitais, o peso e o contato de emergência. Cuidadores podem ver as alergias e o histórico de saúde, mas não cadastrá-los. O botão “Editar Perfil Completo” aparece só para administradores e enfermeiros.",
    },
    allergies: {
      title: "Registrar ou remover uma alergia",
      steps: [
        "Abra a ficha do residente e escolha a aba “Alergias”.",
        "Clique em “Adicionar alergia”.",
        "Em “Nome da Alergia”, digite o nome. O campo sugere as alergias já cadastradas.",
        "Escolha o “Nível de Gravidade”: “Leve”, “Moderada” ou “Grave”. Se souber, preencha “Data de Identificação” e “Descrição da Reação”.",
        "Clique em “Salvar”.",
        "Para remover uma alergia, clique em “Remover” nela e confirme.",
      ],
      tip: "As alergias cadastradas aparecem também no cabeçalho da ficha.",
    },
    health: {
      title: "Registrar ou corrigir o histórico de saúde",
      steps: [
        "Abra a ficha do residente e escolha a aba “Histórico de Saúde”.",
        "Clique em “Adicionar registro”.",
        "Escolha a “Categoria / Tipo de Registro” e o “Status / Gravidade”.",
        "Preencha o “Título do Registro / Diagnóstico”. Se souber, preencha “Data do Evento / Diagnóstico”, “Profissional / Especialista Responsável” e “Observações Clínicas e Detalhes”.",
        "Clique em “Salvar Registro”.",
        "Para corrigir ou excluir um registro, clique no lápis ou na lixeira dele. Para excluir, confirme.",
      ],
      tip: "Os registros aparecem agrupados em “Diagnósticos”, “Cirurgias e Internações”, “Exames” e “Outros registros”.",
    },
    vitals: {
      title: "Registrar sinais vitais",
      steps: [
        "Abra a ficha do residente e escolha a aba “Evoluções de Enfermagem”.",
        "Clique em “Nova evolução”.",
        "Confira a “Data e Hora da Evolução” e o “Turno”.",
        "Em “Sinais Vitais Aferidos”, preencha os valores medidos. Deixe em branco os que não foram medidos.",
        "Se quiser, escolha o “Estado geral” e o “Nível de Consciência / Humor”.",
        "Clique em “Salvar Evolução”.",
      ],
      tip: "Para salvar, preencha pelo menos um sinal vital, o estado geral, o nível de consciência ou a descrição da evolução. Confira antes de salvar: depois, só administradores e enfermeiros podem corrigir a evolução.",
    },
    weight: {
      title: "Registrar o peso",
      steps: [
        "Abra a ficha do residente. Na aba “Geral”, no cartão “Peso”, clique em “Registrar peso”.",
        "Preencha “Data e hora”, “Peso (kg)”, entre 20 e 250, e “Altura (cm)”, entre 100 e 220.",
        "Se o peso não foi medido em balança, marque “Peso estimado (sem balança)”.",
        "Se aparecer um aviso de diferença em relação ao último registro, marque “Confirmo que conferi o peso.”",
        "Clique em “Salvar”.",
      ],
      tip: "Para ver as pesagens anteriores, clique em “Ver histórico”. Só administradores e enfermeiros podem marcar uma pesagem como erro (“Marcar como erro”) ou corrigi-la (“Corrigir”).",
    },
    daily: {
      title: "Registrar as evoluções do dia",
      imageAlt:
        "Tela Evolução Diária no celular, com os contadores de pendentes e concluídos, os filtros e os cartões com o botão Registrar evolução.",
      steps: [
        "No computador, clique em “Evoluções” no menu lateral. No celular, toque em “Evoluções” na barra de baixo.",
        "Para encontrar um residente, digite o nome ou o quarto em “Buscar por nome ou quarto”.",
        "Para ver só quem ainda não tem evolução hoje, escolha “Pendentes”. Para ver todos, escolha “Todos”.",
        "No cartão do residente, clique em “Registrar evolução”. Se ele já tem evolução hoje, clique em “Complementar observação”.",
        "Preencha “Sinais vitais”, “Avaliação”, “Turno” e “Descrição”, o que for necessário.",
        "Clique em “Salvar evolução”.",
      ],
      tip: "A lista mostra só residentes com status “Ativo”. À meia-noite, a lista recomeça com todos pendentes.",
    },
  },
};

export const en: typeof ptBR = {
  title: "Residents",
  summary:
    "Residents list and search, registration and editing, the resident record with its tabs, allergies, health history, vital signs, weight and nursing notes.",
  topics: {
    list: {
      title: "Search and filter the residents list",
      imageAlt:
        "Residents list screen on a computer, with the search field, the Filters button, the Add resident button and the cards with Record and the pencil.",
      steps: [
        "On a computer, click “Residents” in the side menu. On a phone, tap “Residents” in the bottom bar.",
        "To search, type the name in the “Search resident…” field. On a phone and a tablet, first tap the magnifying glass at the top.",
        "To filter, click “Filters”. Choose under “Birthdays”, “Registration status” or “Clinical condition”.",
        "To clear the filters, click “Clear filters”. This button appears when a filter is selected.",
        "To open the record, click “Record” on the resident's card.",
        "Use “Previous” and “Next” to see other pages, when there is more than one.",
      ],
      tip: "By default, the list shows residents of every status. To see only active ones, choose “Active” under “Registration status”. Under “Birthdays”, “Today (24 hours)” shows who has a birthday today.",
    },
    register: {
      title: "Register or edit a resident",
      steps: [
        "To register, click “Add resident” in the list. To edit, click the pencil on the resident's card or “Edit full profile” on the record.",
        "Fill in “Name”, “Date of birth”, “Admission date” and “Registration status”. These fields are required.",
        "If you know them, fill in “CPF”, “Room”, “Wing” and “Clinical condition / alert”.",
        "Under “Emergency contacts”, fill in “Emergency contact - Name” and “Emergency contact - Phone”.",
        "To add or change the photo, click “Upload” or “Change” next to the photo.",
        "Click “Save”. When you finish, the list opens again.",
      ],
      tip: "When registering, the status starts as “Active”. When you choose “Discharged”, “Transferred” or “Deceased”, fill in the “Exit date and time”: when you save, the prescriptions are closed and the doses from the exit on are cancelled. If the resident returns, register new prescriptions. The photo must be JPEG, PNG or WebP, up to 5 MB.",
    },
    page: {
      title: "Open the resident record",
      imageAlt:
        "Resident record on a computer, with the header showing the name, room, wing and allergies, the Edit full profile button, the View evolution link and the tabs.",
      steps: [
        "In the list, click “Record” on the resident's card.",
        "To see another part of the record, choose one of the tabs: “Overview”, “Allergies”, “Health history”, “Nursing notes” or “Medications”.",
        "To see the resident's evolution over a period, click “View evolution”, above the tabs.",
        "To go back to the list, click “Back to residents”.",
      ],
      tip: "In the “Overview” tab, you see the main diagnoses, the allergies, the latest vital signs, the weight and the emergency contact. Caregivers can see the allergies and the health history, but cannot add them. “Edit full profile” appears only for administrators and nurses.",
    },
    allergies: {
      title: "Add or remove an allergy",
      steps: [
        "Open the resident's record and choose the “Allergies” tab.",
        "Click “Add allergy”.",
        "In “Allergy name”, type the name. The field suggests the allergies already registered.",
        "Choose the “Severity level”: “Mild”, “Moderate” or “Severe”. If you know them, fill in “Identification date” and “Reaction description”.",
        "Click “Save”.",
        "To remove an allergy, click “Remove” on it and confirm.",
      ],
      tip: "The registered allergies also appear in the header of the record.",
    },
    health: {
      title: "Add or correct the health history",
      steps: [
        "Open the resident's record and choose the “Health history” tab.",
        "Click “Add record”.",
        "Choose the “Category / record type” and the “Status / severity”.",
        "Fill in the “Record title / diagnosis”. If you know them, fill in “Event / diagnosis date”, “Responsible professional / specialist” and “Clinical notes and details”.",
        "Click “Save record”.",
        "To correct or delete a record, click the pencil or the trash can on it. To delete, confirm.",
      ],
      tip: "Records are grouped as “Diagnoses”, “Surgeries and hospitalizations”, “Exams” and “Other records”.",
    },
    vitals: {
      title: "Record vital signs",
      steps: [
        "Open the resident's record and choose the “Nursing notes” tab.",
        "Click “New note”.",
        "Check the “Note date and time” and the “Shift”.",
        "Under “Recorded vital signs”, fill in the measured values. Leave empty the ones that were not measured.",
        "If you want, choose the “General condition” and the “Level of consciousness / mood”.",
        "Click “Save note”.",
      ],
      tip: "To save, fill in at least one vital sign, the general condition, the level of consciousness or the description. Check before saving: afterwards, only administrators and nurses can correct the note.",
    },
    weight: {
      title: "Record the weight",
      steps: [
        "Open the resident's record. In the “Overview” tab, in the “Weight” card, click “Record weight”.",
        "Fill in “Date and time”, “Weight (kg)”, between 20 and 250, and “Height (cm)”, between 100 and 220.",
        "If the weight was not measured on a scale, check “Estimated weight (without a scale)”.",
        "If a warning about a difference from the last measurement appears, check “I confirm that I checked the weight.”",
        "Click “Save”.",
      ],
      tip: "To see the earlier weights, click “View history”. Only administrators and nurses can mark a weight as an error (“Mark as entered in error”) or correct it (“Correct”).",
    },
    daily: {
      title: "Record the day's evolutions",
      imageAlt:
        "Daily Evolution screen on a phone, with the pending and completed counters, the filters and the cards with the Record evolution button.",
      steps: [
        "On a computer, click “Evolutions” in the side menu. On a phone, tap “Evolutions” in the bottom bar.",
        "To find a resident, type the name or the room in “Search by name or room”.",
        "To see only those without an evolution today, choose “Pending”. To see everyone, choose “All”.",
        "On the resident's card, click “Record evolution”. If the resident already has an evolution today, click “Add observation”.",
        "Fill in “Vital signs”, “Assessment”, “Shift” and “Description”, as needed.",
        "Click “Save evolution”.",
      ],
      tip: "The list shows only residents with the “Active” status. At midnight, the list starts again with everyone pending.",
    },
  },
};
