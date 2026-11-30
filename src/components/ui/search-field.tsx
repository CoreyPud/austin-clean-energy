import * as React from "react";
import { Search, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";

/**
 * Clear button that sits just outside the right edge of a search box.
 * It keeps its footprint when empty (visibility only) so the field never
 * jumps sideways while the user types.
 */
export function ClearButton({
  hasValue,
  onClear,
  label = "Clear search",
  className,
}: {
  hasValue: boolean;
  onClear: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClear}
      disabled={!hasValue}
      aria-label={label}
      title={label}
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-transparent text-muted-foreground transition-colors",
        "hover:border-border hover:bg-muted hover:text-foreground",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        !hasValue && "invisible",
        className,
      )}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

type SearchFieldProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** Accessible name; falls back to the placeholder. */
  label?: string;
  id?: string;
  /** Classes for the outer row (width / alignment). */
  className?: string;
  /** Classes for the text field itself. */
  inputClassName?: string;
  /** Classes for the clear button. */
  clearClassName?: string;
  showIcon?: boolean;
  type?: "text" | "search";
};

/** Search box with a magnifier, an X outside the field to clear it, and Escape-to-clear. */
export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  id,
  className,
  inputClassName,
  clearClassName,
  showIcon = true,
  type = "text",
}: SearchFieldProps) {
  const hasValue = value.length > 0;
  const clear = () => onChange("");

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <div className="relative min-w-0 flex-1">
        {showIcon && (
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
        )}
        <Input
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && hasValue) {
              event.preventDefault();
              clear();
            }
          }}
          placeholder={placeholder}
          aria-label={label ?? placeholder}
          className={cn(showIcon && "pl-9", inputClassName)}
        />
      </div>
      <ClearButton hasValue={hasValue} onClear={clear} className={clearClassName} />
    </div>
  );
}
