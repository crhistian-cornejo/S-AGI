import { useAtom } from "jotai";
import {
  IconFileText,
  IconFileTypePdf,
  IconMessage,
  IconNotes,
  IconTable,
} from "@tabler/icons-react";
import { activeTabAtom } from "@/lib/atoms";
import { cn } from "@/lib/utils";

type PageNavProps = {
  className?: string;
};

const NAV_ITEMS = [
  { id: "chat", label: "Chat", icon: IconMessage },
  { id: "excel", label: "Hojas", icon: IconTable },
  { id: "doc", label: "Documentos", icon: IconFileText },
  { id: "pdf", label: "PDFs", icon: IconFileTypePdf },
  { id: "ideas", label: "Notas", icon: IconNotes },
] as const;

export function PageNav({ className }: PageNavProps) {
  const [activeTab, setActiveTab] = useAtom(activeTabAtom);

  return (
    <div className={cn("space-y-0.5", className)}>
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={cn(
              "w-full flex items-center gap-2 rounded-md px-2 py-1 text-[13px] transition-colors",
              isActive
                ? "bg-muted text-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted/50",
            )}
          >
            <Icon size={16} className="shrink-0" />
            <span className="truncate">{item.label}</span>
          </button>
        );
      })}
    </div>
  );
}
