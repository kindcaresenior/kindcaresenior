<!-- Rascunho em português para a TASK-754b. Decisões de 08/12/2026 — D1 A (identificação e contatos por instalação), D2 A (prazo de guarda da auditoria definido pela instituição, sem exclusão automática), D3 (fontes locais na TASK-778) e D4 A (pt-BR e en, prevalece o português). Antes da publicação como política definitiva, a instituição confirma sua identificação, os canais de contato, as bases legais, os critérios de guarda e as informações sobre fornecedores e transferências que se aplicam à instalação. -->

# Política de Privacidade — Kalea Senior

**Rascunho — revisão de 9 de dezembro de 2026**

Esta Política explica quais dados pessoais são usados no **Kalea Senior**, software livre de gestão para Instituições de Longa Permanência para Idosos (ILPIs), para que servem e como você pode exercer seus direitos previstos na [Lei Geral de Proteção de Dados Pessoais (LGPD)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709compilado.htm).

O Kalea Senior funciona em um ambiente de hospedagem escolhido pela instituição. Esta página acompanha a versão instalada. A instituição complementa as informações de acordo com os serviços que contratou e as práticas que adota.

Esta Política complementa os [Termos de Uso](/termos).

---

## 1. Quem é responsável pelos dados

**1.1.** A **instituição** que opera esta instalação é a **controladora** dos dados pessoais tratados no sistema. Ela decide quais dados registrar, para que usá-los e por quanto tempo guardá-los, respeitando as regras aplicáveis.

**1.2.** Os autores e colaboradores do Kalea Senior fornecem o software. A instalação, por si só, não lhes dá acesso aos dados. Quando a instituição contrata serviços de hospedagem ou suporte, vale o que está descrito no item 6.2.

**1.3.** Informações desta instalação: <!-- O item 1.3 aparece sempre. Exibir só as linhas preenchidas pela configuração D1. Sem nenhum valor, trocar as linhas por: "A instituição ainda não indicou nesta página sua identificação e seus canais de contato." -->

- **Instituição controladora:** {nome da instituição}
- **Contato para assuntos de privacidade:** {e-mail}
- **Encarregado pelo tratamento de dados pessoais:** {nome do encarregado}, {e-mail do encarregado} <!-- Com só um dos dois valores, exibir apenas o valor configurado, sem a vírgula. -->

**1.4.** Procure a instituição pelo contato indicado no item 1.3. Se ele não estiver indicado, peça à instituição o canal de privacidade e, quando houver encarregado, a forma de falar com ele.

## 2. De quem são os dados

O sistema trata dados de:

- **residentes** da instituição;
- **contatos de emergência** e familiares cadastrados para os residentes;
- **funcionários** e demais **pessoas com conta** no sistema;
- **profissionais externos** cadastrados como contatos de emergência, como médicos;
- **visitantes** das páginas públicas (página inicial, documentação, Termos de Uso e esta Política).

## 3. Quais dados são tratados

**3.1. Dados do cadastro, do cuidado e do uso do sistema**

| Categoria | Exemplos de dados | Classificação na LGPD |
|---|---|---|
| Cadastro de residentes | Nome, data de nascimento, CPF, foto, quarto, ala, datas de admissão e saída, situação cadastral e contato de emergência. | Dados pessoais |
| Saúde e cuidado dos residentes | Condições de saúde, alergias, prescrições, medicamentos e doses administradas, sinais vitais, peso, altura, evoluções de enfermagem, dietas, refeições e hidratação. | Dados pessoais sensíveis |
| Contatos de emergência | Nome, telefone, WhatsApp, e-mail e observações de atendimento. Para médicos cadastrados, também CRM e especialidade. | Dados pessoais, quando identificam uma pessoa |
| Funcionários e pessoas com conta | Nome, e-mail, telefone e foto, conforme o cadastro. Para funcionários, também CPF, data de nascimento, data de admissão, cargo, registro profissional, ala e escalas. Para quem tem conta, permissões no sistema. | Dados pessoais |
| Sessões, segurança e auditoria | Informações do navegador, datas de login e de uso, conta e operações registradas. O endereço IP pode ser usado em controles de segurança ou registrado pela hospedagem. Na auditoria, vale a regra descrita no item 3.2. | Dados pessoais, quando vinculados a pessoa identificada ou identificável |

