import { StatusResponse } from "@rollwise/contracts";
import { useEffect, useState } from "react";
import { useTranslate } from "./language.ts";

type State =
  { kind: "loading" } | { kind: "unreachable" } | { kind: "loaded"; data: StatusResponse };

async function fetchStatus(signal: AbortSignal): Promise<StatusResponse> {
  const response = await fetch("/api/v1/status", { signal });
  if (!response.ok) throw new Error(`Status ${response.status}`);
  return StatusResponse.parse(await response.json());
}

export function StatusView({ state, onRetry }: { state: State; onRetry: () => void }) {
  const t = useTranslate();
  if (state.kind === "loading") return <p>{t("status.loading")}</p>;

  const down =
    state.kind === "loaded" ? state.data.services.filter((s) => s.status === "down").length : 0;
  return (
    <>
      {state.kind === "unreachable" ? (
        <p>{t("status.unreachable")}</p>
      ) : (
        <>
          <p>{down === 0 ? t("status.ok") : t("status.degraded", { count: down })}</p>
          <ul className="services">
            {state.data.services.map(({ name, status }) => (
              <li key={name}>
                <span>{t(`status.service.${name}`)}</span>
                <span className={status}>{t(`status.value.${status}`)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {(state.kind === "unreachable" || down > 0) && (
        <button type="button" onClick={onRetry}>
          {t("status.retry")}
        </button>
      )}
    </>
  );
}

export function StatusPanel() {
  const t = useTranslate();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    fetchStatus(controller.signal).then(
      (data) => {
        setState({ kind: "loaded", data });
      },
      () => {
        if (!controller.signal.aborted) setState({ kind: "unreachable" });
      },
    );
    return () => {
      controller.abort();
    };
  }, [attempt]);

  return (
    <section className="panel">
      <h2>{t("status.title")}</h2>
      <div aria-live="polite">
        <StatusView
          state={state}
          onRetry={() => {
            setState({ kind: "loading" });
            setAttempt((n) => n + 1);
          }}
        />
      </div>
    </section>
  );
}
