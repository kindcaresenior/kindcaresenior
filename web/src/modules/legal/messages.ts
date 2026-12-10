// Catálogo do módulo Legal (`modules/legal`): Termos de Uso (TASK-754a) e
// Política de Privacidade (TASK-754b).
//
// Páginas públicas — sem autenticação. O texto em português é a versão que
// prevalece (Termos 11.1, Política 11.2); as fontes são
// docs/tasks/assets/TASK-754a-terms-draft.md e TASK-754b-privacy-draft.md.
// O nome do produto entra sempre por `@:{'common.brand'}` (TASK-775).
//
// Estrutura: Termos em `parts[].sections[].clauses[]`, Política em
// `sections[].clauses[]`. Cada cláusula tem `text` e, quando precisa, `items`
// (lista), `entries` (lista de termo e texto), `rows` (tabela) ou `link` com
// `linkTo` (rótulo e id do destino em `LEGAL_LINKS`, constants.ts). Na
// Política, `slot: "installation"` marca onde entram os dados da instalação.

const ptBR = {
  legal: {
    homePage: "@:{'common.brand'}, página inicial",
    dashboardPage: "@:{'common.brand'}, painel",
    language: "Idioma",
    signIn: "Entrar",
    backToApp: "Voltar ao sistema",
    draft: "Rascunho",
    draftNotice: "Este texto ainda é um rascunho e pode mudar antes da versão final.",
    revisionOutdatedTitle: "Há uma versão nova",
    revisionOutdated: "Este texto não é mais o publicado por esta instalação. Recarregue a página para ler a versão atual.",
    termsStatusUnavailable: "Não foi possível verificar a versão publicada dos Termos.",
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
                  linkTo: "agpl",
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
                { text: "4.4. O tratamento de dados pelo sistema está descrito na Política de Privacidade.", link: "Política de Privacidade", linkTo: "privacy" },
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
    privacy: {
      title: "Política de Privacidade",
      intro: [
        {
          text: "Esta Política explica quais dados pessoais são usados no @:{'common.brand'}, software livre de gestão para Instituições de Longa Permanência para Idosos (ILPIs), para que servem e como você pode exercer seus direitos previstos na Lei Geral de Proteção de Dados Pessoais (LGPD).",
          link: "Texto da LGPD (Lei nº 13.709/2018)",
          linkTo: "lgpd",
        },
        { text: "O @:{'common.brand'} funciona em um ambiente de hospedagem escolhido pela instituição. Esta página acompanha a versão instalada. A instituição complementa as informações de acordo com os serviços que contratou e as práticas que adota." },
        { text: "Esta Política complementa os Termos de Uso.", link: "Termos de Uso", linkTo: "terms" },
      ],
      installation: {
        controller: "Instituição controladora",
        contact: "Contato para assuntos de privacidade",
        dpo: "Encarregado pelo tratamento de dados pessoais",
        empty: "A instituição ainda não indicou nesta página sua identificação e seus canais de contato.",
      },
      dataTable: {
        category: "Categoria",
        examples: "Exemplos de dados",
        classification: "Classificação na LGPD",
      },
      sections: [
        {
          title: "1. Quem é responsável pelos dados",
          clauses: [
            { text: "1.1. A instituição que opera esta instalação é a controladora dos dados pessoais tratados no sistema. Ela decide quais dados registrar, para que usá-los e por quanto tempo guardá-los, respeitando as regras aplicáveis." },
            { text: "1.2. Os autores e colaboradores do @:{'common.brand'} fornecem o software. A instalação, por si só, não lhes dá acesso aos dados. Quando a instituição contrata serviços de hospedagem ou suporte, vale o que está descrito no item 6.2." },
            { text: "1.3. Informações desta instalação:", slot: "installation" },
            { text: "1.4. Procure a instituição pelo contato indicado no item 1.3. Se ele não estiver indicado, peça à instituição o canal de privacidade e, quando houver encarregado, a forma de falar com ele." },
          ],
        },
        {
          title: "2. De quem são os dados",
          clauses: [
            {
              text: "O sistema trata dados de:",
              items: [
                "residentes da instituição;",
                "contatos de emergência e familiares cadastrados para os residentes;",
                "funcionários e demais pessoas com conta no sistema;",
                "profissionais externos cadastrados como contatos de emergência, como médicos;",
                "visitantes das páginas públicas (página inicial, documentação, Termos de Uso e esta Política).",
              ],
            },
          ],
        },
        {
          title: "3. Quais dados são tratados",
          clauses: [
            {
              text: "3.1. Dados do cadastro, do cuidado e do uso do sistema:",
              rows: [
                { category: "Cadastro de residentes", examples: "Nome, data de nascimento, CPF, foto, quarto, ala, datas de admissão e saída, situação cadastral e contato de emergência.", classification: "Dados pessoais" },
                { category: "Saúde e cuidado dos residentes", examples: "Condições de saúde, alergias, prescrições, medicamentos e doses administradas, sinais vitais, peso, altura, evoluções de enfermagem, dietas, refeições e hidratação.", classification: "Dados pessoais sensíveis" },
                { category: "Contatos de emergência", examples: "Nome, telefone, WhatsApp, e-mail e observações de atendimento. Para médicos cadastrados, também CRM e especialidade.", classification: "Dados pessoais, quando identificam uma pessoa" },
                { category: "Funcionários e pessoas com conta", examples: "Nome, e-mail, telefone e foto, conforme o cadastro. Para funcionários, também CPF, data de nascimento, data de admissão, cargo, registro profissional, ala e escalas. Para quem tem conta, permissões no sistema.", classification: "Dados pessoais" },
                { category: "Sessões, segurança e auditoria", examples: "Informações do navegador, datas de login e de uso, conta e operações registradas. O endereço IP pode ser usado em controles de segurança ou registrado pela hospedagem. Na auditoria, vale a regra descrita no item 3.2.", classification: "Dados pessoais, quando vinculados a pessoa identificada ou identificável" },
              ],
            },
            {
              text: "3.2. Sessões, auditoria e segurança do acesso:",
              entries: [
                { term: "Sessões", text: "O sistema guarda as informações de navegador e dispositivo que o próprio navegador envia, além da data do login e do último uso." },
                { term: "Auditoria", text: "Em operações específicas, o sistema registra a ação e a data. Quando aplicável, o registro identifica a conta e o registro consultado ou alterado. O IP de origem pode constar da auditoria quando ela é gravada durante a solicitação original. Quando a gravação ocorre em segundo plano, o IP de origem não acompanha o evento. Veja os exemplos no item 8.1." },
                { term: "Segurança do acesso", text: "O sistema mantém contagens temporárias de tentativas de login e de uso de códigos. Algumas usam o endereço IP para limitar abusos. Para conferir senhas e códigos, o sistema guarda uma versão protegida desses valores, chamada de hash. Quando o código por e-mail está ativado, o registro técnico pode indicar que um e-mail foi colocado na fila de envio, que o login foi bloqueado após códigos errados ou que a tentativa foi encerrada, junto com a identificação da conta. O sistema usa rotação de até 14 arquivos diários para esse registro." },
                { term: "Registro de erros", text: "O sistema mantém um registro técnico de erros e avisos, que pode conter a identificação de uma conta, como o e-mail. A rotação e o prazo de guarda desse registro dependem da configuração da instalação." },
              ],
            },
            { text: "3.3. Visitantes das páginas públicas. As informações sobre navegação estão na seção 9." },
          ],
        },
        {
          title: "4. Para que os dados são usados",
          clauses: [
            {
              text: "Os dados são usados para:",
              items: [
                "prestar e registrar o cuidado aos residentes: prontuário, medicação, nutrição, hidratação e evoluções;",
                "garantir a continuidade do cuidado entre turnos e a segurança na administração de medicamentos;",
                "organizar a equipe, as alas e as escalas;",
                "acionar contatos de emergência;",
                "controlar o acesso de cada pessoa conforme o seu papel e proteger a conta contra uso indevido;",
                "manter a rastreabilidade clínica e legal dos registros (auditoria);",
                "gerar relatórios para a gestão da instituição.",
              ],
            },
            { text: "O sistema não usa os dados para publicidade nem os vende. As decisões clínicas e de cuidado cabem aos profissionais responsáveis. Para proteger as contas, o sistema aplica controles automáticos, como limitar tentativas e bloquear temporariamente o login após repetidos erros de código de acesso." },
          ],
        },
        {
          title: "5. Bases legais",
          clauses: [
            {
              text: "A instituição define a base legal de cada tratamento conforme a finalidade e o tipo de dado.",
              entries: [
                { term: "Dados de saúde", text: "O art. 11 da LGPD prevê, entre outras hipóteses, o cumprimento de obrigação legal ou regulatória (inciso II, alínea “a”) e a tutela da saúde em procedimento realizado por profissionais de saúde, serviços de saúde ou autoridade sanitária (inciso II, alínea “f”). Quando o consentimento for a base aplicável, ele deve ser específico, destacado e dado para finalidades específicas pelo titular ou seu responsável legal (inciso I)." },
                { term: "Demais dados pessoais", text: "Conforme o caso, o art. 7º da LGPD permite tratar dados para cumprir obrigação legal ou regulatória, executar contrato do qual o titular seja parte ou atender a um interesse legítimo da instituição, como a segurança do acesso, observadas as condições legais." },
              ],
            },
          ],
        },
        {
          title: "6. Com quem os dados são compartilhados",
          clauses: [
            { text: "6.1. O acesso às operações e aos relatórios do sistema depende das permissões atribuídas a cada pessoa, conforme os Termos de Uso." },
            { text: "6.2. A instituição escolhe o ambiente de hospedagem. Fornecedores de hospedagem, e-mail, cópias de segurança ou suporte técnico contratados pela instituição podem tratar dados na medida necessária à prestação do serviço, conforme a operação e as condições aplicáveis." },
            { text: "6.3. O sistema usa o serviço de e-mail configurado pela instituição para enviar links de recuperação de senha e, quando o recurso está ativado, códigos de acesso." },
            { text: "6.4. Ao acionar um contato de emergência, o sistema pode abrir o discador ou um serviço de mensagens, como o WhatsApp. Ao abrir o WhatsApp, o link informa ao serviço o número do contato. A comunicação segue as regras do serviço escolhido." },
            { text: "6.5. Os dados também podem ser fornecidos a autoridades, quando a lei exigir." },
            {
              text: "6.6. Transferências internacionais. Pode haver tratamento de dados fora do Brasil, conforme a localização e a operação dos serviços de hospedagem, e-mail, backup ou suporte usados pela instituição. Quando houver transferência internacional, a instituição informa os dados necessários para entendê-la, como o país de destino, a finalidade e os serviços envolvidos, e adota as garantias aplicáveis.",
              link: "Transferência internacional de dados (LGPD, art. 33, e regulamentação da ANPD)",
              linkTo: "anpdTransfer",
            },
          ],
        },
        {
          title: "7. Por quanto tempo os dados são guardados",
          clauses: [
            { text: "7.1. Os registros clínicos e de cuidado são mantidos pelo tempo que a instituição precisa para prestar o cuidado e cumprir os prazos legais de guarda de prontuários e registros sanitários." },
            { text: "7.2. Ao excluir uma conta, uma ficha de residente ou funcionário e determinados registros clínicos ou operacionais, o sistema retira o registro das telas de uso diário e o mantém no banco de dados. A remoção de uma foto desvincula a imagem do cadastro e solicita a exclusão do arquivo da instalação. Cópias de segurança podem conservar a imagem conforme os prazos de guarda adotados." },
            { text: "7.3. O sistema preserva o histórico de uma instituição encerrada. A consulta às evoluções de enfermagem dessa instituição pelo relatório exige que um administrador tenha recebido uma permissão específica." },
            { text: "7.4. O sistema programa uma limpeza diária das sessões expiradas. Para os registros de auditoria, incluindo os endereços IP que eles contenham, e para o registro de erros, a instituição define o prazo de guarda. O sistema não faz a exclusão automática dos registros de auditoria." },
            { text: "7.5. Ao encerrar o tratamento, a instituição elimina os dados pessoais, observadas as hipóteses de conservação do art. 16 da LGPD. Quando cabível, pode adotar a anonimização, que deve impedir a identificação da pessoa pelos meios razoavelmente disponíveis. Trocar o nome por um código que ainda permite identificar a pessoa mantém o caráter pessoal dos dados." },
            { text: "7.6. O aceite dos Termos de Uso é registrado com a conta, a revisão, o idioma e a identificação do texto aceito, a data e a hora, o endereço IP e o navegador, para comprovar o aceite e apoiar a segurança do acesso. O endereço IP pode não identificar a pessoa, pois pode ser de uma VPN, de um proxy ou de uma rede compartilhada. O registro é mantido enquanto o cadastro existir, inclusive quando desativado ou excluído logicamente, observadas as finalidades e os prazos aplicáveis pela LGPD." },
          ],
        },
        {
          title: "8. Segurança",
          clauses: [
            { text: "8.1. O sistema oferece acesso por e-mail e senha, código por e-mail quando ativado, sessões com limite de inatividade e duração máxima, e permissões por papel. As regras de separação dos dados por instituição estão na cláusula 4.3 dos Termos de Uso. O sistema registra em auditoria operações específicas, como determinadas consultas e alterações de prontuário, alergias, evoluções de enfermagem e medicamentos. Na configuração padrão, os arquivos de foto ficam em uma pasta pública do servidor: quem tiver o endereço de uma foto consegue abri-la sem entrar no sistema. Os nomes dos arquivos são gerados ao acaso e difíceis de adivinhar, mas isso não substitui um controle de acesso. Para restringir o acesso a esses arquivos, a instituição precisa configurar a proteção na hospedagem." },
            {
              text: "8.2. A instituição é responsável pela segurança do ambiente, incluindo servidor, rede, HTTPS, atualizações, proteção dos arquivos e cópias de segurança. Se um incidente puder causar risco ou dano relevante às pessoas afetadas, a instituição deve comunicá-lo a elas e à ANPD conforme as regras aplicáveis.",
              link: "Regulamento de Comunicação de Incidente de Segurança (LGPD, art. 48)",
              linkTo: "anpdIncident",
            },
          ],
        },
        {
          title: "9. Páginas públicas e armazenamento no navegador",
          clauses: [
            { text: "9.1. As páginas públicas podem ser acessadas sem cadastro. O aplicativo não inclui ferramentas de análise de audiência ou de publicidade. O login do aplicativo usa uma chave de acesso (token) guardada no navegador, sem cookie de sessão para autenticar as chamadas à API." },
            { text: "9.2. O navegador guarda no dispositivo a preferência de idioma. Para quem entra no sistema, guarda também a chave de acesso e preferências de uso, como o menu recolhido e as vias de administração de medicamentos usadas recentemente. Durante o login com código, a aba guarda temporariamente o identificador da tentativa, seu prazo e informações para reenvio. Limpar os dados do site no navegador remove essas informações do dispositivo." },
            { text: "9.3. O servidor que hospeda a instalação pode registrar dados técnicos de acesso, como endereço IP, data e hora, conforme a configuração de quem opera a instalação." },
          ],
        },
        {
          title: "10. Direitos dos titulares",
          clauses: [
            {
              text: "10.1. Os arts. 17 a 22 da LGPD permitem que você exerça, entre outros, os seguintes direitos:",
              entries: [
                { term: "Confirmar e acessar", text: "Saber se a instituição trata seus dados pessoais e pedir acesso a eles." },
                { term: "Corrigir", text: "Pedir a correção de dados incompletos, incorretos ou desatualizados." },
                { term: "Pedir anonimização, bloqueio ou eliminação", text: "Fazer esse pedido quando os dados forem desnecessários, excessivos ou tratados em desacordo com a LGPD." },
                { term: "Pedir portabilidade", text: "Solicitar a transferência dos dados a outro fornecedor, conforme a regulamentação aplicável e respeitados os segredos comercial e industrial." },
                { term: "Saber com quem os dados foram compartilhados", text: "Pedir a identificação das entidades públicas e privadas que receberam os dados em compartilhamento." },
                { term: "Decidir sobre o consentimento", text: "Saber se pode recusar o consentimento e quais são as consequências da recusa. Quando o tratamento se baseia no consentimento, você pode revogá-lo e pedir a eliminação dos dados, observadas as hipóteses legais de conservação." },
                { term: "Opor-se ao tratamento", text: "Apresentar oposição quando a instituição estiver tratando dados com dispensa de consentimento e em desacordo com a LGPD." },
              ],
            },
            { text: "10.2. Faça o pedido pelo canal de contato da instituição indicado na seção 1. Para confirmação ou acesso aos dados, o art. 19 da LGPD prevê resposta imediata em formato simplificado ou, no caso de declaração completa, resposta em até 15 dias a partir do pedido. Os demais pedidos seguem as regras e os prazos aplicáveis a cada direito." },
            {
              text: "10.3. Se você já procurou a instituição e entende que seu pedido não foi atendido adequadamente, pode apresentar uma petição à ANPD.",
              link: "Petição de titular à ANPD",
              linkTo: "anpdPetition",
            },
            { text: "10.4. O titular pode fazer o pedido pessoalmente ou por meio de representante legalmente constituído." },
          ],
        },
        {
          title: "11. Revisões, idioma e contato",
          clauses: [
            { text: "11.1. Esta Política pode ser revisada em novas versões do sistema. Cada instalação mostra o texto que acompanha a versão instalada, identificado pela data da revisão." },
            { text: "11.2. Esta Política tem versões em português e em inglês. Em caso de divergência, prevalece a versão em português." },
            { text: "11.3. Dúvidas sobre o tratamento de dados devem ser enviadas à instituição que opera a instalação (seção 1)." },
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
    revisionOutdatedTitle: "There is a newer version",
    revisionOutdated: "This text is no longer the one published by this installation. Reload the page to read the current version.",
    termsStatusUnavailable: "Could not verify the published Terms revision.",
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
                  linkTo: "agpl",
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
                { text: "4.4. How the system processes data is described in the Privacy Policy.", link: "Privacy Policy", linkTo: "privacy" },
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
    privacy: {
      title: "Privacy Policy",
      intro: [
        {
          text: "This Policy explains which personal data is used in @:{'common.brand'}, free software for managing long-term care facilities for older people (ILPIs, in Brazil), what it is used for and how you can exercise your rights under the Brazilian General Personal Data Protection Law (LGPD).",
          link: "Text of the LGPD (Law No. 13,709/2018, in Portuguese)",
          linkTo: "lgpd",
        },
        { text: "@:{'common.brand'} runs in a hosting environment chosen by the facility. This page comes with the installed version. The facility adds information according to the services it has contracted and the practices it follows." },
        { text: "This Policy complements the Terms of Use.", link: "Terms of Use", linkTo: "terms" },
      ],
      installation: {
        controller: "Controlling facility",
        contact: "Contact for privacy matters",
        dpo: "Data protection officer",
        empty: "The facility has not yet stated its identification and contact channels on this page.",
      },
      dataTable: {
        category: "Category",
        examples: "Examples of data",
        classification: "Classification under the LGPD",
      },
      sections: [
        {
          title: "1. Who is responsible for the data",
          clauses: [
            { text: "1.1. The facility that operates this installation is the controller of the personal data processed in the system. It decides which data to record, what to use it for and how long to keep it, following the applicable rules." },
            { text: "1.2. The authors and contributors of @:{'common.brand'} provide the software. The installation, by itself, does not give them access to the data. When the facility contracts hosting or support services, item 6.2 applies." },
            { text: "1.3. Information about this installation:", slot: "installation" },
            { text: "1.4. Contact the facility through the channel given in item 1.3. If none is given, ask the facility for its privacy channel and, when there is a data protection officer, how to reach them." },
          ],
        },
        {
          title: "2. Whose data it is",
          clauses: [
            {
              text: "The system processes data of:",
              items: [
                "the facility's residents;",
                "emergency contacts and family members registered for the residents;",
                "employees and other people with an account in the system;",
                "outside professionals registered as emergency contacts, such as doctors;",
                "visitors to the public pages (home page, documentation, Terms of Use and this Policy).",
              ],
            },
          ],
        },
        {
          title: "3. Which data is processed",
          clauses: [
            {
              text: "3.1. Registration, care and system use data:",
              rows: [
                { category: "Resident records", examples: "Name, date of birth, CPF (Brazilian taxpayer number), photo, room, wing, admission and discharge dates, record status and emergency contact.", classification: "Personal data" },
                { category: "Residents' health and care", examples: "Health conditions, allergies, prescriptions, medications and administered doses, vital signs, weight, height, nursing notes, diets, meals and hydration.", classification: "Sensitive personal data" },
                { category: "Emergency contacts", examples: "Name, phone, WhatsApp, email and notes on how to reach them. For registered doctors, also their CRM (medical license number) and specialty.", classification: "Personal data, when it identifies a person" },
                { category: "Employees and people with an account", examples: "Name, email, phone and photo, as registered. For employees, also CPF, date of birth, hiring date, position, professional license, wing and schedules. For account holders, their permissions in the system.", classification: "Personal data" },
                { category: "Sessions, security and audit", examples: "Browser information, sign-in and usage dates, account and recorded operations. The IP address may be used in security controls or recorded by the hosting provider. For the audit log, the rule described in item 3.2 applies.", classification: "Personal data, when linked to an identified or identifiable person" },
              ],
            },
            {
              text: "3.2. Sessions, audit and access security:",
              entries: [
                { term: "Sessions", text: "The system keeps the browser and device information that the browser itself sends, along with the sign-in date and the date of last use." },
                { term: "Audit", text: "For specific operations, the system records the action and the date. When applicable, the entry identifies the account and the record that was viewed or changed. The originating IP address may appear in the audit log when the entry is written during the original request. When the entry is written in the background, the originating IP address does not go with the event. See the examples in item 8.1." },
                { term: "Access security", text: "The system keeps temporary counts of sign-in attempts and code uses. Some of them use the IP address to limit abuse. To check passwords and codes, the system keeps a protected version of these values, called a hash. When the email code is enabled, the technical log may show that an email was queued for sending, that the sign-in was blocked after wrong codes or that the attempt was ended, along with the account identification. The system rotates this log over up to 14 daily files." },
                { term: "Error log", text: "The system keeps a technical log of errors and warnings, which may contain the identification of an account, such as the email. The rotation and retention period of this log depend on the installation's configuration." },
              ],
            },
            { text: "3.3. Visitors to the public pages. Information about browsing is in section 9." },
          ],
        },
        {
          title: "4. What the data is used for",
          clauses: [
            {
              text: "The data is used to:",
              items: [
                "provide and record the residents' care: health records, medication, nutrition, hydration and nursing notes;",
                "ensure continuity of care between shifts and safety in medication administration;",
                "organize the staff, the wings and the schedules;",
                "reach emergency contacts;",
                "control each person's access according to their role and protect accounts against misuse;",
                "keep the clinical and legal traceability of records (audit);",
                "produce reports for the facility's management.",
              ],
            },
            { text: "The system does not use the data for advertising or sell it. Clinical and care decisions belong to the professionals in charge. To protect accounts, the system applies automatic controls, such as limiting attempts and temporarily blocking sign-in after repeated wrong access codes." },
          ],
        },
        {
          title: "5. Legal bases",
          clauses: [
            {
              text: "The facility defines the legal basis of each processing activity according to its purpose and the type of data.",
              entries: [
                { term: "Health data", text: "Article 11 of the LGPD provides, among other cases, for compliance with a legal or regulatory obligation (item II, letter “a”) and for the protection of health in procedures carried out by health professionals, health services or health authorities (item II, letter “f”). When consent is the applicable basis, it must be specific, highlighted and given for specific purposes by the data subject or their legal representative (item I)." },
                { term: "Other personal data", text: "Depending on the case, article 7 of the LGPD allows data to be processed to comply with a legal or regulatory obligation, to perform a contract to which the data subject is a party, or to pursue a legitimate interest of the facility, such as access security, subject to the legal conditions." },
              ],
            },
          ],
        },
        {
          title: "6. Who the data is shared with",
          clauses: [
            { text: "6.1. Access to the system's operations and reports depends on the permissions given to each person, as set out in the Terms of Use." },
            { text: "6.2. The facility chooses the hosting environment. Hosting, email, backup or technical support providers contracted by the facility may process data as needed to provide their service, according to the operation and the applicable conditions." },
            { text: "6.3. The system uses the email service configured by the facility to send password recovery links and, when the feature is enabled, sign-in codes." },
            { text: "6.4. When reaching an emergency contact, the system may open the phone dialer or a messaging service, such as WhatsApp. When opening WhatsApp, the link gives the service the contact's number. The communication follows the rules of the chosen service." },
            { text: "6.5. Data may also be provided to authorities when the law requires it." },
            {
              text: "6.6. International transfers. Data may be processed outside Brazil, depending on the location and operation of the hosting, email, backup or support services used by the facility. When there is an international transfer, the facility provides the information needed to understand it, such as the destination country, the purpose and the services involved, and adopts the applicable safeguards.",
              link: "International data transfer (LGPD, article 33, and ANPD regulations, in Portuguese)",
              linkTo: "anpdTransfer",
            },
          ],
        },
        {
          title: "7. How long the data is kept",
          clauses: [
            { text: "7.1. Clinical and care records are kept for as long as the facility needs to provide care and to meet the legal retention periods for health records and sanitary records." },
            { text: "7.2. When an account, a resident or employee record, or certain clinical or operational records are deleted, the system removes the record from the everyday screens and keeps it in the database. Removing a photo unlinks the image from the record and requests the deletion of the file from the installation. Backups may keep the image according to the retention periods adopted." },
            { text: "7.3. The system preserves the history of a closed facility. Viewing that facility's nursing notes through the report requires an administrator who has been given a specific permission." },
            { text: "7.4. The system schedules a daily cleanup of expired sessions. For audit logs, including any IP addresses they contain, and for the error log, the facility defines the retention period. The system does not delete audit logs automatically." },
            { text: "7.5. When the processing ends, the facility deletes the personal data, subject to the retention cases in article 16 of the LGPD. Where appropriate, it may anonymize the data, which must prevent the identification of the person by reasonably available means. Replacing the name with a code that still allows the person to be identified keeps the data personal." },
            { text: "7.6. The acceptance of the Terms of Use is recorded with the account, the revision, the language and the identification of the accepted text, the date and time, the IP address and the browser, to prove the acceptance and support access security. The IP address may belong to a VPN, a proxy or a shared network and may not identify the person. The record is kept for as long as the account exists, including when it is deactivated or soft-deleted, subject to the purposes and retention periods applicable under the LGPD." },
          ],
        },
        {
          title: "8. Security",
          clauses: [
            { text: "8.1. The system offers sign-in with email and password, an email code when enabled, sessions with an inactivity limit and a maximum duration, and role-based permissions. The rules for separating data by facility are in clause 4.3 of the Terms of Use. The system records specific operations in the audit log, such as certain views and changes of health records, allergies, nursing notes and medications. In the default configuration, photo files are kept in a public folder on the server: anyone with the address of a photo can open it without signing in. File names are random and hard to guess, but this does not replace access control. To restrict access to these files, the facility needs to set up protection in the hosting environment." },
            {
              text: "8.2. The facility is responsible for the security of the environment, including the server, network, HTTPS, updates, file protection and backups. If an incident may cause relevant risk or harm to the people affected, the facility must notify them and the ANPD according to the applicable rules.",
              link: "Security Incident Notification Regulation (LGPD, article 48, in Portuguese)",
              linkTo: "anpdIncident",
            },
          ],
        },
        {
          title: "9. Public pages and browser storage",
          clauses: [
            { text: "9.1. The public pages can be accessed without an account. The application includes no audience analytics or advertising tools. Signing in to the application uses an access key (token) kept in the browser, with no session cookie to authenticate API calls." },
            { text: "9.2. The browser keeps the language preference on the device. For people who sign in, it also keeps the access key and usage preferences, such as the collapsed menu and the medication administration routes used recently. During sign-in with a code, the tab temporarily keeps the attempt identifier, its deadline and information for resending. Clearing the site data in the browser removes this information from the device." },
            { text: "9.3. The server that hosts the installation may record technical access data, such as IP address, date and time, according to the configuration of whoever operates the installation." },
          ],
        },
        {
          title: "10. Data subjects' rights",
          clauses: [
            {
              text: "10.1. Articles 17 to 22 of the LGPD allow you to exercise, among others, the following rights:",
              entries: [
                { term: "Confirm and access", text: "Know whether the facility processes your personal data and request access to it." },
                { term: "Correct", text: "Request the correction of incomplete, inaccurate or outdated data." },
                { term: "Request anonymization, blocking or deletion", text: "Make this request when the data is unnecessary, excessive or processed in breach of the LGPD." },
                { term: "Request portability", text: "Request the transfer of the data to another provider, according to the applicable regulations and respecting trade and industrial secrets." },
                { term: "Know who the data was shared with", text: "Request the identification of the public and private entities the data was shared with." },
                { term: "Decide on consent", text: "Know whether you can refuse consent and what the consequences of refusing are. When the processing is based on consent, you can withdraw it and request the deletion of the data, subject to the legal retention cases." },
                { term: "Object to the processing", text: "Object when the facility is processing data without consent and in breach of the LGPD." },
              ],
            },
            { text: "10.2. Make your request through the facility's contact channel given in section 1. For confirmation or access to the data, article 19 of the LGPD provides for an immediate reply in a simplified format or, for a complete statement, a reply within 15 days of the request. Other requests follow the rules and deadlines that apply to each right." },
            {
              text: "10.3. If you have already contacted the facility and believe your request was not properly handled, you can file a petition with the ANPD.",
              link: "Data subject petition to the ANPD (in Portuguese)",
              linkTo: "anpdPetition",
            },
            { text: "10.4. The data subject can make the request in person or through a legally appointed representative." },
          ],
        },
        {
          title: "11. Revisions, language and contact",
          clauses: [
            { text: "11.1. This Policy may be revised in new versions of the system. Each installation shows the text that comes with the installed version, identified by the revision date." },
            { text: "11.2. This Policy has Portuguese and English versions. In case of any discrepancy, the Portuguese version prevails." },
            { text: "11.3. Questions about data processing should be sent to the facility that operates the installation (section 1)." },
          ],
        },
      ],
    },
  },
};

export { ptBR, en };
