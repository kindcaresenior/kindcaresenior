export const ptBR = {
  title: "Primeiros passos",
  summary: "Como entrar no sistema, recuperar a senha, encontrar os menus e cuidar do idioma, da senha e das sessões da sua conta.",
  topics: {
    signIn: {
      title: "Entrar no sistema",
      imageAlt: "Tela de entrada do @:{'common.brand'}, com os campos E-mail e Senha, o botão Entrar e o link Esqueci minha senha.",
      steps: [
        "Abra o endereço do sistema e, na página inicial, clique em “Entrar”.",
        "Digite seu e-mail no campo “E-mail”.",
        "Digite sua senha no campo “Senha”. Para conferir o que digitou, clique no ícone de olho.",
        "Clique em “Entrar”.",
        "Se o administrador entregou uma senha provisória, entre em até 72 horas. Na tela “Criar sua senha”, escolha e confirme uma senha pessoal diferente da provisória. Se recebeu um convite por e-mail, clique no link em até 48 horas, crie a senha e depois entre com ela.",
      ],
      tip: "Esqueceu a senha? Clique em “Esqueci minha senha”, logo abaixo do botão “Entrar”.",
    },
    signInCode: {
      title: "Confirmar o código enviado por e-mail",
      steps: [
        "Se o sistema pedir um código, abra o e-mail que chegou com ele.",
        "Digite o código no campo “Código de acesso”.",
        "Clique em “Confirmar código”.",
        "Se o código não chegar, clique em “Reenviar código”, quando estiver disponível.",
        "Para voltar à senha, clique em “Voltar”.",
      ],
      tip: "O botão mostra “Reenviar em” e a contagem enquanto é preciso esperar. Confira também a caixa de spam e use sempre o código mais recente.",
    },
    forgotPassword: {
      title: "Esqueci minha senha",
      steps: [
        "Na tela de entrada, clique em “Esqueci minha senha”.",
        "Digite seu e-mail no campo “E-mail” e clique em “Enviar link”.",
        "No e-mail que chegar, clique no link para redefinir a senha.",
        "Na tela “Redefinir senha”, digite a “Nova senha”, com 8 a 64 caracteres e até 72 bytes, e repita a senha em “Confirmar nova senha”.",
        "Clique em “Redefinir senha”. Depois, entre com a nova senha.",
      ],
      tip: "Se aparecer “Este link é inválido ou expirou.”, clique em “Pedir um novo link”. Confira também a caixa de spam.",
    },
    homeDesktop: {
      title: "Encontrar o caminho no computador",
      imageAlt: "Tela inicial no computador, com o menu lateral à esquerda, o cumprimento e os cartões de resumo.",
      steps: [
        "Para voltar à tela inicial, clique em “Dashboard” no menu lateral.",
        "Para ver os nomes dos itens do menu, clique na seta dupla no topo do menu lateral.",
        "Para ver a ajuda sobre o sistema, clique no ícone de ajuda (?) no canto superior direito.",
        "Para sair, clique no ícone de saída no rodapé do menu lateral.",
      ],
      tip: "O menu mostra só as opções que o seu perfil pode abrir. Quem não vê a tela inicial completa encontra, no lugar dela, um cartão com um botão para a área do seu perfil.",
    },
    homePhone: {
      title: "Encontrar o caminho no celular",
      imageAlt: "Menu “Mais” no celular, com Emergência, Nutrição, Relatórios, a seção Administração, Configurações e o botão Sair.",
      steps: [
        "Toque em “Início” na barra de baixo para voltar à tela inicial.",
        "Para ver as outras opções, toque em “Mais” na barra de baixo.",
        "Em “Administração”, toque em “Configurações” para mudar o idioma ou a sua senha.",
        "Para sair, toque em “Sair”, no fim do menu.",
        "Para fechar o menu sem escolher nada, toque no X do topo.",
      ],
      tip: "A barra de baixo mostra até quatro atalhos, só os que o seu perfil pode abrir.",
    },
    language: {
      title: "Mudar o idioma",
      imageAlt: "Tela Configurações, com o cartão Idioma, onde se escolhe Português (BR) ou English, e o cartão Alterar senha.",
      steps: [
        "Abra “Configurações”. No computador, clique nela no menu lateral. No celular, toque em “Mais” e depois em “Configurações”.",
        "No cartão “Idioma”, clique em “Português (BR)” ou em “English”.",
      ],
      tip: "A escolha vale na hora e fica salva neste navegador. Em outro computador ou navegador, escolha o idioma de novo.",
    },
    changePassword: {
      title: "Alterar a minha senha",
      steps: [
        "Abra “Configurações” no menu.",
        "No cartão “Alterar senha”, digite a “Senha atual”.",
        "Digite a “Nova senha”, com 8 a 64 caracteres e até 72 bytes, e repita a senha em “Confirmar nova senha”.",
        "Clique em “Alterar senha”.",
      ],
      tip: "A nova senha precisa ser diferente da atual. Ao trocar a senha, os outros dispositivos conectados à sua conta são desconectados.",
    },
    sessions: {
      title: "Ver e encerrar sessões ativas",
      steps: [
        "Abra “Configurações” no menu.",
        "No cartão “Sessões ativas”, confira os dispositivos conectados à sua conta. O aparelho em que você está aparece com a marca “Este dispositivo”.",
        "Para desconectar outro aparelho, clique em “Encerrar” ao lado dele e confirme com “Encerrar”.",
        "Para desconectar todos os outros de uma vez, clique em “Encerrar todas as outras”, quando esse botão aparecer, e confirme.",
      ],
      tip: "Não reconhece um dispositivo? Troque a sua senha: isso desconecta todos os outros.",
    },
  },
};

