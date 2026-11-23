import type { ReactNode } from "react";

interface LegalArticleProps {
  title: string;
  lead?: string;
  children: ReactNode;
}

/**
 * Shared shell for the static legal/info pages (Impressum, Datenschutz,
 * Kontakt, Über). Styles h2/p/ul via arbitrary-variant selectors instead of
 * the Tailwind typography plugin, which isn't installed in this project.
 */
export function LegalArticle({ title, lead, children }: LegalArticleProps) {
  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">{title}</h1>
      {lead && <p className="mt-2 text-muted-foreground">{lead}</p>}
      <div
        className="mt-8 space-y-8 text-sm leading-relaxed text-foreground/90
          [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground
          [&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_h3]:text-foreground
          [&_p]:text-muted-foreground [&_p+p]:mt-3
          [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-2
          [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5 [&_ul]:text-muted-foreground
          [&_section+section]:pt-8 [&_section]:border-t [&_section]:border-border [&_section:first-child]:border-t-0 [&_section:first-child]:pt-0"
      >
        {children}
      </div>
    </div>
  );
}
