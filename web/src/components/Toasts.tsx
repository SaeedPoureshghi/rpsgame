import { chain } from "../config";
import { dismiss, useToasts } from "../toasts";

export function Toasts() {
  const explorer = chain.blockExplorers?.default.url;
  return (
    <div className="toasts" role="status" aria-live="polite">
      {useToasts().map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span className="toast-icon">{t.kind === "pending" ? <i className="spinner" /> : t.kind === "success" ? "🎉" : "💥"}</span>
          <span>
            {t.text}
            {t.hash && explorer && (
              <>
                {" "}
                <a href={`${explorer}/tx/${t.hash}`} target="_blank" rel="noreferrer">
                  View
                </a>
              </>
            )}
          </span>
          <button className="icon-button" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
