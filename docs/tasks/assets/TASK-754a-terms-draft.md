<!-- Texto sugerido para a TASK-754a (versão em português, que prevalece), revisão de 09/12/2026. Já aplica as decisões D1 a D6 da task; a cláusula 4.4 entrou com a TASK-754b. -->

# Termos de Uso — Kalea Senior

**Rascunho — revisão de 9 de dezembro de 2026**

Estes Termos de Uso descrevem as condições para operar e utilizar o **Kalea Senior**, software livre de gestão para Instituições de Longa Permanência para Idosos (ILPIs).

Eles têm duas partes:

- a **Parte I** é dirigida à **instituição** que instala e opera o sistema;
- a **Parte II** é dirigida às **pessoas que usam o sistema** com uma conta criada pela instituição.

O texto mostrado nesta página acompanha a versão do sistema instalada. A data acima identifica a revisão do texto.

---

# Parte I — Para a instituição que opera o sistema

## 1. O que é o Kalea Senior

**1.1.** O Kalea Senior é um software livre que ajuda a equipe da ILPI a registrar, organizar e acompanhar informações de residentes e da rotina de cuidado: prontuário, sinais vitais, evoluções de enfermagem, alergias, prescrições, administração e estoque de medicamentos, nutrição e hidratação, escalas da equipe, alas e contatos de emergência.

**1.2.** O sistema é instalado no servidor da própria instituição, que passa a operá-lo. Neste texto, **instituição** é a ILPI que opera a instalação.

**1.3.** O Kalea Senior é uma ferramenta de registro e organização. **Ele não substitui o julgamento clínico** de médicos, enfermeiros, nutricionistas e demais profissionais, nem a responsabilidade técnica e legal da instituição pelos cuidados prestados.

**1.4.** O Kalea Senior **não é um dispositivo médico**: não faz diagnósticos e não indica tratamentos. Toda conduta assistencial é decidida pelos profissionais habilitados e pela instituição.

## 2. Licença e marca

**2.1.** O código-fonte do Kalea Senior é distribuído sob a **GNU Affero General Public License, versão 3 ou qualquer versão posterior (AGPL-3.0-or-later)**. A licença define os direitos de usar, estudar, modificar e redistribuir o código. O texto oficial está em https://www.gnu.org/licenses/agpl-3.0.html.

**2.2.** Quem modificar o sistema e o oferecer a outras pessoas pela rede deve disponibilizar o **código-fonte correspondente da versão modificada** às pessoas que interagem com ela pela rede, como exige a licença.

**2.3.** O software é fornecido **no estado em que se encontra**, sem garantia de qualquer tipo, inclusive de adequação a uma finalidade específica ou de funcionamento ininterrupto, nos termos da licença.

**2.4.** A licença cobre o código, não a marca. O nome **Kalea Senior**, o logotipo e a identidade visual não podem ser usados para identificar versões modificadas ou serviços de terceiros, nem para sugerir endosso do projeto, sem autorização expressa.

## 3. Papéis e acessos

**3.1.** O acesso ao sistema é controlado por **papéis**. Cada pessoa vê e faz apenas o que o seu papel permite. A separação entre instituições segue as regras da cláusula 4.3.

