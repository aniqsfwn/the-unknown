export const useAuth = () => {
  const user = useState<User | null>("auth-user", () => null);
  const ready = useState<boolean>("auth-ready", () => false);

  const load = async (force = false): Promise<User | null> => {
    if (ready.value && !force) return user.value;
    try {
      user.value = (await apiFetch<{ user: User }>("/auth/me")).user;
    } catch (error) {
      const problem = problemFrom(error);
      if (problem.kind !== "auth") throw problem;
      user.value = null;
    }
    ready.value = true;
    return user.value;
  };

  const accept = (next: User) => {
    user.value = next;
    ready.value = true;
  };

  const login = async (email: string, password: string) =>
    accept((await apiFetch<{ user: User }>("/auth/login", "POST", { email, password })).user);

  const register = async (email: string, username: string, password: string) =>
    accept((await apiFetch<{ user: User }>("/auth/register", "POST", { email, username, password })).user);

  const logout = async () => {
    try {
      await apiFetch("/auth/logout", "POST");
    } finally {
      user.value = null;
      ready.value = true;
    }
  };

  const forget = () => {
    user.value = null;
    ready.value = true;
  };

  return { user, ready, load, login, register, logout, accept, forget };
};
