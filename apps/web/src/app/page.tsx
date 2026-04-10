"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { readAccessToken } from "../lib/auth-store";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    if (readAccessToken()) {
      router.replace("/app");
      return;
    }
    router.replace("/login");
  }, [router]);

  return <main>正在跳转...</main>;
}
