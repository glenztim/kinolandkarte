/** A keyboard key, as shown next to the buttons that have a shortcut. */
export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded border border-border bg-muted px-1 font-mono text-xs text-muted-foreground">
      {children}
    </kbd>
  );
}
