/**
 * Standalone chrome for the shareable registration page — intentionally separate
 * from the marketing layout so `/register` is a focused, split-screen page. The
 * page itself renders the left brand panel + right form.
 */
export default function RegisterLayout({ children }: LayoutProps<"/register">) {
  // The page is split: a maroon (.theme-lpl) left brand panel and a plain
  // white right form area. The theme is scoped to the left panel in page.tsx,
  // so the form keeps its original light look (white bg, dark text).
  return (
    <div className="theme-lpl min-h-dvh bg-background text-foreground">
      {children}
    </div>
  );
}