**3.2. Sessões, auditoria e segurança do acesso**

- **Sessões.** O sistema guarda as informações de navegador e dispositivo que o próprio navegador envia, além da data do login e do último uso.
- **Auditoria.** Em operações específicas, o sistema registra a ação e a data. Quando aplicável, o registro identifica a conta e o registro consultado ou alterado. O IP de origem pode constar da auditoria quando ela é gravada durante a solicitação original. Quando a gravação ocorre em segundo plano, o IP de origem não acompanha o evento. Veja os exemplos no item 8.1.
- **Segurança do acesso.** O sistema mantém contagens temporárias de tentativas de login e de uso de códigos. Algumas usam o endereço IP para limitar abusos. Para conferir senhas e códigos, o sistema guarda uma versão protegida desses valores, chamada de hash. Quando o código por e-mail está ativado, o registro técnico pode indicar que um e-mail foi colocado na fila de envio, que o login foi bloqueado após códigos errados ou que a tentativa foi encerrada, junto com a identificação da conta. O sistema usa rotação de até 14 arquivos diários para esse registro.
- **Registro de erros.** O sistema mantém um registro técnico de erros e avisos, que pode conter a identificação de uma conta, como o e-mail. A rotação e o prazo de guarda desse registro dependem da configuração da instalação.

**3.3. Visitantes das páginas públicas.** As informações sobre navegação estão na seção 9.

## 4. Para que os dados são usados

- prestar e registrar o cuidado aos residentes: prontuário, medicação, nutrição, hidratação e evoluções;
- garantir a continuidade do cuidado entre turnos e a segurança na administração de medicamentos;
- organizar a equipe, as alas e as escalas;
- acionar contatos de emergência;
- controlar o acesso de cada pessoa conforme o seu papel e proteger a conta contra uso indevido;
- manter a rastreabilidade clínica e legal dos registros (auditoria);
- gerar relatórios para a gestão da instituição.

O sistema não usa os dados para publicidade nem os vende. As decisões clínicas e de cuidado cabem aos profissionais responsáveis. Para proteger as contas, o sistema aplica controles automáticos, como limitar tentativas e bloquear temporariamente o login após repetidos erros de código de acesso.

## 5. Bases legais

A instituição define a base legal de cada tratamento conforme a finalidade e o tipo de dado.

- **Dados de saúde.** O art. 11 da LGPD prevê, entre outras hipóteses, o cumprimento de obrigação legal ou regulatória (inciso II, alínea “a”) e a tutela da saúde em procedimento realizado por profissionais de saúde, serviços de saúde ou autoridade sanitária (inciso II, alínea “f”). Quando o consentimento for a base aplicável, ele deve ser específico, destacado e dado para finalidades específicas pelo titular ou seu responsável legal (inciso I).
- **Demais dados pessoais.** Conforme o caso, o art. 7º da LGPD permite tratar dados para cumprir obrigação legal ou regulatória, executar contrato do qual o titular seja parte ou atender a um interesse legítimo da instituição, como a segurança do acesso, observadas as condições legais.

## 6. Com quem os dados são compartilhados

**6.1.** O acesso às operações e aos relatórios do sistema depende das permissões atribuídas a cada pessoa, conforme os Termos de Uso.

**6.2.** A instituição escolhe o ambiente de hospedagem. Fornecedores de hospedagem, e-mail, cópias de segurança ou suporte técnico contratados pela instituição podem tratar dados na medida necessária à prestação do serviço, conforme a operação e as condições aplicáveis.

