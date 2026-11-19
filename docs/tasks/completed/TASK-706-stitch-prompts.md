# Prompts do Google Stitch — módulo SOS

Use um prompt por tela. Em cada geração, cole primeiro o **Bloco base** e depois o prompt da tela. Se estiver editando uma tela que já existe no projeto do Stitch, selecione essa tela antes de enviar.

| Prompt | Tela | Substitui | Tarefa |
|---|---|---|---|
| 1 | Contatos de emergência | Parte superior de `sos-cad-template.html` | TASK-706 |
| 2 | Cadastro de contato | `sos-cad-template.html` | TASK-706 |
| 3 | Lista de plantão | Tela nova | TASK-706 |
| 4 | Painel SOS | `sos.view.template.html` | TASK-707 |

O prompt 4 assume três decisões ainda abertas: todos os funcionários, menos familiares, abrem o painel; só o médico vigente aparece, sem sobreaviso; residentes em alerta e checklist ficam para a TASK-708.

---

## Bloco base

```text
Atualize o design do KindCareSenior, sistema web de gestão para instituições de longa permanência para idosos no Brasil. Todo o texto da interface deve estar em português do Brasil.

ÁREA A GERAR
Gere somente o conteúdo da página. Não desenhe menu lateral, barra superior, barra inferior nem botão de voltar: eles já existem no aplicativo.
Gere duas versões: desktop com conteúdo de até 1152 px de largura e celular com 390 px de largura. O layout precisa continuar funcionando em 360 px, sem rolagem horizontal.

ESTILO
Visual clínico, calmo e de leitura rápida, para uso sob pressão. Hierarquia forte, pouca decoração, sem gradientes, sem ilustrações e sem cartões dentro de cartões.
Fonte: Nunito Sans. Ícones: Material Symbols Outlined.
Raio: 8 px em campos e botões, 12 px em cartões.
Sombra leve apenas em cartões: 0 1px 2px rgba(13,148,136,.06), 0 4px 12px rgba(13,148,136,.08).
Área mínima de toque no celular: 44 px. Contraste mínimo WCAG AA. Números de telefone e horários com algarismos tabulares.

CORES (use somente estas)
primary #00685F | on-primary #FFFFFF | primary-container #008378 | primary-fixed #89F5E7 | on-primary-fixed #003530
secondary #B90538 | on-secondary #FFFFFF
tertiary #825100 | on-tertiary #FFFFFF | tertiary-fixed #F2DCC8 | on-tertiary-fixed #3A1F00
error #BA1A1A | on-error #FFFFFF | error-container #FFDAD6 | on-error-container #93000A
background e surface #F9F9F8 | surface-container-lowest #FFFFFF | surface-container-low #F3F4F3 | surface-container #EEEEED | surface-container-high #E8E8E7
on-surface #1A1C1C | on-surface-variant #3D4947 | outline #6D7A77 | outline-variant #BCC9C6

USO DAS CORES
primary: ações principais e WhatsApp. secondary: somente ligação de emergência. tertiary: avisos. error: erros e falta de médico de plantão.

CONTEÚDO PROIBIDO
Não mostre status "Online", ramais internos, selos ou menções à RDC 502/ANVISA, nem frases dizendo que chamadas são gravadas ou auditadas. Não invente campos além dos descritos.
Use somente dados fictícios.
```

---

## Prompt 1 — Contatos de emergência