export const en: typeof ptBR = {
  title: "Getting started",
  summary: "How to sign in, recover a password, find your way around the menus, and manage the language, password and sessions of your account.",
  topics: {
    signIn: {
      title: "Sign in to the system",
      imageAlt: "@:{'common.brand'} sign-in screen, with the Email and Password fields, the Sign in button and the Forgot password link.",
      steps: [
        "Open the system address and, on the home page, click “Sign in”.",
        "Type your email in the “Email” field.",
        "Type your password in the “Password” field. To check what you typed, click the eye icon.",
        "Click “Sign in”.",
        "If an administrator gave you a temporary password, sign in within 72 hours. On the “Create your password” screen, choose and confirm a personal password different from the temporary one. If you received an e-mail invitation, click the link within 48 hours, create the password and then sign in with it.",
      ],
      tip: "Forgot your password? Click “Forgot password”, just below the “Sign in” button.",
    },
    signInCode: {
      title: "Enter the code sent by email",
      steps: [
        "If the system asks for a code, open the email that arrived with it.",
        "Type the code in the “Access code” field.",
        "Click “Confirm code”.",
        "If the code does not arrive, click “Resend code”, when it is available.",
        "To go back to the password, click “Back”.",
      ],
      tip: "The button shows “Resend in” and a countdown while you have to wait. Check your spam folder too, and always use the latest code.",
    },
    forgotPassword: {
      title: "Forgot my password",
      steps: [
        "On the sign-in screen, click “Forgot password”.",
        "Type your email in the “Email” field and click “Send link”.",
        "In the email that arrives, click the link to reset the password.",
        "On the “Reset password” screen, type the “New password”, with 8 to 64 characters and up to 72 bytes, and type it again in “Confirm new password”.",
        "Click “Reset password”. Then sign in with the new password.",
      ],
      tip: "If “This link is invalid or has expired.” appears, click “Request a new link”. Check your spam folder too.",
    },
    homeDesktop: {
      title: "Find your way on the computer",
      imageAlt: "Home page on a computer, with the side menu on the left, the greeting and the summary cards.",
      steps: [
        "To go back to the home page, click “Dashboard” in the side menu.",
        "To see the names of the menu items, click the double arrow at the top of the side menu.",
        "To see the help about the system, click the help icon (?) in the top right corner.",
        "To sign out, click the sign-out icon at the bottom of the side menu.",
      ],
      tip: "The menu only shows the options your role can open. People who do not get the full home page find, in its place, a card with a button to the area of their role.",
    },
    homePhone: {
      title: "Find your way on the phone",
      imageAlt: "“More” menu on a phone, with Emergency, Nutrition, Reports, the Administration section, Settings and the Log out button.",
      steps: [
        "Tap “Home” in the bottom bar to go back to the home page.",
        "To see the other options, tap “More” in the bottom bar.",
        "Under “Administration”, tap “Settings” to change the language or your password.",
        "To sign out, tap “Log out” at the end of the menu.",
        "To close the menu without choosing anything, tap the X at the top.",
      ],
      tip: "The bottom bar shows up to four shortcuts, only those your role can open.",
    },
    language: {
      title: "Change the language",
      imageAlt: "Settings screen, with the Language card, where you choose Português (BR) or English, and the Change password card.",
      steps: [
        "Open “Settings”. On a computer, click it in the side menu. On a phone, tap “More” and then “Settings”.",
        "In the “Language” card, click “Português (BR)” or “English”.",
      ],
      tip: "The choice applies right away and is saved in this browser. On another computer or browser, choose the language again.",
    },
    changePassword: {
      title: "Change my password",
      steps: [
        "Open “Settings” in the menu.",
        "In the “Change password” card, type the “Current password”.",
        "Type the “New password”, with 8 to 64 characters and up to 72 bytes, and type it again in “Confirm new password”.",
        "Click “Change password”.",
      ],
      tip: "The new password must be different from the current one. Changing it signs out the other devices connected to your account.",
    },
    sessions: {
      title: "See and end active sessions",
      steps: [
        "Open “Settings” in the menu.",
        "In the “Active sessions” card, check the devices connected to your account. The device you are using is marked “This device”.",
        "To sign out another device, click “End session” next to it and confirm with “End session”.",
        "To sign out all the others at once, click “End all other sessions”, when this button appears, and confirm.",
      ],
      tip: "Don't recognize a device? Change your password: that signs out every other device.",
    },
  },
};
