export type SetupStatus = {
  done: boolean;
  key_hint: string | null;
  key_from: "environment" | "settings" | null;
  model: string;
  default_model: string;
  email: string | null;
  mail_host: string | null;
  mail_port: number | null;
  reset: boolean;
  key_url: string;
  servers: Record<string, { host: string; port: number }>;
};

export const useSetup = () => {
  const status = useState<SetupStatus | null>("setup-status", () => null);

  const load = async (force = false): Promise<SetupStatus | null> => {
    if (status.value && !force) return status.value;
    try {
      status.value = await apiFetch<SetupStatus>("/setup");
    } catch {
      return status.value;
    }
    return status.value;
  };

  return { status, load };
};
