"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { DateTime } from "luxon";

export default function Home() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to default route: /month/{today}
    const today = DateTime.now().toISODate() ?? "";
    router.replace(`/month/${today}`);
  }, [router]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background">
      <div>Redirecting...</div>
    </div>
  );
}
