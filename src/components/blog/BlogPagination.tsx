import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Plain numbered pagination via `?page=` — no client state needed, so the
 * grid stays a fully static/server-rendered page (content only changes on
 * deploy, per the loader's own caching rationale).
 */
export function BlogPagination({
  currentPage,
  totalPages,
}: {
  currentPage: number;
  totalPages: number;
}) {
  if (totalPages <= 1) return null;

  const pageHref = (page: number) => (page <= 1 ? "/blog" : `/blog?page=${page}`);

  return (
    <nav
      aria-label="Seiten"
      className="mt-10 flex items-center justify-center gap-1"
    >
      <PaginationLink
        href={pageHref(currentPage - 1)}
        disabled={currentPage <= 1}
        aria-label="Vorherige Seite"
      >
        <ChevronLeft className="size-4" />
      </PaginationLink>

      {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
        <PaginationLink
          key={page}
          href={pageHref(page)}
          isActive={page === currentPage}
        >
          {page}
        </PaginationLink>
      ))}

      <PaginationLink
        href={pageHref(currentPage + 1)}
        disabled={currentPage >= totalPages}
        aria-label="Nächste Seite"
      >
        <ChevronRight className="size-4" />
      </PaginationLink>
    </nav>
  );
}

function PaginationLink({
  href,
  isActive,
  disabled,
  children,
  ...props
}: {
  href: string;
  isActive?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
} & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  const className = cn(
    "flex size-9 items-center justify-center rounded-lg text-sm font-medium transition-colors",
    isActive
      ? "bg-primary text-primary-foreground"
      : "text-muted-foreground hover:bg-muted hover:text-foreground",
    disabled && "pointer-events-none opacity-40",
  );

  if (disabled) {
    return (
      <span className={className} aria-disabled="true">
        {children}
      </span>
    );
  }

  return (
    <Link href={href} className={className} {...props}>
      {children}
    </Link>
  );
}
