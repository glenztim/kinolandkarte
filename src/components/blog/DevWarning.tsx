import { cn } from "@/lib/utils";

/**
 * Visible hint for the author, shown in development only (renders nothing in
 * production). Used for missing image credits and missing cinema sources.
 */
export function DevWarning({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  if (process.env.NODE_ENV === "production") return null;

  return (
    <p
      role="alert"
      className={cn(
        "rounded-md border-2 border-dashed border-amber-400 bg-amber-400/10 px-3 py-2 text-xs font-semibold text-amber-300",
        className,
      )}
    >
      {`Nur in der Entwicklung sichtbar: `}
      {children}
    </p>
  );
}
