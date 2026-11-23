import { Footer } from "@/components/layout/Footer";

/**
 * Wraps every route except the full-screen map ((map) is its own group with
 * no footer — the map fills the viewport and a footer would just sit under
 * the fold, unreachable without scrolling a page that doesn't scroll).
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Footer />
    </>
  );
}
