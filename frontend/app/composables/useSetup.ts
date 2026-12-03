export type CatalogModel = {
  id: string;
  name: string;
  note: string;
  input_price: number;
  output_price: number;
  cost_per_game: number | null;
  seconds_per_question: number | null;
};

export const costLabel = (model: CatalogModel) =>
  model.cost_per_game === null ? "cost not measured" : `about $${model.cost_per_game.toFixed(4)} a game`;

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
  models: CatalogModel[];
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