**6.3.** O sistema usa o serviço de e-mail configurado pela instituição para enviar links de recuperação de senha e, quando o recurso está ativado, códigos de acesso.

**6.4.** Ao acionar um contato de emergência, o sistema pode abrir o discador ou um serviço de mensagens, como o WhatsApp. Ao abrir o WhatsApp, o link informa ao serviço o número do contato. A comunicação segue as regras do serviço escolhido.

**6.5.** Os dados também podem ser fornecidos a autoridades, quando a lei exigir.

**6.6. Transferências internacionais.** Pode haver tratamento de dados fora do Brasil, conforme a localização e a operação dos serviços de hospedagem, e-mail, backup ou suporte usados pela instituição. Quando houver transferência internacional, a instituição informa os dados necessários para entendê-la, como o país de destino, a finalidade e os serviços envolvidos, e adota as garantias aplicáveis. Para as fontes e os ícones das páginas, veja a seção 9. <!-- Remover a frase anterior junto com o item 9.3 (TASK-778). --> [LGPD, art. 33, e regulamentação da ANPD](https://www.gov.br/anpd/pt-br/assuntos/assuntos-internacionais/transferencia-internacional-de-dados).

## 7. Por quanto tempo os dados são guardados

**7.1.** Os registros clínicos e de cuidado são mantidos pelo tempo que a instituição precisa para prestar o cuidado e cumprir os prazos legais de guarda de prontuários e registros sanitários.

**7.2.** Ao excluir uma conta, uma ficha de residente ou funcionário e determinados registros clínicos ou operacionais, o sistema retira o registro das telas de uso diário e o mantém no banco de dados. A remoção de uma foto desvincula a imagem do cadastro e solicita a exclusão do arquivo da instalação. Cópias de segurança podem conservar a imagem conforme os prazos de guarda adotados.

**7.3.** O sistema preserva o histórico de uma instituição encerrada. A consulta às evoluções de enfermagem dessa instituição pelo relatório exige que um administrador tenha recebido uma permissão específica.

**7.4.** O sistema programa uma limpeza diária das sessões expiradas. Para os registros de auditoria, incluindo os endereços IP que eles contenham, e para o registro de erros, a instituição define o prazo de guarda. O sistema não faz a exclusão automática dos registros de auditoria.

**7.5.** Ao encerrar o tratamento, a instituição elimina os dados pessoais, observadas as hipóteses de conservação do art. 16 da LGPD. Quando cabível, pode adotar a anonimização, que deve impedir a identificação da pessoa pelos meios razoavelmente disponíveis. Trocar o nome por um código que ainda permite identificar a pessoa mantém o caráter pessoal dos dados.

## 8. Segurança

**8.1.** O sistema oferece acesso por e-mail e senha, código por e-mail quando ativado, sessões com limite de inatividade e duração máxima, e permissões por papel. As regras de separação dos dados por instituição estão na cláusula 4.3 dos Termos de Uso. O sistema registra em auditoria operações específicas, como determinadas consultas e alterações de prontuário, alergias, evoluções de enfermagem e medicamentos. Na configuração padrão, os arquivos de foto ficam em uma pasta pública do servidor: quem tiver o endereço de uma foto consegue abri-la sem entrar no sistema. Os nomes dos arquivos são gerados ao acaso e difíceis de adivinhar, mas isso não substitui um controle de acesso. Para restringir o acesso a esses arquivos, a instituição precisa configurar a proteção na hospedagem.

**8.2.** A instituição é responsável pela segurança do ambiente, incluindo servidor, rede, HTTPS, atualizações, proteção dos arquivos e cópias de segurança. Se um incidente puder causar risco ou dano relevante às pessoas afetadas, a instituição deve comunicá-lo a elas e à ANPD conforme as regras aplicáveis. [LGPD, art. 48, e Regulamento de Comunicação de Incidente de Segurança](https://bibliotecadigital.mj.gov.br/bitstream/1/12879/2/RES_ANPD_2024_15.html).

## 9. Páginas públicas e armazenamento no navegador

**9.1.** As páginas públicas podem ser acessadas sem cadastro. O aplicativo não inclui ferramentas de análise de audiência ou de publicidade. O login do aplicativo usa uma chave de acesso (token) guardada no navegador, sem cookie de sessão para autenticar as chamadas à API.

**9.2.** O navegador guarda no dispositivo a preferência de idioma. Para quem entra no sistema, guarda também a chave de acesso e preferências de uso, como o menu recolhido e as vias de administração de medicamentos usadas recentemente. Durante o login com código, a aba guarda temporariamente o identificador da tentativa, seu prazo e informações para reenvio. Limpar os dados do site no navegador remove essas informações do dispositivo.

**9.3.** Nesta versão, as páginas usam o **Google Fonts** para exibir textos e ícones. Ao solicitar esses recursos, o navegador envia ao Google seu endereço IP e informações técnicas. Esses dados podem ser tratados fora do Brasil (veja o item 6.6). [Política de Privacidade do Google](https://policies.google.com/privacy?hl=pt-BR). <!-- Exibir este item enquanto a versão instalada solicitar recursos ao Google Fonts. Remover na versão que efetivamente servir as fontes locais (TASK-778). -->

**9.4.** O servidor que hospeda a instalação pode registrar dados técnicos de acesso, como endereço IP, data e hora, conforme a configuração de quem opera a instalação.

## 10. Direitos dos titulares

**10.1.** Os arts. 17 a 22 da LGPD permitem que você exerça, entre outros, os seguintes direitos.

- **Confirmar e acessar.** Saber se a instituição trata seus dados pessoais e pedir acesso a eles.
- **Corrigir.** Pedir a correção de dados incompletos, incorretos ou desatualizados.
- **Pedir anonimização, bloqueio ou eliminação.** Fazer esse pedido quando os dados forem desnecessários, excessivos ou tratados em desacordo com a LGPD.
- **Pedir portabilidade.** Solicitar a transferência dos dados a outro fornecedor, conforme a regulamentação aplicável e respeitados os segredos comercial e industrial.
- **Saber com quem os dados foram compartilhados.** Pedir a identificação das entidades públicas e privadas que receberam os dados em compartilhamento.
- **Decidir sobre o consentimento.** Saber se pode recusar o consentimento e quais são as consequências da recusa. Quando o tratamento se baseia no consentimento, você pode revogá-lo e pedir a eliminação dos dados, observadas as hipóteses legais de conservação.
- **Opor-se ao tratamento.** Apresentar oposição quando a instituição estiver tratando dados com dispensa de consentimento e em desacordo com a LGPD.

**10.2.** Faça o pedido pelo canal de contato da instituição indicado na seção 1. Para confirmação ou acesso aos dados, o art. 19 da LGPD prevê resposta imediata em formato simplificado ou, no caso de declaração completa, resposta em até 15 dias a partir do pedido. Os demais pedidos seguem as regras e os prazos aplicáveis a cada direito.

**10.3.** Se você já procurou a instituição e entende que seu pedido não foi atendido adequadamente, pode [apresentar uma petição à ANPD](https://www.gov.br/anpd/pt-br/canais_atendimento/cidadao-titular-de-dados/denuncia-peticao-de-titular-referente-lgpd).

**10.4.** O titular pode fazer o pedido pessoalmente ou por meio de representante legalmente constituído.

## 11. Revisões, idioma e contato

**11.1.** Esta Política pode ser revisada em novas versões do sistema. Cada instalação mostra o texto que acompanha a versão instalada, identificado pela data da revisão.

**11.2.** Esta Política tem versões em português e em inglês. Em caso de divergência, **prevalece a versão em português**.

**11.3.** Dúvidas sobre o tratamento de dados devem ser enviadas à instituição que opera a instalação (seção 1).

---

*Kalea Senior — Software livre para gestão de ILPIs*
