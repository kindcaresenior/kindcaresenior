export const ptBR = {
  title: "Emergência",
  summary: "Reúne os telefones de urgência, o médico de plantão e os contatos da instituição e dos residentes.",
  topics: {
    sos: {
      title: "Acionar ajuda em uma emergência",
      imageAlt: "Tela Emergência no celular, com o médico de plantão, os botões Ligar e WhatsApp e os próximos plantões.",
      steps: [
        "No computador, clique em “EMERGÊNCIA” no menu lateral. No celular, toque em “Mais” e depois em “Emergência”.",
        "Em uma urgência médica, toque em “Ligar” no cartão do SAMU 192. Os botões do Corpo de Bombeiros (193) e da Defesa Civil (199) ficam logo abaixo.",
        "Para falar com o médico de plantão ou com a ambulância cadastrada, use “Ligar” ou, quando disponível, “WhatsApp” no cartão de cada um.",
        "Se pedirem o endereço, leia-o em “Endereço da unidade” ou toque em “Copiar endereço”.",
        "Para avisar a família, vá até “Contatos do residente”, digite pelo menos três letras do nome e escolha o residente.",
      ],
      tip: "O botão “Ligar” abre o telefone do aparelho com o número preenchido. No computador, pode ser preciso discar em outro telefone.",
    },
    contacts: {
      title: "Consultar os contatos de emergência",
      imageAlt: "Tela Contatos de emergência, com o médico de plantão, os filtros e os cartões de contato.",
      steps: [
        "Abra “Contatos de emergência” no menu. No computador, a opção fica em “Cadastros”.",
        "Use os filtros para ver só médicos, ambulâncias, hospitais ou familiares.",
        "Use “Gerais” para os contatos que valem para toda a instituição e “Vinculados a residente” para os de uma pessoa.",
        "Toque em “Ligar” ou, quando disponível, em “WhatsApp” no cartão do contato. Abra “Mais detalhes” para ver as outras informações, quando houver.",
      ],
    },
    manageContacts: {
      title: "Cadastrar ou corrigir um contato",
      steps: [
        "Em “Contatos de emergência”, clique em “Novo contato”.",
        "Escolha o tipo de contato e preencha o nome e o telefone principal. Para médico de plantão, informe também o CRM.",
        "Para um familiar, escolha o residente. Nos outros tipos, deixe sem residente se o contato valer para todos.",
        "Escolha a ordem de acionamento e clique em “Salvar contato”.",
        "Para corrigir ou excluir um contato, use o lápis ou a lixeira no cartão dele.",
      ],
    },
    onCall: {
      title: "Ver quem está de plantão",
      steps: [
        "Em “Contatos de emergência”, abra a aba “Lista de plantão”.",
        "Em “Plantões cadastrados”, veja o médico de cada período. O plantão atual aparece com a marca “Agora”.",
        "Use “De” e “Até” para ver outras datas.",
      ],
      tip: "O aviso “Períodos sem médico” mostra os intervalos sem ninguém de plantão.",
    },
    buildOnCall: {
      title: "Montar a lista de plantão",
      imageAlt: "Tela Lista de plantão, com o formulário Montar lista e os plantões cadastrados.",
      steps: [
        "Cadastre antes os médicos como contatos do tipo “Médico de plantão”.",
        "Na aba “Lista de plantão”, em “Montar lista”, escolha o médico, o início e o fim do período.",
        "Para incluir mais plantões de uma vez, clique em “Adicionar período”.",
        "Clique em “Salvar lista”.",
        "Para corrigir ou excluir um plantão salvo, use o lápis ou a lixeira na linha dele.",
      ],
      tip: "Cada período dura no máximo 7 dias e não pode coincidir com outro.",
    },
  },
};

export const en: typeof ptBR = {
  title: "Emergency",
  summary: "Brings together the emergency numbers, the on-call doctor and the contacts of the facility and of the residents.",
  topics: {
    sos: {
      title: "Get help in an emergency",
      imageAlt: "Emergency screen on a phone, with the on-call doctor, the Call and WhatsApp buttons and the upcoming shifts.",
      steps: [
        "On a computer, click “EMERGENCY” in the side menu. On a phone, tap “More” and then “Emergency”.",
        "In a medical emergency, tap “Call” on the SAMU 192 card. The buttons for the fire department (193) and civil defense (199) are right below it.",
        "To reach the on-call doctor or the registered ambulance, use “Call” or, when available, “WhatsApp” on their card.",
        "If you are asked for the address, read it under “Facility address” or tap “Copy address”.",
        "To tell the family, go to “Resident contacts”, type at least three letters of the name and choose the resident.",
      ],
      tip: "The “Call” button opens the phone app of the device with the number filled in. On a computer, you may need to dial from another phone.",
    },
    contacts: {
      title: "Look up the emergency contacts",
      imageAlt: "Emergency contacts screen, with the on-call doctor, the filters and the contact cards.",
      steps: [
        "Open “Emergency contacts” in the menu. On a computer, it is under “Records”.",
        "Use the filters to see only doctors, ambulances, hospitals or family members.",
        "Use “General” for the contacts that apply to the whole facility and “Linked to a resident” for those of one person.",
        "Tap “Call” or, when available, “WhatsApp” on the contact card. Open “More details” to see the other information, when there is any.",
      ],
    },
    manageContacts: {
      title: "Register or correct a contact",
      steps: [
        "In “Emergency contacts”, click “New contact”.",
        "Choose the contact type and fill in the name and the main phone. For an on-call doctor, also enter the CRM (medical license).",
        "For a family member, choose the resident. For the other types, leave the resident empty if the contact applies to everyone.",
        "Choose the call order and click “Save contact”.",
        "To correct or delete a contact, use the pencil or the trash can on its card.",
      ],
    },
    onCall: {
      title: "See who is on call",
      steps: [
        "In “Emergency contacts”, open the “On-call list” tab.",
        "Under “Registered shifts”, see the doctor of each period. The current shift is marked “Now”.",
        "Use “From” and “To” to see other dates.",
      ],
      tip: "The “Periods without a doctor” notice shows the intervals with nobody on call.",
    },
    buildOnCall: {
      title: "Build the on-call list",
      imageAlt: "On-call list screen, with the Build list form and the registered shifts.",
      steps: [
        "First register the doctors as contacts of the “On-call doctor” type.",
        "In the “On-call list” tab, under “Build list”, choose the doctor, the start and the end of the period.",
        "To add more shifts at once, click “Add period”.",
        "Click “Save list”.",
        "To correct or delete a saved shift, use the pencil or the trash can on its row.",
      ],
      tip: "Each period lasts up to 7 days and cannot overlap another.",
    },
  },
};
