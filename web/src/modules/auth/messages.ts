// Catálogo do módulo de Autenticação (`modules/auth`).
//
// Usado pela tela de login e pelo store de auth.

const ptBR = {
  auth: {
    firstAccess: {
      title: "Criar sua senha",
      instructions: "Escolha sua senha pessoal para concluir o primeiro acesso.",
      submit: "Continuar",
      signOut: "Sair",
      error: "Não foi possível concluir o primeiro acesso. Tente novamente.",
    },
    messages: {
      loginFailed: "Não foi possível entrar. Verifique seus dados.",
    },
    login: {
      welcomeBack: "Bem-vindo de volta. Acesse sua conta.",
      emailLabel: "E-mail",
      emailPlaceholder: "seu.email{'@'}exemplo.com",
      passwordLabel: "Senha",
      passwordPlaceholder: "••••••••",
      signIn: "Entrar",
      loggingIn: "Entrando...",
      showPassword: "Mostrar senha",
      hidePassword: "Ocultar senha",
      forgotPassword: "Esqueci minha senha",
    },
    code: {
      instructions: "Enviamos um código de 6 dígitos para o seu e-mail. Ele pode demorar alguns minutos; confira também a caixa de spam.",
      label: "Código de acesso",
      submit: "Confirmar código",
      submitting: "Confirmando...",
      resend: "Reenviar código",
      resendIn: "Reenviar em {seconds} s",
      resent: "Novo código enviado. Use o e-mail mais recente.",
      resendLimit: "Limite de reenvios atingido. Use o último código recebido.",
      back: "Voltar",
      cancelFailed: "Não foi possível voltar agora. Tente de novo em instantes ou confirme o código.",
      ended: "Este código não vale mais. Entre de novo com a senha.",
    },
    recovery: {
      requestTitle: "Recuperar senha",
      instructions: "Informe o e-mail da sua conta para receber um link de redefinição.",
      passwordHelp: "Mínimo de 8 caracteres.",
      resetTitle: "Redefinir senha",
      newPassword: "Nova senha",
      confirmPassword: "Confirmar nova senha",
      showConfirmation: "Mostrar confirmação",
      hideConfirmation: "Ocultar confirmação",
      mismatch: "As senhas não coincidem.",
      requestSubmit: "Enviar link",
      resetSubmit: "Redefinir senha",
      requestAgain: "Pedir um novo link",
      invalid: "Este link é inválido ou expirou.",
      sent: "Se a conta puder ser recuperada, enviaremos um link. Aguarde alguns minutos e confira também a caixa de spam.",
      error: "Não foi possível concluir a solicitação. Tente novamente.",
      saved: "Senha redefinida. Entre com sua nova senha.",
      back: "Voltar ao login",
    },
  },
};

export type AuthMessages = typeof ptBR;

const en: AuthMessages = {
  auth: {
    firstAccess: {
      title: "Create your password",
      instructions: "Choose your personal password to complete your first sign-in.",
      submit: "Continue",
      signOut: "Sign out",
      error: "Could not complete your first sign-in. Try again.",
    },
    messages: {
      loginFailed: "Could not sign in. Check your credentials.",
    },
    login: {
      welcomeBack: "Welcome back. Sign in to your account.",
      emailLabel: "Email",
      emailPlaceholder: "your.email{'@'}example.com",
      passwordLabel: "Password",
      passwordPlaceholder: "••••••••",
      signIn: "Sign in",
      loggingIn: "Signing in...",
      showPassword: "Show password",
      hidePassword: "Hide password",
      forgotPassword: "Forgot password",
    },
    code: {
      instructions: "We sent a 6-digit code to your email. It may take a few minutes; check your spam folder too.",
      label: "Access code",
      submit: "Confirm code",
      submitting: "Confirming...",
      resend: "Resend code",
      resendIn: "Resend in {seconds}s",
      resent: "A new code was sent. Use the latest email.",
      resendLimit: "Resend limit reached. Use the latest code you received.",
      back: "Back",
      cancelFailed: "Could not go back now. Try again in a moment or confirm the code.",
      ended: "This code is no longer valid. Sign in again with your password.",
    },
    recovery: {
      requestTitle: "Recover password",
      instructions: "Enter your account email to receive a password reset link.",
      passwordHelp: "At least 8 characters.",
      resetTitle: "Reset password",
      newPassword: "New password",
      confirmPassword: "Confirm new password",
      showConfirmation: "Show confirmation",
      hideConfirmation: "Hide confirmation",
      mismatch: "Passwords do not match.",
      requestSubmit: "Send link",
      resetSubmit: "Reset password",
      requestAgain: "Request a new link",
      invalid: "This link is invalid or has expired.",
      sent: "If the account is eligible, we will send a link. Wait a few minutes and check your spam folder.",
      error: "Could not complete the request. Try again.",
      saved: "Password reset. Sign in with your new password.",
      back: "Back to sign in",
    },
  },
};

export { ptBR, en };
