import type { Metadata } from "next";
import "./globals.css";
import { QueryClientProvider } from "./providers/QueryClientProvider";
import { StoreProvider } from "./providers/StoreProvider";
import { SyncProvider } from "./providers/SyncProvider";

export const metadata: Metadata = {
  title: "Offline Calendar",
  description: "An offline-first calendar application",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <QueryClientProvider>
          <StoreProvider>
            <SyncProvider>
              {children}
            </SyncProvider>
          </StoreProvider>
        </QueryClientProvider>
      </body>
    </html>
  );
}
