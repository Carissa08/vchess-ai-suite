import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { I18nProvider } from "@/lib/i18n";
import { AuthProvider } from "@/lib/auth";
import { Toaster } from "sonner";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-black text-gradient">404</h1>
        <h2 className="mt-4 text-xl font-semibold">Posisi tidak ditemukan</h2>
        <p className="mt-2 text-sm text-muted-foreground">Halaman ini tidak ada di papan.</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Kembali ke beranda
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => { reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Terjadi error tak terduga</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error ? error.message : String(error)}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }} className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90">
            Coba lagi
          </button>
          <a href="/" className="rounded-md border border-border px-4 py-2 text-sm">Beranda</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "VchessAI — Next Generation AI Chess Platform" },
      { name: "description", content: "Analisis PGN/FEN dengan Stockfish + AI, impor Chess.com & Lichess, Stalker Score, AI Coach, dan kartu profil yang bisa dibagikan." },
      { name: "author", content: "VchessAI" },
      { property: "og:title", content: "VchessAI — Next Generation AI Chess Platform" },
      { property: "og:description", content: "Analisis PGN/FEN dengan Stockfish + AI, impor Chess.com & Lichess, Stalker Score, AI Coach, dan kartu profil yang bisa dibagikan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "VchessAI — Next Generation AI Chess Platform" },
      { name: "twitter:description", content: "Analisis PGN/FEN dengan Stockfish + AI, impor Chess.com & Lichess, Stalker Score, AI Coach, dan kartu profil yang bisa dibagikan." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/8794be7c-0a49-444d-9235-73845c767e90/id-preview-82a277e2--a1f6c906-e21d-40c3-aff0-285fdf7d57f9.lovable.app-1782355930817.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/8794be7c-0a49-444d-9235-73845c767e90/id-preview-82a277e2--a1f6c906-e21d-40c3-aff0-285fdf7d57f9.lovable.app-1782355930817.png" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <head><HeadContent /></head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider>
        <AuthProvider>
          <Outlet />
          <Toaster theme="dark" position="top-right" richColors />
        </AuthProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}
