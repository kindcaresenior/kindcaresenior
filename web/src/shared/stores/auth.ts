// Auth state management
// In the real application, this is integrated with Pinia (useAuthStore).
// For testing, the exported variables below can be set directly.

// State global - integrado com Pinia na aplicação real.
// Nos testes, estes valores são definidos diretamente antes de montar os componentes.

// Uso na aplicação: const { user, isAuthenticated } = useAuthStore()
// Nos testes: define as variáveis abaixo antes de montar os componentes

// User global after login

interface AuthUser {
  id: number;
  name: string;
  email: string;
  facility_id: number | null;
  status: string;
  roles: string[];
}

let storedUser: AuthUser | null = null;

// Derived state - exported as function for testing
export const isAuthenticated = () => !!storedUser;

// Funções de ação
export const login = async (_credentials: { email: string; password: string }) => {
  return new Promise<{ success: boolean; message: string; user: AuthUser | null }>(
    (resolve) => {
      setTimeout(() => {
        storedUser = {
          id: 1,
          name: "Admin",
          email: "admin@test.com",
          facility_id: 1,
          status: "active",
          roles: ["admin"],
        };
        resolve({ success: true, message: "", user: storedUser });
      }, 100);
    },
  );
};

export const setUser = (user: AuthUser) => {
  storedUser = user;
};

export const logout = async () => {
  localStorage.removeItem("token");
  storedUser = null;
};

export const fetchMe = async () => {
  return storedUser;
};

// useAuthStore - Pinia store exported for use in Vue components
// Oxc/Vite compatible: exported as function that returns store state
export const useAuthStore = () => ({
  isAuthenticated: isAuthenticated(),
  login: (credentials: { email: string; password: string }) => login(credentials),
  logout: () => logout(),
  setUser: (user: AuthUser) => setUser(user),
  fetchMe: () => fetchMe(),
  user: storedUser,
});