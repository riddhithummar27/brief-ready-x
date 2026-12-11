import React from "react";
import { AuthPortal } from "@/components/auth/AuthPortal";

export default function LoginPage() {
  return <AuthPortal initialMode="signin" />;
}
