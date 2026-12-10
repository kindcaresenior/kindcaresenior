// Catálogo PT-BR — mensagens de erro da API.
//
// A API é English-only (AGENTS.md): as mensagens de validação (422) chegam
// como templates do Laravel em inglês ("The cpf format is invalid.") e as
// mensagens de regra/domenio como textos fixos. Este catálogo é a tradução
// desses textos; `shared/errors.ts` faz o casamento (mensagem → chave +
// parâmetros) e nunca devolve inglês para a tela.
//
// `validation.*` sãoInterpoladas com `{field}` (rótulo em `common.fields.*`)
// e com os parâmetros que o Laravel interpola na mensagem original (`max`,
// `min`, `date`, `format`, `size`, `values`).
export default {
  errors: {
    // Mensagens de resposta da API (401/403/404/409/422) e mensagens
    // customizadas dos FormRequests — casadas por texto exato.
    api: {
      temporaryPasswordExpired: "A senha provisória venceu. Peça uma nova senha ao administrador.",
      invitationsDisabled: "O convite por e-mail não está ativo nesta instalação.",
      invitationInactiveUser: "Só um usuário ativo pode receber convite.",
      invitationPasswordSet: "Este usuário já criou a própria senha.",
      invitationPasswordProhibited: "Com o convite por e-mail, não informe senha.",
      invitationOnlyNewAccess: "O convite só é enviado ao criar um acesso novo para um funcionário ativo.",
      temporaryPasswordUnchanged: "Escolha uma senha diferente da provisória.",
      employeeEmailExists: "Já existe um funcionário com este e-mail.",
      facilityInUse:
        "Não é possível fechar: a instituição tem residentes, funcionários ou usuários ativos.",
      facilityClosed: "A instituição está fechada. Escolha outra.",
      prescriptionClosed: "Uma prescrição encerrada não pode ser reaberta. Cadastre uma nova.",
      residentDischarged:
        "O residente saiu da instituição. Não é possível cadastrar nem reativar prescrições.",
      wingFacilityRequired:
        "Escolha a unidade da ala: no formulário de funcionário, selecione a unidade e use o botão “Nova Ala”.",
      linkOwnUser: "Você não pode vincular o seu próprio usuário. Peça a outro administrador.",
      linkDeletedUser: "Este e-mail é de um usuário excluído.",
      linkOtherFacility: "Este e-mail é de um usuário de outra unidade.",
      linkAlreadyLinked: "Este e-mail já está vinculado a outro funcionário.",
      linkMismatch: "O usuário selecionado não corresponde a este e-mail.",
      linkInactiveEmployee: "Uma ficha inativa não pode ser vinculada a um usuário ativo.",
      linkUserExists: "Já existe um usuário com este e-mail.",
      nutritionalPrescriptionAlreadyClosed: "Esta prescrição dietética já está encerrada.",
      prescriptionStartInFuture: "A vigência não pode começar no futuro.",
      prescribedMealUnavailable: "A refeição prescrita está indisponível para este residente.",
      prescribedMealOutsideValidity: "A prescrição da refeição não estava vigente no horário do registro.",
      measurementAlreadyInvalidated: "Esta pesagem já foi marcada como erro.",
      measurementTooFarInFuture: "A data e hora da pesagem não podem estar mais de cinco minutos no futuro.",
      doseTooEarly: "A dose ainda não pode ser administrada.",
      doseTooEarlyAt: "Esta dose só pode ser administrada a partir das {time} ({minutes} min antes do horário).",
      scheduleTransition: "Esta dose não pode mudar para esse status; ela pode já ter sido administrada ou cancelada.",
      cancellationNotes: "Informe o motivo do cancelamento.",
      stockUnitLocked: "A unidade de estoque não pode mudar enquanto houver prescrições ou doses abertas com quantidade definida.",
      reviewDoseQuantity: "Revise a quantidade por dose ao trocar o medicamento.",
      medicationNotEligible: "O medicamento deve estar ativo e pertencer à mesma unidade do residente.",
      stockUnitChanged: "A unidade de estoque mudou. Recarregue o medicamento e revise a quantidade.",
      stockChanged: "O estoque mudou desde que foi carregado. Recarregue o medicamento e tente novamente.",
      stockDiscontinued: "Não é possível dar entrada de estoque em um medicamento descontinuado.",
      initialStockDiscontinued: "Para registrar estoque inicial, o medicamento precisa estar ativo.",
      storageLocationInactive: "O local de armazenamento precisa estar ativo.",
      storageTargetIsSource: "Escolha um armário de destino diferente do armário de origem.",
      storageTargetUnavailable: "O armário de destino precisa estar ativo e pertencer à mesma instituição.",
      storageMedicationUnlinked: "Cada medicamento precisa estar vinculado ao armário de origem.",
      storageLocationOtherFacility: "O local de armazenamento precisa ser da sua instituição.",
      stockOverflow: "O estoque resultante ultrapassa a quantidade máxima permitida.",
      expectedStockRequired: "Não foi possível confirmar o saldo atual. Recarregue o medicamento e tente novamente.",
      medicationDataChanged: "Os dados do medicamento mudaram. Recarregue e tente novamente.",
      duplicatePrn: "Esta dose SOS já foi registrada neste instante.",
      associationNotFound: "Vínculo não encontrado.",
      allergyAlreadyAssociated: "Esta alergia já está associada a este residente.",
      firstDoseTimeProhibitedWhenSos: "O horário da primeira dose deve ficar vazio quando a frequência é SOS.",
      firstDoseTimeRequiredWhenFixed: "Informe o horário da primeira dose quando a frequência é fixa.",
      frequencyTimesProhibited: "As doses por dia são calculadas pelo sistema e não devem ser enviadas.",
      frequencyTypeIn: "O tipo de frequência deve ser fixed ou sos.",
      intervalHoursIn: "O intervalo deve ser 4, 6, 8, 12, 24 ou 48 horas.",
      intervalHoursProhibitedWhenSos: "O intervalo em horas deve ficar vazio quando a frequência é SOS.",
      intervalHoursRequiredWhenFixed: "Informe o intervalo em horas quando a frequência é fixa.",
      currentPasswordIncorrect: "A senha atual está incorreta.",
      invalidCredentials: "Usuário e/ou senha inválidos.",
      loginCodeInvalid: "Código incorreto. Confira o e-mail mais recente e tente de novo.",
      loginCodeNotSent: "Não foi possível enviar o código de acesso. Tente novamente em alguns minutos.",
      passwordUnchanged: "A nova senha deve ser diferente da atual.",
      passwordIsHash: "Esta senha não pode ser usada. Escolha outra.",
      invalidData: "Dados inválidos.",
      notFound: "Registro não encontrado.",
      prnRequiresActiveSos: "Administração PRN só é permitida em prescrições SOS ativas.",
      rateLimited: "Muitas tentativas. Aguarde alguns instantes e tente novamente.",
      serverError: "Erro no servidor. Tente novamente mais tarde.",
      sessionExpired: "Sessão expirada. Faça login novamente.",
      timeout: "A requisição demorou demais. Tente novamente.",
      reportRangeTooLong: "O período do relatório pode ter no máximo 366 dias.",
      unauthorized: "Você não tem permissão para realizar esta ação.",
      // Fallback para mensagem desconhecida: preferimos uma frase localizada
      // (o texto original fica no console em dev) a english na tela.
      unknown: "Não foi possível concluir a operação.",
      validationFailed: "Verifique os campos informados e tente novamente.",
    },
    // Mensagens de validação (422). O casamento é feito pela forma do
    // template do Laravel, não pelo texto completo — por isso os parâmetros
    // (`{max}`, `{min}`, `{date}`, ...) vêm do que a API interpolate.
    validation: {
      accepted: "O campo {field} deve ser aceito.",
      after: "O campo {field} deve conter uma data posterior a {date}.",
      before: "O campo {field} deve conter uma data anterior a {date}.",
      afterOrEqual: "O campo {field} deve conter uma data igual ou posterior a {date}.",
      array: "O campo {field} deve ser uma lista.",
      beforeOrEqual: "O campo {field} deve conter uma data anterior ou igual a {date}.",
      between: "O campo {field} deve estar entre {min} e {max}.",
      boolean: "O campo {field} deve ser verdadeiro ou falso.",
      confirmed: "A confirmação de {field} não confere.",
      date: "O campo {field} não contém uma data válida.",
      dateFormat: "O campo {field} deve usar o formato {format}.",
      decimalPlaces: "O campo {field} deve ter {decimals} casas decimais.",
      email: "O campo {field} deve conter um e-mail válido.",
      image: "O campo {field} deve ser uma imagem.",
      integer: "O campo {field} deve ser um número inteiro.",
      invalid: "Verifique o campo {field}.",
      lessThan: "O campo {field} deve ser menor que {value}.",
      maxChars: "O campo {field} deve ter no máximo {max} caracteres.",
      maxKilobytes: "O arquivo do campo {field} deve ter no máximo {max} KB.",
      maxNumber: "O campo {field} deve ser no máximo {max}.",
      mimes: "O campo {field} deve ser um arquivo do tipo: {values}.",
      minChars: "O campo {field} deve ter ao menos {min} caracteres.",
      minNumber: "O campo {field} deve ser no mínimo {min}.",
      numeric: "O campo {field} deve ser um número.",
      prohibited: "O campo {field} não deve ser enviado.",
      prohibitedIf: "O campo {field} não deve ser enviado nesta situação.",
      regex: "O campo {field} tem formato inválido.",
      required: "O campo {field} é obrigatório.",
      requiredIf: "O campo {field} é obrigatório nesta situação.",
      requiredWithout: "Preencha também o campo {field}.",
      // `exists` e `in` compartilham o mesmo texto no Laravel
      // ("The selected :attribute is invalid.").
      selected: "O valor selecionado para {field} é inválido.",
      size: "O campo {field} deve ter {size} caracteres.",
      string: "O campo {field} deve ser um texto.",
      unique: "Já existe outro cadastro com este {field}.",
      validCnpj: "O campo {field} deve conter um CNPJ válido.",
    },
  },
};
