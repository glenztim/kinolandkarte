export type NavLeaf = { label: string; href: string };

/**
 * One entry in the header navigation.
 * - `children` set  -> renders as a dropdown (desktop) / expandable group
 *   (mobile menu); `href` is ignored. One level deep only.
 * - `href` set      -> plain link.
 * - neither         -> plain, non-interactive label.
 */
export type NavItem = {
  label: string;
  href?: string;
  children?: NavLeaf[];
};

// To add a dropdown, give an item `children`, e.g.:
//   { label: "Mehr", children: [
//       { label: "Über", href: "/ueber" },
//       { label: "Kontakt", href: "/kontakt" },
//   ] },
export const NAV_ITEMS: NavItem[] = [
  { label: "Über", href: "/ueber" },
  { label: "Blog", href: "/blog" },
  { label: "Kontakt", href: "/kontakt" },
];