| Papel | O que pode fazer hoje |
|---|---|
| **Administrador** | Configura a instituição, as alas e as contas de usuário; cadastra funcionários; tem acesso aos registros clínicos, aos medicamentos, à nutrição, às escalas, aos contatos de emergência e aos relatórios. |
| **Enfermeiro** | Registra e atualiza prontuário, alergias, prescrições, sinais vitais, evoluções de enfermagem e medicamentos; registra a administração de doses; organiza as escalas da equipe; consulta os contatos de emergência. |
| **Enfermeiro-chefe** | Tudo o que o enfermeiro faz e, além disso, mantém os contatos de emergência e os plantões. |
| **Cuidador** | Consulta o prontuário, as alergias e as prescrições; registra a administração de doses, evoluções (com sinais vitais), refeições e hidratação; consulta a própria escala e os contatos de emergência. |
| **Nutricionista** | Elabora as prescrições nutricionais; acompanha refeições, hidratação e os indicadores de nutrição; consulta dados de residentes necessários à nutrição. |
| **Cozinha** | Acessa a produção de refeições e as restrições alimentares necessárias ao preparo, sem acesso ao prontuário clínico. |
| **Médico** | Por enquanto, consulta os contatos de emergência e os plantões de emergência. O acesso clínico do médico ainda não está disponível. |
| **Familiar** | O papel existe, mas ainda não dá acesso a dados de residentes. |

**3.2.** A instituição atribui a cada pessoa o papel compatível com a função e a habilitação profissional dela, dando apenas o acesso necessário (princípio do menor privilégio).

**3.3.** Uma instituição encerrada no sistema tem o histórico preservado. Esse histórico só pode ser consultado, no relatório de evoluções de enfermagem, por um administrador que tenha recebido uma permissão específica para isso.

## 4. Dados pessoais e dados de saúde (LGPD)

**4.1.** O sistema trata dados pessoais e **dados pessoais sensíveis** de saúde, nos termos da Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais — LGPD): identificação dos residentes, histórico de saúde, alergias, medicamentos, prescrições, sinais vitais, evoluções de enfermagem e registros de alimentação e hidratação, além de dados da equipe.

**4.2.** A instituição é a **controladora** desses dados. Cabe a ela:

- garantir que todo tratamento tenha base legal válida, conforme os arts. 7º e 11 da LGPD, como a tutela da saúde e o cumprimento de obrigação legal ou regulatória;
- informar os residentes, seus responsáveis e a equipe sobre as finalidades do tratamento e sobre os direitos previstos nos arts. 17 a 22 da LGPD;
- atender aos pedidos dos titulares, respeitados os prazos legais de guarda de prontuários e registros sanitários;
- indicar o encarregado pelo tratamento de dados pessoais, quando a lei exigir.

**4.3.** O sistema separa os dados de cada instituição:

- **dados de residentes e registros clínicos:** cada pessoa acessa apenas os da própria instituição. A única exceção é a consulta ao histórico de instituições encerradas descrita na cláusula 3.3;
- **cadastros de usuários e funcionários:** o administrador pode escolher a instituição ao listar, cadastrar e alterar esses cadastros, para organizar a equipe entre as unidades;
- **alas:** o administrador pode listar e criar alas de outra instituição; consultar uma ala, alterá-la ou excluí-la só é possível na própria instituição;
- os demais papéis trabalham apenas na própria instituição.

**4.4.** O tratamento de dados pelo sistema está descrito na [Política de Privacidade](/privacidade).

## 5. Segurança e auditoria

**5.1.** O sistema oferece, entre outros, os seguintes recursos de segurança:

- acesso com e-mail e senha, com sessões que expiram após um período sem uso ou um prazo máximo;
- verificação do papel da pessoa em cada operação;
- registro de auditoria em operações específicas com dados de saúde, como consultas e alterações de prontuário, alergias, evoluções de enfermagem e medicamentos, com quem fez, data e hora;
- separação dos dados por instituição;
- validação dos dados informados.

**5.2.** A instituição é responsável pela segurança do ambiente onde o sistema funciona: servidor, banco de dados, rede, certificado de segurança (HTTPS), controle de acesso físico e lógico, atualizações e **backups regulares e testados**.

**5.3.** Em caso de incidente de segurança que possa causar risco ou dano relevante aos titulares, a instituição, como controladora, adota as medidas de contenção e faz as comunicações devidas à Autoridade Nacional de Proteção de Dados (ANPD) e às pessoas afetadas, nos termos da LGPD.

## 6. Responsabilidades da instituição

