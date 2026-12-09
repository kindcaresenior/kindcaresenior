// Catálogo do módulo Legal (`modules/legal`): Termos de Uso (TASK-754a).
//
// Página pública — sem autenticação. O texto em português é a versão que
// prevalece (cláusula 11.1); a fonte é docs/tasks/assets/TASK-754a-terms-draft.md.
// O nome do produto entra sempre por `@:{'common.brand'}` (TASK-775).
//
// Estrutura dos Termos: `parts[].sections[].clauses[]`. Cada cláusula tem
// `text` e, quando precisa, `items` (lista), `rows` (tabela de papéis) ou
// `link` (rótulo do link para o texto oficial da licença).

const ptBR = {
  legal: {
    homePage: "@:{'common.brand'}, página inicial",
    dashboardPage: "@:{'common.brand'}, painel",
    language: "Idioma",
    signIn: "Entrar",
    backToApp: "Voltar ao sistema",
    draft: "Rascunho",
    draftNotice: "Este texto ainda é um rascunho e pode mudar antes da versão final.",
    revision: "Revisão de {date}",
    terms: {
      title: "Termos de Uso",
      intro: {
        lead: "Estes Termos de Uso descrevem as condições para operar e utilizar o @:{'common.brand'}, software livre de gestão para Instituições de Longa Permanência para Idosos (ILPIs).",
        partsLead: "Eles têm duas partes:",
        parts: [
          "a Parte I é dirigida à instituição que instala e opera o sistema;",
          "a Parte II é dirigida às pessoas que usam o sistema com uma conta criada pela instituição.",
        ],
        version: "O texto mostrado nesta página acompanha a versão do sistema instalada. A data acima identifica a revisão do texto.",
      },
      rolesTable: {
        role: "Papel",
        access: "O que pode fazer hoje",
      },
      parts: [
        {
          title: "Parte I — Para a instituição que opera o sistema",
          sections: [
            {
              title: "1. O que é o @:{'common.brand'}",
              clauses: [
                { text: "1.1. O @:{'common.brand'} é um software livre que ajuda a equipe da ILPI a registrar, organizar e acompanhar informações de residentes e da rotina de cuidado: prontuário, sinais vitais, evoluções de enfermagem, alergias, prescrições, administração e estoque de medicamentos, nutrição e hidratação, escalas da equipe, alas e contatos de emergência." },
                { text: "1.2. O sistema é instalado no servidor da própria instituição, que passa a operá-lo. Neste texto, instituição é a ILPI que opera a instalação." },
                { text: "1.3. O @:{'common.brand'} é uma ferramenta de registro e organização. Ele não substitui o julgamento clínico de médicos, enfermeiros, nutricionistas e demais profissionais, nem a responsabilidade técnica e legal da instituição pelos cuidados prestados." },
                { text: "1.4. O @:{'common.brand'} não é um dispositivo médico: não faz diagnósticos e não indica tratamentos. Toda conduta assistencial é decidida pelos profissionais habilitados e pela instituição." },
              ],
            },
            {
              title: "2. Licença e marca",
              clauses: [
                {
                  text: "2.1. O código-fonte do @:{'common.brand'} é distribuído sob a GNU Affero General Public License, versão 3 ou qualquer versão posterior (AGPL-3.0-or-later). A licença define os direitos de usar, estudar, modificar e redistribuir o código.",
                  link: "Texto oficial da licença",
                },
                { text: "2.2. Quem modificar o sistema e o oferecer a outras pessoas pela rede deve disponibilizar o código-fonte correspondente da versão modificada às pessoas que interagem com ela pela rede, como exige a licença." },
                { text: "2.3. O software é fornecido no estado em que se encontra, sem garantia de qualquer tipo, inclusive de adequação a uma finalidade específica ou de funcionamento ininterrupto, nos termos da licença." },
                { text: "2.4. A licença cobre o código, não a marca. O nome @:{'common.brand'}, o logotipo e a identidade visual não podem ser usados para identificar versões modificadas ou serviços de terceiros, nem para sugerir endosso do projeto, sem autorização expressa." },
              ],
            },
            {
              title: "3. Papéis e acessos",
              clauses: [
                {
                  text: "3.1. O acesso ao sistema é controlado por papéis. Cada pessoa vê e faz apenas o que o seu papel permite. A separação entre instituições segue as regras da cláusula 4.3.",
                  rows: [
                    { role: "Administrador", access: "Configura a instituição, as alas e as contas de usuário; cadastra funcionários; tem acesso aos registros clínicos, aos medicamentos, à nutrição, às escalas, aos contatos de emergência e aos relatórios." },
                    { role: "Enfermeiro", access: "Registra e atualiza prontuário, alergias, prescrições, sinais vitais, evoluções de enfermagem e medicamentos; registra a administração de doses; organiza as escalas da equipe; consulta os contatos de emergência." },
                    { role: "Enfermeiro-chefe", access: "Tudo o que o enfermeiro faz e, além disso, mantém os contatos de emergência e os plantões." },
                    { role: "Cuidador", access: "Consulta o prontuário, as alergias e as prescrições; registra a administração de doses, evoluções (com sinais vitais), refeições e hidratação; consulta a própria escala e os contatos de emergência." },
                    { role: "Nutricionista", access: "Elabora as prescrições nutricionais; acompanha refeições, hidratação e os indicadores de nutrição; consulta dados de residentes necessários à nutrição." },
                    { role: "Cozinha", access: "Acessa a produção de refeições e as restrições alimentares necessárias ao preparo, sem acesso ao prontuário clínico." },
                    { role: "Médico", access: "Por enquanto, consulta os contatos de emergência e os plantões de emergência. O acesso clínico do médico ainda não está disponível." },
                    { role: "Familiar", access: "O papel existe, mas ainda não dá acesso a dados de residentes." },
                  ],
                },
                { text: "3.2. A instituição atribui a cada pessoa o papel compatível com a função e a habilitação profissional dela, dando apenas o acesso necessário (princípio do menor privilégio)." },
                { text: "3.3. Uma instituição encerrada no sistema tem o histórico preservado. Esse histórico só pode ser consultado, no relatório de evoluções de enfermagem, por um administrador que tenha recebido uma permissão específica para isso." },
              ],
            },
            {
              title: "4. Dados pessoais e dados de saúde (LGPD)",
              clauses: [
                { text: "4.1. O sistema trata dados pessoais e dados pessoais sensíveis de saúde, nos termos da Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais — LGPD): identificação dos residentes, histórico de saúde, alergias, medicamentos, prescrições, sinais vitais, evoluções de enfermagem e registros de alimentação e hidratação, além de dados da equipe." },
                {
                  text: "4.2. A instituição é a controladora desses dados. Cabe a ela:",
                  items: [
                    "garantir que todo tratamento tenha base legal válida, conforme os arts. 7º e 11 da LGPD, como a tutela da saúde e o cumprimento de obrigação legal ou regulatória;",
                    "informar os residentes, seus responsáveis e a equipe sobre as finalidades do tratamento e sobre os direitos previstos nos arts. 17 a 22 da LGPD;",
                    "atender aos pedidos dos titulares, respeitados os prazos legais de guarda de prontuários e registros sanitários;",
                    "indicar o encarregado pelo tratamento de dados pessoais, quando a lei exigir.",
                  ],
                },
                {
                  text: "4.3. O sistema separa os dados de cada instituição:",
                  items: [
                    "dados de residentes e registros clínicos: cada pessoa acessa apenas os da própria instituição. A única exceção é a consulta ao histórico de instituições encerradas descrita na cláusula 3.3;",
                    "cadastros de usuários e funcionários: o administrador pode escolher a instituição ao listar, cadastrar e alterar esses cadastros, para organizar a equipe entre as unidades;",
                    "alas: o administrador pode listar e criar alas de outra instituição; consultar uma ala, alterá-la ou excluí-la só é possível na própria instituição;",
                    "os demais papéis trabalham apenas na própria instituição.",
                  ],
                },
              ],
            },
            {
              title: "5. Segurança e auditoria",
              clauses: [
                {
                  text: "5.1. O sistema oferece, entre outros, os seguintes recursos de segurança:",
                  items: [
                    "acesso com e-mail e senha, com sessões que expiram após um período sem uso ou um prazo máximo;",
                    "verificação do papel da pessoa em cada operação;",
                    "registro de auditoria em operações específicas com dados de saúde, como consultas e alterações de prontuário, alergias, evoluções de enfermagem e medicamentos, com quem fez, data e hora;",
                    "separação dos dados por instituição;",
                    "validação dos dados informados.",
                  ],
                },
                { text: "5.2. A instituição é responsável pela segurança do ambiente onde o sistema funciona: servidor, banco de dados, rede, certificado de segurança (HTTPS), controle de acesso físico e lógico, atualizações e backups regulares e testados." },
                { text: "5.3. Em caso de incidente de segurança que possa causar risco ou dano relevante aos titulares, a instituição, como controladora, adota as medidas de contenção e faz as comunicações devidas à Autoridade Nacional de Proteção de Dados (ANPD) e às pessoas afetadas, nos termos da LGPD." },
              ],
            },
            {
              title: "6. Responsabilidades da instituição",
              clauses: [
                { text: "6.1. A instituição responde pelo conteúdo registrado no sistema, pela veracidade e atualização das informações e pela conformidade dos registros com as normas técnicas e éticas de cada profissão." },
                {
                  text: "6.2. A instituição deve garantir, entre outras coisas, que:",
                  items: [
                    "a administração de cada dose seja registrada por quem a realizou, no momento em que foi feita;",
                    "as evoluções, os sinais vitais e os registros de alimentação e hidratação reflitam o estado real do residente;",
                    "as prescrições, os contatos de emergência e as escalas sejam mantidos atualizados;",
                    "os alertas do sistema, como doses atrasadas e estoque baixo, sejam acompanhados pela equipe.",
                  ],
                },
                { text: "6.3. O acionamento de contatos de emergência pelo sistema usa o telefone ou os aplicativos de mensagem do próprio dispositivo. Ele depende de sinal, de conexão e da ação de quem está no local." },
                { text: "6.4. A instituição apresenta estes Termos às pessoas a quem dá acesso ao sistema e pode completá-los com regras internas próprias, desde que compatíveis com eles." },
              ],
            },
            {
              title: "7. Limitação de responsabilidade",
              clauses: [
                { text: "7.1. Na medida permitida pela lei e pela licença, os autores e colaboradores do @:{'common.brand'} não respondem por danos decorrentes do uso ou da impossibilidade de uso do sistema, incluindo perda de dados por falta de backup, falhas de infraestrutura ou de conexão, erros de registro ou decisões clínicas tomadas pela equipe." },
                { text: "7.2. O funcionamento do sistema depende de fatores fora do software, como servidor, rede, energia elétrica e manutenção do ambiente, que são responsabilidade da instituição." },
                { text: "7.3. Serviços de instalação, suporte ou manutenção, quando contratados, são regidos por contrato próprio entre as partes, e não por estes Termos." },
              ],
            },
          ],
        },
        {
          title: "Parte II — Para quem usa o sistema",
          sections: [
            {
              title: "8. Sua conta",
              clauses: [
                { text: "8.1. A sua conta é criada pela instituição. Ela é pessoal e intransferível." },
                { text: "8.2. Não compartilhe sua senha com ninguém, nem com colegas da mesma equipe. O que for registrado com a sua conta fica em seu nome. Nas operações auditadas (cláusula 5.1), o que você consulta ou altera também entra no registro de auditoria." },
                { text: "8.3. Se perceber uso indevido da sua conta, troque a senha e avise a instituição imediatamente. Em Configurações, você pode ver os dispositivos conectados à sua conta e encerrar sessões." },
                { text: "8.4. A instituição pode desativar ou excluir a sua conta. Em ambos os casos, os registros feitos com ela e o registro de auditoria são preservados, para rastreabilidade clínica e legal." },
              ],
            },
            {
              title: "9. Uso adequado",
              clauses: [
                { text: "9.1. Use o sistema apenas para as atividades da sua função na instituição e acesse somente as informações necessárias para elas." },
                { text: "9.2. Registre as informações com exatidão e no momento em que acontecem. Você responde, nos limites da sua profissão, pelo que registra." },
                { text: "9.3. Mantenha sigilo sobre os dados de residentes, familiares e colegas, inclusive depois de deixar a instituição." },
                { text: "9.4. Siga também as regras internas da instituição sobre o uso do sistema." },
              ],
            },
          ],
        },
        {
          title: "Disposições finais",
          sections: [
            {
              title: "10. Revisões destes Termos",
              clauses: [
                { text: "10.1. Estes Termos podem ser revisados em novas versões do sistema, para acompanhar mudanças de funcionamento ou da legislação. Cada instalação mostra o texto que acompanha a versão instalada, identificado pela data da revisão." },
              ],
            },
            {
              title: "11. Idioma, lei aplicável e foro",
              clauses: [
                { text: "11.1. Estes Termos têm versões em português e em inglês. Em caso de divergência entre elas, prevalece a versão em português." },
                { text: "11.2. Estes Termos são regidos pelas leis da República Federativa do Brasil, em especial pela LGPD e pelas normas sanitárias aplicáveis às ILPIs." },
                { text: "11.3. Se alguma cláusula for considerada inválida, as demais continuam válidas." },
                { text: "11.4. Fica eleito o foro da comarca da sede da instituição para resolver controvérsias decorrentes do uso do sistema, salvo disposição legal em contrário." },
              ],
            },
          ],
        },
      ],
    },
  },
};

