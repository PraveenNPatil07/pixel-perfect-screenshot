import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Bookmark,
  BookOpen,
  CircleUserRound,
  Code2,
  Compass,
  GitCompareArrows,
  Github,
  LayoutDashboard,
  Menu,
  Moon,
  Search,
  Sun,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Logo } from "./reposcope-ui";
import { useSaved } from "@/lib/saved";

const navigation = [
  { to: "/" as const, name: "Overview", icon: LayoutDashboard },
  { to: "/explorer" as const, name: "Repositories", icon: BookOpen },
  { to: "/discovery" as const, name: "Contribute", icon: Compass },
  { to: "/developers" as const, name: "Developers", icon: Code2 },
  { to: "/compare" as const, name: "Compare", icon: GitCompareArrows },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { items } = useSaved();
  const searchRef = useRef<HTMLInputElement>(null);
  const [menu, setMenu] = useState(false);
  const [light, setLight] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  useEffect(() => {
    try {
      const value = localStorage.getItem("reposcope-theme") === "light";
      setLight(value);
      document.documentElement.classList.toggle("light", value);
    } catch {
      // Default to dark.
    }
  }, []);

  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        event.key === "/" &&
        !target?.matches("input, textarea, select, [contenteditable='true']")
      ) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const title =
    pathname === "/saved"
      ? "Saved items"
      : (navigation.find((item) => item.to === pathname)?.name ?? "RepoScope");

  return (
    <>
      <aside className={`app-sidebar ${menu ? "is-open" : ""}`}>
        <div className="flex h-[72px] items-center justify-between px-5">
          <Link to="/" className="brand-lockup" aria-label="RepoScope dashboard">
            <Logo />
            <span>
              RepoScope<span className="text-primary">.</span>
            </span>
          </Link>
          <Button
            size="icon"
            variant="ghost"
            className="min-[901px]:hidden"
            aria-label="Close menu"
            onClick={() => setMenu(false)}
          >
            <X />
          </Button>
        </div>

        <div className="workspace-card">
          <div className="workspace-icon">
            <Code2 className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium">Personal workspace</p>
            <p className="mt-1 flex items-center gap-1.5 text-[9px] text-muted-foreground">
              <span className="status-dot !h-1 !w-1" /> Public GitHub index
            </p>
          </div>
        </div>

        <div className="px-4">
          <p className="section-label mb-3 px-3">Intelligence</p>
          <nav aria-label="Main navigation">
            {navigation.map((item) => (
              <Button
                asChild
                key={item.to}
                variant="ghost"
                className="h-auto w-full justify-start p-0"
              >
                <Link
                  to={item.to}
                  className="nav-link"
                  activeProps={{ "data-status": "active" }}
                  activeOptions={{ exact: true }}
                >
                  <item.icon />
                  {item.name}
                </Link>
              </Button>
            ))}
          </nav>
          <div className="my-6 border-t border-border" />
          <p className="section-label mb-3 px-3">Collection</p>
          <Button asChild variant="ghost" className="h-auto w-full justify-start p-0">
            <Link to="/saved" className="nav-link" activeProps={{ "data-status": "active" }}>
              <Bookmark />
              Saved items
              {items.length > 0 && (
                <span className="ml-auto rounded-md bg-secondary px-2 py-0.5 font-mono text-[9px] text-foreground">
                  {items.length}
                </span>
              )}
            </Link>
          </Button>
        </div>

        <div className="mt-auto px-5 pb-5 pt-8">
          <div className="mb-4 flex items-center gap-2 text-[10px] text-muted-foreground">
            <span className="status-dot" /> Live public API · No account needed
          </div>
          <div className="flex items-center justify-between border-t border-border pt-4">
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 text-[11px] text-muted-foreground transition-colors hover:text-foreground"
            >
              <Github className="h-4 w-4" /> GitHub
              <ArrowUpRight className="h-3 w-3" />
            </a>
            <Button
              variant="ghost"
              size="icon"
              title={light ? "Use dark theme" : "Use light theme"}
              aria-label={light ? "Use dark theme" : "Use light theme"}
              onClick={() => {
                const value = !light;
                setLight(value);
                document.documentElement.classList.toggle("light", value);
                try {
                  localStorage.setItem("reposcope-theme", value ? "light" : "dark");
                } catch {
                  // Session preference only.
                }
              }}
            >
              {light ? <Moon /> : <Sun />}
            </Button>
          </div>
        </div>
      </aside>

      {menu && (
        <Button
          variant="ghost"
          aria-label="Dismiss menu"
          className="fixed inset-0 z-30 h-screen w-screen rounded-none bg-background/80 min-[901px]:hidden"
          onClick={() => setMenu(false)}
        />
      )}

      <div className="app-main">
        <header className="app-header">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="min-[901px]:hidden"
              aria-label="Open menu"
              onClick={() => setMenu(true)}
            >
              <Menu />
            </Button>
            <p className="truncate text-[11px] text-muted-foreground">
              Workspace
              <span className="mx-3 text-muted-foreground/40">/</span>
              <span className="text-foreground">{title}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <form
              className="relative hidden w-72 lg:block"
              onSubmit={(event) => {
                event.preventDefault();
                if (globalSearch.trim()) {
                  void navigate({
                    to: "/explorer",
                    search: { q: globalSearch.trim() },
                  });
                  setGlobalSearch("");
                }
              }}
            >
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                ref={searchRef}
                aria-label="Search GitHub"
                className="h-9 border-border bg-card pl-9 pr-9 text-[11px]"
                placeholder="Search GitHub…"
                value={globalSearch}
                onChange={(event) => setGlobalSearch(event.target.value)}
              />
              <kbd className="pointer-events-none absolute right-3 top-2 rounded border border-border px-1.5 py-0.5 font-mono text-[9px] text-muted-foreground">
                /
              </kbd>
            </form>
            <Button asChild variant="ghost" size="icon" title="Your saved items">
              <Link to="/saved" aria-label="Your saved items">
                <CircleUserRound className="text-muted-foreground" />
              </Link>
            </Button>
          </div>
        </header>
        <main className="page-content">
          {children}
          <footer className="page-footer">
            <p>Understand repositories. Discover opportunities. Build better software.</p>
            <p className="flex items-center gap-2">
              <Github className="h-3.5 w-3.5" /> Made for the open-source curious.
            </p>
          </footer>
        </main>
      </div>
    </>
  );
}