**6.1.** A instituição responde pelo conteúdo registrado no sistema, pela veracidade e atualização das informações e pela conformidade dos registros com as normas técnicas e éticas de cada profissão.

**6.2.** A instituição deve garantir, entre outras coisas, que:

- a administração de cada dose seja registrada por quem a realizou, no momento em que foi feita;
- as evoluções, os sinais vitais e os registros de alimentação e hidratação reflitam o estado real do residente;
- as prescrições, os contatos de emergência e as escalas sejam mantidos atualizados;
- os alertas do sistema, como doses atrasadas e estoque baixo, sejam acompanhados pela equipe.

**6.3.** O acionamento de contatos de emergência pelo sistema usa o telefone ou os aplicativos de mensagem do próprio dispositivo. Ele depende de sinal, de conexão e da ação de quem está no local.

**6.4.** A instituição apresenta estes Termos às pessoas a quem dá acesso ao sistema e pode completá-los com regras internas próprias, desde que compatíveis com eles.

## 7. Limitação de responsabilidade

**7.1.** Na medida permitida pela lei e pela licença, os autores e colaboradores do Kalea Senior não respondem por danos decorrentes do uso ou da impossibilidade de uso do sistema, incluindo perda de dados por falta de backup, falhas de infraestrutura ou de conexão, erros de registro ou decisões clínicas tomadas pela equipe.

**7.2.** O funcionamento do sistema depende de fatores fora do software, como servidor, rede, energia elétrica e manutenção do ambiente, que são responsabilidade da instituição.

**7.3.** Serviços de instalação, suporte ou manutenção, quando contratados, são regidos por contrato próprio entre as partes, e não por estes Termos.

---

# Parte II — Para quem usa o sistema

## 8. Sua conta

**8.1.** A sua conta é criada pela instituição. Ela é **pessoal e intransferível**.

**8.2.** Não compartilhe sua senha com ninguém, nem com colegas da mesma equipe. O que for registrado com a sua conta fica em seu nome. Nas operações auditadas (cláusula 5.1), o que você consulta ou altera também entra no registro de auditoria.

**8.3.** Se perceber uso indevido da sua conta, troque a senha e avise a instituição imediatamente. Em **Configurações**, você pode ver os dispositivos conectados à sua conta e encerrar sessões.

**8.4.** A instituição pode **desativar** ou **excluir** a sua conta. Em ambos os casos, os registros feitos com ela e o registro de auditoria são preservados, para rastreabilidade clínica e legal.

## 9. Uso adequado

**9.1.** Use o sistema apenas para as atividades da sua função na instituição e acesse somente as informações necessárias para elas.

**9.2.** Registre as informações com exatidão e no momento em que acontecem. Você responde, nos limites da sua profissão, pelo que registra.

**9.3.** Mantenha sigilo sobre os dados de residentes, familiares e colegas, inclusive depois de deixar a instituição.

**9.4.** Siga também as regras internas da instituição sobre o uso do sistema.

---

# Disposições finais

## 10. Revisões destes Termos

**10.1.** Estes Termos podem ser revisados em novas versões do sistema, para acompanhar mudanças de funcionamento ou da legislação. Cada instalação mostra o texto que acompanha a versão instalada, identificado pela data da revisão.

## 11. Idioma, lei aplicável e foro

**11.1.** Estes Termos têm versões em português e em inglês. Em caso de divergência entre elas, **prevalece a versão em português**.

**11.2.** Estes Termos são regidos pelas leis da República Federativa do Brasil, em especial pela LGPD e pelas normas sanitárias aplicáveis às ILPIs.

**11.3.** Se alguma cláusula for considerada inválida, as demais continuam válidas.

**11.4.** Fica eleito o foro da comarca da sede da instituição para resolver controvérsias decorrentes do uso do sistema, salvo disposição legal em contrário.

---

*Kalea Senior — Software livre para gestão de ILPIs*