type LegalMessages = typeof ptBR;

const en: LegalMessages = {
  legal: {
    homePage: "@:{'common.brand'}, home page",
    dashboardPage: "@:{'common.brand'}, dashboard",
    language: "Language",
    signIn: "Sign in",
    backToApp: "Back to the system",
    draft: "Draft",
    draftNotice: "This text is still a draft and may change before the final version.",
    revision: "Revision of {date}",
    terms: {
      title: "Terms of Use",
      intro: {
        lead: "These Terms of Use set out the conditions for operating and using @:{'common.brand'}, free software for managing long-term care facilities for older people (ILPIs, in Brazil).",
        partsLead: "They have two parts:",
        parts: [
          "Part I is addressed to the facility that installs and operates the system;",
          "Part II is addressed to the people who use the system with an account created by the facility.",
        ],
        version: "The text shown on this page comes with the installed version of the system. The date above identifies the revision of the text.",
      },
      rolesTable: {
        role: "Role",
        access: "What it can do today",
      },
      parts: [
        {
          title: "Part I — For the facility that operates the system",
          sections: [
            {
              title: "1. What @:{'common.brand'} is",
              clauses: [
                { text: "1.1. @:{'common.brand'} is free software that helps the facility's team record, organize and follow up on information about residents and the care routine: health records, vital signs, nursing notes, allergies, prescriptions, medication administration and stock, nutrition and hydration, staff schedules, wings and emergency contacts." },
                { text: "1.2. The system is installed on the facility's own server, and the facility operates it. In this text, facility means the ILPI that operates the installation." },
                { text: "1.3. @:{'common.brand'} is a tool for recording and organizing information. It does not replace the clinical judgment of doctors, nurses, nutritionists and other professionals, nor the facility's technical and legal responsibility for the care provided." },
                { text: "1.4. @:{'common.brand'} is not a medical device: it does not make diagnoses or recommend treatments. All care decisions are made by qualified professionals and by the facility." },
              ],
            },
            {
              title: "2. License and trademark",
              clauses: [
                {
                  text: "2.1. The source code of @:{'common.brand'} is distributed under the GNU Affero General Public License, version 3 or any later version (AGPL-3.0-or-later). The license sets out the rights to use, study, modify and redistribute the code.",
                  link: "Official text of the license",
                },
                { text: "2.2. Anyone who modifies the system and offers it to other people over a network must make the corresponding source code of the modified version available to the people who interact with it over the network, as the license requires." },
                { text: "2.3. The software is provided as is, without warranty of any kind, including fitness for a particular purpose or uninterrupted operation, under the terms of the license." },
                { text: "2.4. The license covers the code, not the trademark. The name @:{'common.brand'}, the logo and the visual identity may not be used to identify modified versions or third-party services, or to suggest endorsement by the project, without express permission." },
              ],
            },
            {
              title: "3. Roles and access",
              clauses: [
                {
                  text: "3.1. Access to the system is controlled by roles. Each person sees and does only what their role allows. The separation between facilities follows the rules in clause 4.3.",
                  rows: [
                    { role: "Administrator", access: "Sets up the facility, the wings and the user accounts; registers employees; has access to clinical records, medications, nutrition, schedules, emergency contacts and reports." },
                    { role: "Nurse", access: "Records and updates health records, allergies, prescriptions, vital signs, nursing notes and medications; records dose administration; organizes staff schedules; views emergency contacts." },
                    { role: "Head nurse", access: "Everything a nurse does and, in addition, keeps the emergency contacts and on-call shifts up to date." },
                    { role: "Caregiver", access: "Views health records, allergies and prescriptions; records dose administration, nursing notes (with vital signs), meals and hydration; views their own schedule and the emergency contacts." },
                    { role: "Nutritionist", access: "Writes nutritional prescriptions; follows meals, hydration and nutrition indicators; views the resident data needed for nutrition." },
                    { role: "Kitchen", access: "Accesses meal production and the dietary restrictions needed for preparation, without access to clinical records." },
                    { role: "Doctor", access: "For now, views the emergency contacts and the emergency on-call shifts. Clinical access for doctors is not available yet." },
                    { role: "Family member", access: "The role exists, but it does not give access to resident data yet." },
                  ],
                },
                { text: "3.2. The facility gives each person the role that matches their job and professional qualifications, granting only the access they need (principle of least privilege)." },
                { text: "3.3. A facility closed in the system keeps its history. That history can only be viewed, in the nursing notes report, by an administrator who has been given a specific permission for it." },
              ],
            },
            {
              title: "4. Personal data and health data (LGPD)",
              clauses: [
                { text: "4.1. The system processes personal data and sensitive personal health data, under Brazilian Law No. 13,709/2018 (General Personal Data Protection Law — LGPD): resident identification, health history, allergies, medications, prescriptions, vital signs, nursing notes and food and hydration records, as well as staff data." },
                {
                  text: "4.2. The facility is the controller of this data. It is responsible for:",
                  items: [
                    "making sure that all processing has a valid legal basis under articles 7 and 11 of the LGPD, such as the protection of health and compliance with a legal or regulatory obligation;",
                    "informing residents, their legal representatives and the staff about the purposes of the processing and about the rights set out in articles 17 to 22 of the LGPD;",
                    "handling requests from data subjects, subject to the legal retention periods for health records and health surveillance records;",
                    "appointing a data protection officer, when the law requires it.",
                  ],
                },
                {
                  text: "4.3. The system keeps each facility's data separate:",
                  items: [
                    "resident data and clinical records: each person accesses only those of their own facility. The only exception is viewing the history of closed facilities, described in clause 3.3;",
                    "user and employee records: the administrator may choose the facility when listing, creating and updating these records, to organize the staff across units;",
                    "wings: the administrator may list and create wings of another facility; viewing, updating or deleting a wing is only possible in their own facility;",
                    "all other roles work only in their own facility.",
                  ],
                },
              ],
            },
            {
              title: "5. Security and audit",
              clauses: [
                {
                  text: "5.1. The system provides, among others, the following security features:",
                  items: [
                    "sign-in with email and password, with sessions that expire after a period of inactivity or a maximum time;",
                    "checking the person's role in every operation;",
                    "an audit log for specific operations with health data, such as viewing and changing health records, allergies, nursing notes and medications, recording who did it, the date and the time;",
                    "separation of data by facility;",
                    "validation of the data entered.",
                  ],
                },
                { text: "5.2. The facility is responsible for the security of the environment where the system runs: server, database, network, security certificate (HTTPS), physical and logical access control, updates and regular, tested backups." },
                { text: "5.3. In the event of a security incident that may cause relevant risk or harm to data subjects, the facility, as controller, takes the containment measures and makes the required notifications to the Brazilian National Data Protection Authority (ANPD) and to the people affected, under the LGPD." },
              ],
            },
            {
              title: "6. Responsibilities of the facility",
              clauses: [
                { text: "6.1. The facility is responsible for the content recorded in the system, for the accuracy and timeliness of the information and for the compliance of the records with the technical and ethical standards of each profession." },
                {
                  text: "6.2. The facility must ensure, among other things, that:",
                  items: [
                    "each dose administration is recorded by the person who performed it, at the time it was done;",
                    "nursing notes, vital signs and food and hydration records reflect the resident's actual condition;",
                    "prescriptions, emergency contacts and schedules are kept up to date;",
                    "system alerts, such as late doses and low stock, are followed up by the team.",
                  ],
                },
                { text: "6.3. Reaching emergency contacts through the system uses the phone or the messaging apps of the device itself. It depends on signal, connectivity and action by the person on site." },
                { text: "6.4. The facility presents these Terms to the people it gives access to the system and may supplement them with its own internal rules, as long as they are compatible with these Terms." },
              ],
            },
            {
              title: "7. Limitation of liability",
              clauses: [
                { text: "7.1. To the extent permitted by law and by the license, the authors and contributors of @:{'common.brand'} are not liable for damages arising from the use of, or inability to use, the system, including data loss due to lack of backups, infrastructure or connection failures, recording errors or clinical decisions made by the team." },
                { text: "7.2. The operation of the system depends on factors outside the software, such as the server, network, power supply and maintenance of the environment, which are the facility's responsibility." },
                { text: "7.3. Installation, support or maintenance services, when contracted, are governed by a separate contract between the parties, not by these Terms." },
              ],
            },
          ],
        },
        {
          title: "Part II — For the people who use the system",
          sections: [
            {
              title: "8. Your account",
              clauses: [
                { text: "8.1. Your account is created by the facility. It is personal and non-transferable." },
                { text: "8.2. Do not share your password with anyone, not even with colleagues on the same team. What is recorded with your account is recorded in your name. In audited operations (clause 5.1), what you view or change is also included in the audit log." },
                { text: "8.3. If you notice misuse of your account, change your password and tell the facility right away. In Settings, you can see the devices signed in to your account and end sessions." },
                { text: "8.4. The facility may deactivate or delete your account. In both cases, the records made with it and the audit log are kept, for clinical and legal traceability." },
              ],
            },
            {
              title: "9. Proper use",
              clauses: [
                { text: "9.1. Use the system only for the activities of your job at the facility and access only the information you need for them." },
                { text: "9.2. Record information accurately and at the time it happens. You are responsible, within the limits of your profession, for what you record." },
                { text: "9.3. Keep the data of residents, family members and colleagues confidential, including after you leave the facility." },
                { text: "9.4. Also follow the facility's internal rules on the use of the system." },
              ],
            },
          ],
        },
        {
          title: "Final provisions",
          sections: [
            {
              title: "10. Revisions of these Terms",
              clauses: [
                { text: "10.1. These Terms may be revised in new versions of the system, to keep up with changes in how it works or in the law. Each installation shows the text that comes with the installed version, identified by the revision date." },
              ],
            },
            {
              title: "11. Language, governing law and jurisdiction",
              clauses: [
                { text: "11.1. These Terms have Portuguese and English versions. If they differ, the Portuguese version prevails." },
                { text: "11.2. These Terms are governed by the laws of the Federative Republic of Brazil, in particular the LGPD and the health regulations that apply to ILPIs." },
                { text: "11.3. If any clause is found invalid, the others remain valid." },
                { text: "11.4. The courts of the district where the facility has its registered office are chosen to settle disputes arising from the use of the system, unless the law provides otherwise." },
              ],
            },
          ],
        },
      ],
    },
  },
};

export { ptBR, en };