```text
Crie a tela "Contatos de emergência", usada para consultar e acionar contatos. Esta é a visão de quem pode gerenciar.

CABEÇALHO
Título "Contatos de emergência". Subtítulo "Consulte e acione os contatos da instituição."
Abas: "Contatos" (ativa) e "Lista de plantão".
Botão principal à direita: "Novo contato", com ícone add.

CARTÃO EM DESTAQUE: MÉDICO DE PLANTÃO AGORA
Nome: Dra. Lívia Andrade. CRM 123.456/SP. Especialidade: Geriatria.
Período: "21/11, 07:00 até 21/11, 13:00".
Botões: "Ligar" e "WhatsApp".
Ao lado ou abaixo, bloco "Próximos plantões" com:
- 21/11, 13:00 até 19:00 — Dr. Paulo Mendes, Clínica Geral
- 21/11, 19:00 até 22/11, 07:00 — Dra. Lívia Andrade, Geriatria
Link: "Ver lista de plantão".

FILTROS
Chips com contagem: Todos (6), Médicos (2), Ambulâncias (2), Hospitais (1), Familiares (1).
Controle secundário: Todos, Gerais, Vinculados a residente.

LISTA DE CONTATOS
Grade de cartões: 2 colunas no desktop e 1 no celular. Cada cartão mostra nome, tipo, ordem de acionamento ("1º a acionar", "2º a acionar" ou "3º a acionar"), telefone formatado, botões "Ligar" e "WhatsApp" e um menu com "Editar" e "Excluir". Inclua uma área recolhível "Mais detalhes".
Exemplos:
1. Dra. Lívia Andrade — Médico de plantão — 1º a acionar — CRM 123.456/SP — (11) 90000-0001
2. Dr. Paulo Mendes — Médico de plantão — 1º a acionar — CRM 654.321/SP — (11) 90000-0002
3. Ambulância Vida Rápida — Ambulância — 1º a acionar — 0800 000 0000 — detalhes: chegada em 15 a 20 minutos
4. SAMU — Ambulância — 2º a acionar — 192 — sem botão de WhatsApp
5. Hospital Central — Hospital — 1º a acionar — (11) 3000-0000 — sem botão de WhatsApp
6. Marina Costa — Familiar — 1º a acionar — (11) 90000-0003 — selo "Vinculado a residente", sem nome do residente

ESTADOS ADICIONAIS
Mostre também, como variações separadas:
- cartão de alerta em error-container: "Nenhum médico de plantão neste momento", com o link "Abrir lista de plantão";
- lista vazia: "Nenhum contato cadastrado", com o botão "Novo contato";
- visão somente leitura, sem "Novo contato" e sem o menu de editar e excluir.
```

---

## Prompt 2 — Cadastro de contato

```text
Atualize a tela "Cadastrar contato de emergência". Remova o cartão de médico de plantão, os próximos plantões, o aviso de acesso restrito e o campo "Escala de Plantão". Esta tela contém somente o formulário.

CABEÇALHO
Caminho: Contatos de emergência / Novo contato.
Título "Novo contato de emergência". Subtítulo "Preencha os dados usados no protocolo de resposta rápida."

FORMULÁRIO, EM UMA COLUNA DE ATÉ 760 PX
1. Tipo de contato * — quatro cartões selecionáveis, 4 colunas no desktop e 2 no celular:
Médico de plantão (medical_services), selecionado; Ambulância / SAMU (ambulance); Hospital / PS (local_hospital); Familiar (family_restroom).

Bloco visível somente para médico, com fundo surface-container-low:
CRM / UF * — placeholder "142.890/SP"
Especialidade médica — placeholder "Ex.: Geriatria"

2. Nome completo * — placeholder "Ex.: Dra. Lívia Andrade"
3. Telefone principal * — placeholder "(11) 90000-0000". Ajuda: "Aceita celular, fixo, 0800, 192 e 193."
4. WhatsApp — placeholder "(11) 90000-0000". Abaixo, a caixa "Mesmo número do telefone principal".
5. Vínculo com residente — campo de busca com ícone search, placeholder "Buscar residente". Valor inicial: "Todos os residentes". Ajuda: "Contatos gerais valem para toda a instituição."
6. Ordem de acionamento * — três opções lado a lado no desktop e empilhadas no celular:
"1º a acionar — Prioridade imediata", selecionada; "2º a acionar — Apoio intermediário"; "3º a acionar — Aviso complementar".

Seção recolhível "Mais detalhes (opcional)", mostrada aberta:
E-mail; Tempo médio de chegada, placeholder "Ex.: 15 a 20 minutos"; Contrato, convênio ou apólice; Observações operacionais, em área de texto.

AÇÕES
No fim do formulário: "Cancelar" (secundário) e "Salvar contato" (primário, com ícone save). No celular, os dois ocupam a largura toda.

VARIAÇÕES
Mostre também:
- tipo Familiar, sem o bloco médico e com "Residente *" obrigatório, sem a opção "Todos os residentes";
- "Mesmo número" marcado, com WhatsApp preenchido e desabilitado;
- estado de erro com as mensagens "Informe o CRM no formato 142.890/SP." e "Já existe um contato com esta ordem de acionamento.".
```

---

## Prompt 3 — Lista de plantão

