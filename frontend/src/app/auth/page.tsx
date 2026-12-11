"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AuthMode, AuthPortal } from "@/components/auth/AuthPortal";

function AuthPageInner() {
  const params = useSearchParams();
  const modeParam = params.get("mode");
  const initialMode: AuthMode =
    modeParam === "signup" || modeParam === "reset" || modeParam === "verify"
      ? modeParam
      : "signin";
  return <AuthPortal initialMode={initialMode} />;
}

export default function AuthPage() {
  return (
    <Suspense fallback={<AuthPortal initialMode="signin" />}>
      <AuthPageInner />
    </Suspense>
  );
}
