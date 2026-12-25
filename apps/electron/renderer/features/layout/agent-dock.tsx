import { lazy, Suspense } from "react";
import { cn } from "@/lib/utils";

const AgentPanel = lazy(() =>
  import("@/features/agent/agent-panel").then((m) => ({
    default: m.AgentPanel,
  })),
);

function AgentDockFallback() {
  return (
    <div className="flex h-full items-center justify-center">
      <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
    </div>
  );
}

/** Flex sibling of the editor. Width snaps so the canvas reflows once; only the pane fades. */
export function AgentDock({ open }: { open: boolean }) {
  return (
    <aside
      className={cn("agent-dock", open && "is-open")}
      inert={!open || undefined}
      aria-hidden={!open}
      aria-label="Agente"
    >
      <div className="agent-dock-pane">
        <div className="flex min-h-0 flex-1 flex-col">
          <Suspense fallback={<AgentDockFallback />}>
            <AgentPanel />
          </Suspense>
        </div>
      </div>
    </aside>
  );
}
