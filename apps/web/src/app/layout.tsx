import type { Metadata } from "next";
import { cookies } from "next/headers";
import "./globals.css";
import { InitialSidebarOpenProvider } from "@/components/ui/sidebar";
import { QueryClientProvider } from "./providers/QueryClientProvider";
import { StoreProvider } from "./providers/StoreProvider";
import { SyncProvider } from "./providers/SyncProvider";

export const metadata: Metadata = {
  title: "MyCalendar",
  description: "An offline-first calendar application",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cookieStore = await cookies();
  const stored = cookieStore.get("sidebar_state")?.value;
  const sidebarOpen =
    stored === "true" ? true : stored === "false" ? false : null;

  const themeInitScript = `(() => {
    try {
      const storedTheme = localStorage.getItem("theme");
      const initialTheme =
        storedTheme === "dark" || storedTheme === "light" ? storedTheme : "dark";
      document.documentElement.classList.toggle("dark", initialTheme === "dark");
    } catch {
      document.documentElement.classList.add("dark");
    }
  })();`;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <QueryClientProvider>
          <StoreProvider>
            <SyncProvider>
              <InitialSidebarOpenProvider value={sidebarOpen}>
                {children}
              </InitialSidebarOpenProvider>
            </SyncProvider>
          </StoreProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