```text
Crie a tela "Lista de plantão", onde a administração define qual médico responde em cada período. Cada período tem início e fim com data e hora e dura no máximo 7 dias. Pode haver mais de um médico no mesmo dia, em horários diferentes. Dois períodos não podem coincidir.

CABEÇALHO
Título "Lista de plantão". Subtítulo "Defina quem responde em cada período."
Abas: "Contatos" e "Lista de plantão" (ativa).

BLOCO "MONTAR LISTA"
Linhas editáveis, cada uma com: Médico (seletor), Início (data e hora), Fim (data e hora), duração calculada e botão de remover.
Exemplo:
- Dra. Lívia Andrade | 21/11/2026 07:00 | 21/11/2026 13:00 | 6 h
- Dr. Paulo Mendes | 21/11/2026 13:00 | 21/11/2026 19:00 | 6 h
- Dra. Lívia Andrade | 22/11/2026 07:00 | 27/11/2026 07:00 | 5 dias
No desktop, use linhas alinhadas. No celular, use um cartão por período, sem tabela com rolagem horizontal.
Botões: "Adicionar período" (secundário) e "Salvar lista" (primário).
Aviso discreto em tertiary-fixed: "Sem médico de 21/11, 19:00 até 22/11, 07:00." Esse aviso não bloqueia o salvamento.

BLOCO "PLANTÕES CADASTRADOS"
Filtros: "De" e "Até".
Lista cronológica com médico, CRM, início, fim e duração. O período em andamento tem o selo "Agora". Cada item tem as ações "Editar" e "Excluir".
Agrupe visualmente por dia quando houver mais de um período no mesmo dia.
Inclua paginação simples.

VARIAÇÕES
Mostre também:
- erros na linha: "O período coincide com outro plantão." e "O período não pode passar de 7 dias.";
- janela de edição de um período, com Médico, Início, Fim, "Cancelar" e "Salvar";
- estado sem médicos: "Cadastre um médico de plantão para montar a lista", com o botão "Novo contato";
- visão somente leitura, sem "Montar lista" e sem ações de editar e excluir.
```

---

## Prompt 4 — Painel SOS

```text
Atualize a tela "SOS e emergência". Ela é aberta em uma situação urgente: o próximo passo deve ser óbvio em poucos segundos, e o primeiro botão de ligação deve aparecer sem rolagem no celular.

REMOVA DO DESIGN ATUAL
Cabeçalho próprio e botão de voltar, status "Online", "De sobreaviso", selo RDC 502 ANVISA, ramais internos, Residentes em Alerta, Checklist de Remoção, botão "Registrar Intercorrência", portão de ambulância e o rodapé sobre chamadas gravadas.

ORDEM DA TELA
1. Título "SOS e emergência".

2. Bloco principal em secondary:
"SAMU 192" e, abaixo, "Atendimento público de urgência".
Botão grande, em largura total: "Ligar 192 agora".

3. Números públicos, em dois botões menores:
"Bombeiros 193" e "Defesa Civil 199".

4. Cartão "Médico de plantão agora":
Dra. Lívia Andrade — CRM 123.456/SP — Geriatria — até 21/11, 13:00.
Botões "Ligar" e "WhatsApp".

5. Cartão "Ambulância contratada":
Ambulância Vida Rápida — 1º a acionar — chegada em 15 a 20 minutos — Contrato 0000-KC.
Botões "Ligar 0800 000 0000" e "WhatsApp".

6. Cartão "Endereço para a ambulância":
Residencial Exemplo, Av. das Flores, 100, São Paulo, SP, 01000-000.
Botão "Copiar endereço". Mostre também o estado "Endereço copiado".

7. "Outros contatos":
Filtros com contagem: Todos (5), Médicos (2), Ambulâncias (2), Hospitais (1).
Lista compacta com nome, tipo, ordem de acionamento e botões de ícone com texto acessível para ligar e abrir WhatsApp. Não mostre WhatsApp em números públicos.
Link "Ver todos os contatos".

LAYOUT DESKTOP
Duas colunas: à esquerda, blocos 2 e 3; à direita, blocos 4 e 5. Os blocos 6 e 7 ficam abaixo, em toda a largura. A ligação de emergência continua sendo o elemento mais forte.

VARIAÇÕES
Mostre também:
- sem médico de plantão: cartão em error-container com "Nenhum médico de plantão neste momento. Ligue para o 192 se houver risco imediato.";
- falha de conexão: os números 192, 193 e 199 continuam visíveis, com o aviso "Não foi possível carregar os contatos da instituição" e o botão "Tentar novamente";
- perfil sem acesso aos contatos: somente os números públicos e a orientação "Chame a enfermagem de plantão imediatamente.".
```
