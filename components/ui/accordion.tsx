"use client";

/**
 * Accordion component untuk menampilkan tahap di list pekerjaan
 */

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "cn";

interface AccordionItemProps {
  value: string;
  trigger: React.ReactNode;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

const AccordionContext = React.createContext<{
  open: string | null;
  setOpen: (value: string | null) => void;
}>({
  open: null,
  setOpen: () => {},
});

function Accordion({ children, defaultValue }: { children: React.ReactNode; defaultValue?: string }) {
  const [open, setOpen] = React.useState<string | null>(defaultValue ?? null);

  return (
    <AccordionContext.Provider value={{ open, setOpen }}>
      <div className="space-y-1">{children}</div>
    </AccordionContext.Provider>
  );
}

function AccordionItem({
  value,
  trigger,
  children,
  defaultOpen,
}: AccordionItemProps) {
  const { open, setOpen } = React.useContext(AccordionContext);
  const isOpen = open === value || (open === null && defaultOpen);

  return (
    <div className="border rounded-md">
      <button
        type="button"
        onClick={() => setOpen(isOpen ? null : value)}
        className={cn(
          "flex w-full items-center justify-between p-3 text-sm font-medium transition-colors",
          "hover:bg-muted/50"
        )}
      >
        {trigger}
        <ChevronDown
          className={cn(
            "h-4 w-4 text-muted-foreground transition-transform duration-200",
            isOpen && "rotate-180"
          )}
        />
      </button>
      <div
        className={cn(
          "overflow-hidden transition-all duration-200",
          isOpen ? "max-h-[500px] opacity-100" : "max-h-0 opacity-0"
        )}
      >
        <div className="p-3 pt-0 border-t">{children}</div>
      </div>
    </div>
  );
}

export { Accordion, AccordionItem };
