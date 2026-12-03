import { useEffect, useState, type FormEvent } from "react";
import { api, Problem } from "../api/client";
import { useGame } from "../game/state/store";

const COMPUTER = "computer";
const OTHER = "__other__";

const TAGS: Record<string, string> = {
  practice: "Free · built-in answers",
  google: "Needs a key · some free use",
  openai: "Needs a key · paid",
  anthropic: "Needs a key · paid",
  ollama: "Free · runs on this computer",
  compatible: "Your own service address",
};

const LINK_TEXT: Record<string, string> = { ollama: "Download Ollama" };

const FIELD = "w-full rounded-sm border border-white/15 bg-black/30 px-3 py-2 text-sm text-parchment placeholder:text-ash/60 focus:border-tungsten/70 focus:outline-none";

const messageOf = (error: unknown) => (error instanceof Problem ? error.message : "The lab systems ran into a problem.");

export const WardenPanel = ({ onBack }: { onBack: () => void }) => {
  const status = useGame((state) => state.warden);
  const mine = status?.mine ?? null;
  const [choice, setChoice] = useState(mine?.provider ?? COMPUTER);
  const [address, setAddress] = useState(mine?.base_url ?? "");
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [model, setModel] = useState(mine?.model ?? "");
  const [models, setModels] = useState<string[] | null>(null);
  const [typing, setTyping] = useState(false);
  const [busy, setBusy] = useState<"models" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    api.warden().then((fresh) => useGame.getState().set({ warden: fresh })).catch(() => undefined);
  }, []);

  const provider = status?.providers.find((item) => item.id === choice);
  const savedKey = mine?.provider === choice && !mine.key_lost ? mine.key_hint : null;
  const hasKey = !provider || provider.key !== "required" || Boolean(key.trim() || savedKey);
  const hasAddress = !provider || provider.address !== "required" || Boolean(address.trim());
  const needsModel = Boolean(provider && provider.id !== "practice");
  const canFind = needsModel && hasKey && hasAddress && busy === null;
  const canSave = busy === null && (!needsModel || (hasKey && hasAddress && Boolean(model.trim())));

  const findModels = async (id: string, typedKey: string, typedAddress: string) => {
    setBusy("models");
    setError(null);
    try {
      const found = await api.wardenModels({ provider: id, api_key: typedKey.trim(), base_url: typedAddress.trim() });
      setModels(found);
      setTyping(found.length === 0);
      setModel((current) => (found.length === 0 || found.includes(current) ? current : ""));
      if (found.length === 0) setError("The service listed no chat models. Type the model's exact name.");
    } catch (problem) {
      setError(messageOf(problem));
      setTyping(true);
    } finally {
      setBusy(null);
    }
  };

  const pick = (id: string) => {
    const same = mine?.provider === id;
    setChoice(id);
    setKey("");
    setShowKey(false);
    setModels(null);
    setTyping(false);
    setError(null);
    setNotice(null);
    setModel(same ? mine.model : "");
    setAddress(same ? mine.base_url : "");
    const option = status?.providers.find((item) => item.id === id);
    const ready = option && option.id !== "practice" && (option.key !== "required" || (same && mine.key_hint && !mine.key_lost))
      && (option.address !== "required" || (same && mine.base_url));
    if (ready) void findModels(id, "", same ? mine.base_url : "");
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSave) return;
    setBusy("save");
    setError(null);
    setNotice(null);
    try {
      const fresh = choice === COMPUTER
        ? await api.clearWarden()
        : await api.saveWarden({ provider: choice, model: model.trim(), api_key: key.trim(), base_url: address.trim() });
      useGame.getState().set({ warden: fresh });
      setKey("");
      setShowKey(false);
      setNotice(`Saved. The Warden now answers with ${fresh.active.label}.`);
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setBusy(null);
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
        The Warden answers your questions with an AI service. Choose one, and enter your key if it needs one. Your choice is saved with your account.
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
            <div role="radiogroup" aria-label="AI service" className="space-y-1.5">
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
                  Use the AI service set up for this computer: <span className="text-parchment">{status.computer.label}</span>.
                  {status.computer.practice && " That is practice mode: free, and it knows the common questions, but it can miss unusual ones."}
                </p>
              )}
              {provider && (
                <p className="text-sm leading-relaxed text-parchment/85">
                  {provider.about}
                  {provider.key_url && (
                    <> <a href={provider.key_url} target="_blank" rel="noopener noreferrer" className="whitespace-nowrap text-tungsten underline-offset-4 hover:underline">
                      {LINK_TEXT[provider.id] ?? "Get a key"} ↗
                    </a></>
                  )}
                </p>
              )}
              {provider && provider.address !== "none" && (
                <label className="block">
                  <span className="text-xs tracking-[0.22em] text-tungsten uppercase">API address{provider.address === "optional" && <span className="text-ash normal-case tracking-normal"> (optional)</span>}</span>
                  <input value={address} onChange={(event) => { setAddress(event.target.value); setModels(null); }} maxLength={300} spellCheck={false} autoComplete="off"
                    placeholder={provider.default_address ?? "https://openrouter.ai/api/v1"} className={`${FIELD} mt-1.5`} />
                </label>
              )}
              {provider && provider.key !== "none" && (
                <label className="block">
                  <span className="text-xs tracking-[0.22em] text-tungsten uppercase">API key{provider.key === "optional" && <span className="text-ash normal-case tracking-normal"> (optional)</span>}</span>
                  <span className="mt-1.5 flex gap-2">
                    <input type={showKey ? "text" : "password"} value={key} onChange={(event) => { setKey(event.target.value); setModels(null); }} maxLength={400}
                      spellCheck={false} autoComplete="off" placeholder={savedKey ? `Saved key ${savedKey}. Leave blank to keep it.` : "Paste your key here"} className={FIELD} />
                    <button type="button" onClick={() => setShowKey(!showKey)} className="shrink-0 rounded-sm border border-white/15 px-3 text-xs text-ash hover:text-parchment">{showKey ? "Hide" : "Show"}</button>
                  </span>
                </label>
              )}
              {needsModel && (
                <div>
                  <div className="flex items-end justify-between gap-3">
                    <span className="text-xs tracking-[0.22em] text-tungsten uppercase">Model</span>
                    <button type="button" disabled={!canFind} onClick={() => void findModels(choice, key, address)} className="text-xs text-tungsten underline-offset-4 hover:underline disabled:text-ash/50 disabled:no-underline">
                      {busy === "models" ? "Asking the service…" : models ? "Refresh the list" : "Find models"}
                    </button>
                  </div>
                  {models && models.length > 0 && !typing ? (
                    <select value={model} onChange={(event) => (event.target.value === OTHER ? setTyping(true) : setModel(event.target.value))} className={`${FIELD} mt-1.5`}>
                      <option value="">Choose a model</option>
                      {models.map((name) => <option key={name} value={name}>{name}</option>)}
                      <option value={OTHER}>Another model: type its name…</option>
                    </select>
                  ) : (
                    <input value={model} onChange={(event) => setModel(event.target.value)} maxLength={120} spellCheck={false} autoComplete="off"
                      placeholder={!hasAddress ? "Enter the address first, then find models" : !hasKey ? "Enter the key first, then find models" : "Find models, or type the exact name"}
                      className={`${FIELD} mt-1.5`} />
                  )}
                  <p className="mt-1.5 text-xs text-ash">Smaller models (names with flash, mini or haiku) answer faster and cost less.</p>
                </div>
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
            {busy === "save" ? (needsModel ? "Testing the connection…" : "Saving…") : choice === COMPUTER ? "Use this setting" : choice === "practice" ? "Use practice mode" : "Save and test"}
          </button>
          <button type="button" className="game-button" onClick={onBack}>Back</button>
        </div>
        <p className="mt-4 max-w-2xl text-xs leading-relaxed text-ash">
          Your key is stored encrypted on this computer and is never shown again. Saving sends one short test message to the service, and every question you ask the Warden is one more, which the service may charge for.
        </p>
      </div>
    </form>
  );
};
