// Auth state management
// In the real application, this is integrated with Pinia (useAuthStore).
// For testing, the exported variables below can be set directly.

// State global - integrado com Pinia na aplicação real.
// Nos testes, estes valores são definidos diretamente antes de montar os componentes.

// Uso na aplicação: const { user, isAuthenticated } = useAuthStore()
// Nos testes: define as variáveis abaixo antes de montar os componentes

// User global after login
let storedUser = null;

// Derived state
export const isAuthenticated = !!storedUser;

// Funções de ação
export const login = async (credentials: { email: string; password: string }) => {
  return new Promise<void>((resolve) => {
    setTimeout(() => {
      storedUser = {
        id: 1,
        name: "Admin",
        email: "admin@test.com",
        facility_id: 1,
        status: "active",
        roles: ["admin"],
      };
      resolve();
    }, 100);
  });
};

export const logout = async () => {
  storedUser = null;
};

export const fetchMe = async () => {
  return storedUser;
};