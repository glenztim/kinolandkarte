This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Blog hero images

Every post can have an optional hero image, set in the frontmatter of `content/blog/<slug>.mdx`:

```yaml
heroImage:
  src: "blog/my-photo.jpg"      # relative to /public/images/
  alt: "Short description of the photo"
  title: "Title of the photo"   # shown as Foto: „<title>“, linked to sourceUrl
  author: "Photographer"
  license: "CC BY-SA 4.0"       # a name containing "SA" adds "(Ausschnitt ebenfalls unter …)" after changes
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/"
  sourceUrl: "https://commons.wikimedia.org/wiki/File:..."
  changes: "zugeschnitten"      # optional
```

1. Put the file in `public/images/blog/` (the folder is a convention; `src` is simply relative to `public/images/`).
2. Export it about **2560 px wide** as **JPEG, quality 75–80**. `next/image` serves smaller renditions to smaller screens, so a larger source only costs repo size.
3. Fill in every field except `changes`. While one is empty, `npm run dev` shows an orange warning in the hero's top-right corner (never in production).
4. Without `heroImage` the post gets a compact text-only header.

The shape is defined once in `src/types/blog.ts`, the hero is `src/components/blog/PostHero.tsx`, and the credit line is `src/components/blog/ImageCredit.tsx` (also used by `CinemaImage`). Hero text and body text share their left edge through `src/components/blog/postLayout.ts`; change the column widths there only.

## Credited images inside a post

For photos in the article body, add an entry to `src/lib/postImages.ts` (a template is in the comment at the top; same fields as `heroImage`) and place it in the .mdx file:

```mdx
<PostImage id="my-photo" caption="Optional visible description" />
```

It renders the photo (text-column width) with the optional `caption` above the same credit line as the hero and the IMAX photos (`Foto: „<title>“ von <author>, <license>`). An unknown id fails the build; empty credit fields show an orange warning in `npm run dev` only. A plain `![alt](/images/...)` still works but has no credit line.
