// Catálogo do módulo de Autenticação (`modules/auth`).
//
// Usado pela tela de login e pelo store de auth.

const ptBR = {
  auth: {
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
  },
};

export type AuthMessages = typeof ptBR;

const en: AuthMessages = {
  auth: {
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
  },
};

export { ptBR, en };