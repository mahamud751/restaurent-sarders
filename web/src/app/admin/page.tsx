"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";
import { homeForRole } from "@/lib/roles";
import { Spinner } from "@/components/ui";

export default function AdminIndex() {
  const role = useAuth((s) => s.user?.role);
  const router = useRouter();
  useEffect(() => {
    if (role) router.replace(homeForRole(role));
  }, [role, router]);
  return (
    <div className="flex h-full items-center justify-center">
      <Spinner />
    </div>
  );
}
