import { useEffect, useState, type FormEvent } from "react";
import { api, Problem, type CatalogModel } from "../api/client";
import { useGame } from "../game/state/store";

const COMPUTER = "computer";

const TAGS: Record<string, string> = {
  practice: "Free · built-in answers",
  openai: "Your own key · three models",
};

const FIELD = "w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-parchment placeholder:text-ash/60 focus:border-tungsten/70 focus:outline-none";

const messageOf = (error: unknown) => (error instanceof Problem ? error.message : "The lab systems ran into a problem.");

const costOf = (model: CatalogModel) =>
  model.cost_per_game === null ? "cost not measured" : `about $${model.cost_per_game.toFixed(4)} a game`;

const speedOf = (model: CatalogModel) =>
  model.seconds_per_question === null ? "" : `, about ${model.seconds_per_question.toFixed(1)} s per answer`;

export const WardenPanel = ({ onBack }: { onBack: () => void }) => {
  const status = useGame((state) => state.warden);
  const mine = status?.mine ?? null;
  const [choice, setChoice] = useState(mine?.provider ?? COMPUTER);
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState(mine?.model || status?.models[0]?.id || "gpt-6-luna");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.warden().then((fresh) => useGame.getState().set({ warden: fresh })).catch(() => undefined);
  }, []);

  const provider = status?.providers.find((item) => item.id === choice);
  const models = status?.models ?? [];
  const savedKey = mine?.provider === choice && !mine.key_lost ? mine.key_hint : null;
  const needsKey = provider?.key === "required";
  const canSave = !busy && (!needsKey || Boolean(key.trim() || savedKey));

  const pick = (id: string) => {
    setChoice(id);
    setKey("");
    setShowKey(false);
    setError(null);
    setNotice(null);
    setModel(mine?.provider === id && mine.model ? mine.model : models[0]?.id ?? "gpt-6-luna");
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const fresh = choice === COMPUTER
        ? await api.clearWarden()
        : await api.saveWarden({ provider: choice, model: needsKey ? model : "", api_key: key.trim() });
      useGame.getState().set({ warden: fresh });
      setKey("");
      setShowKey(false);
      setNotice(`Saved. The Warden now answers with ${fresh.active.label}.`);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(false);
    }
  };

  const options = status ? [
    { id: COMPUTER, name: "This computer's setting", tag: status.computer.label },
    ...status.providers.map((item) => ({ id: item.id, name: item.name, tag: TAGS[item.id] ?? "" })),
  ] : [];

  return (
    <form onSubmit={save} className="glass-panel rise-in scrollbar-thin max-h-[88vh] w-[min(54rem,94vw)] overflow-y-auto rounded-sm px-8 py-7">
      <h2 className="display text-4xl text-parchment">The Warden</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-parchment/80">
        Choose how the Warden answers your questions. Your choice is saved with your account.
      </p>
      {!status && <p className="pulse-soft mt-6 text-ash">Contacting the Warden…</p>}
      {status && (
        <>
          <p className="mt-3 text-sm text-ash">
            Answering now with <span className="text-parchment">{status.active.label}</span>
            {status.active.source === "computer" ? " (this computer's setting)." : " (your setting)."}
          </p>
          {mine?.key_lost && <p className="mt-2 text-sm text-ember">Your saved key can't be unlocked on this computer. Enter it again.</p>}
          <div className="mt-6 grid gap-6 md:grid-cols-[16rem_1fr]">
            <div role="radiogroup" aria-label="How the Warden answers" className="space-y-1.5">
              {options.map((option) => (
                <button key={option.id} type="button" role="radio" aria-checked={choice === option.id} onClick={() => pick(option.id)}
                  className={`block w-full rounded-sm border px-3 py-2.5 text-left transition-colors ${choice === option.id ? "border-tungsten/70 bg-tungsten/10" : "border-white/[0.07] hover:border-white/25"}`}>
                  <span className={`block text-sm ${choice === option.id ? "text-tungsten-hot" : "text-parchment"}`}>{option.name}</span>
                  <span className="block truncate text-xs text-ash">{option.tag}</span>
                </button>
              ))}
            </div>
            <div className="space-y-5">
              {choice === COMPUTER && (
                <p className="text-sm leading-relaxed text-parchment/85">
                  Use the AI set up for this computer in the game's first-run settings: <span className="text-parchment">{status.computer.label}</span>.
                </p>
              )}
              {provider && (
                <p className="text-sm leading-relaxed text-parchment/85">
                  {provider.about}
                  {provider.key_url && (
                    <> <a href={provider.key_url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-tungsten underline-offset-4 hover:underline">Get a key ↗</a></>
                  )}
                </p>
              )}
              {needsKey && (
                <label className="block">
                  <span className="text-xs tracking-[0.22em] text-tungsten uppercase">API key</span>
                  <span className="mt-1.5 flex gap-2">
                    <input type={showKey ? "text" : "password"} value={key} onChange={(event) => setKey(event.target.value)} maxLength={400}
                      spellCheck={false} autoComplete="off" placeholder={savedKey ? `Saved key ${savedKey}. Leave blank to keep it.` : "Paste your OpenAI key here"} className={FIELD} />
                    <button type="button" onClick={() => setShowKey(!showKey)} className="shrink-0 rounded-sm border border-white/15 px-3 text-xs text-ash hover:text-parchment">{showKey ? "Hide" : "Show"}</button>
                  </span>
                </label>
              )}
              {needsKey && (
                <fieldset>
                  <legend className="text-xs tracking-[0.22em] text-tungsten uppercase">Model</legend>
                  <div className="mt-1.5 space-y-1.5" role="radiogroup" aria-label="Model">
                    {models.map((item) => (
                      <button key={item.id} type="button" role="radio" aria-checked={model === item.id} onClick={() => setModel(item.id)}
                        className={`flex w-full items-baseline justify-between gap-4 rounded-sm border px-3 py-2 text-left text-sm transition-colors ${model === item.id ? "border-tungsten/70 bg-tungsten/10 text-tungsten-hot" : "border-white/[0.07] text-parchment hover:border-white/25"}`}>
                        <span>{item.name}{item.note && <span className="ml-2 text-xs text-ash">{item.note}</span>}</span>
                        <span className="shrink-0 text-xs text-ash">{costOf(item)}{speedOf(item)}</span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-1.5 text-xs text-ash">Average cost and speed from our 20-game test. OpenAI charges your account.</p>
                </fieldset>
              )}
            </div>
          </div>
        </>
      )}
      <div className="mt-7 border-t border-white/[0.08] pt-5">
        {error && <p role="alert" className="mb-3 text-sm text-ember">{error}</p>}
        {notice && <p role="status" className="mb-3 text-sm text-phosphor">{notice}</p>}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={!canSave || !status} className="inline-flex min-h-11 items-center rounded-full bg-tungsten px-6 text-sm tracking-[0.18em] text-night uppercase transition-opacity disabled:opacity-40">
            {busy ? (needsKey ? "Testing the connection…" : "Saving…") : choice === COMPUTER ? "Use this setting" : choice === "practice" ? "Use practice mode" : "Save and test"}
          </button>
          <button type="button" className="game-button" onClick={onBack}>Back</button>
        </div>
        <p className="mt-4 max-w-2xl text-xs leading-relaxed text-ash">
          Your key is stored encrypted on this computer and is never shown again. Saving sends one short test message to OpenAI, and every question you ask the Warden is one more, charged to your account.
        </p>
      </div>
    </form>
  );
};
