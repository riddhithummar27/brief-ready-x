"use client";

import React from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Bell, CheckCircle2, Info } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge, Button, Card } from "@/components/ui/primitives";
import { api } from "@/lib/api";

export default function NotificationsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["notifications"],
    queryFn: api.listNotifications,
  });

  const notifications = data?.notifications || [];

  return (
    <AppShell
      title="Notifications & Activity"
      subtitle="Real-time audit trail of analyses, requirement edits, exports, and snapshots"
    >
      <div className="max-w-3xl mx-auto space-y-3">
        {isLoading ? (
          <Card className="p-8 text-center text-sm text-ink-secondary">Loading activity...</Card>
        ) : notifications.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <Bell className="w-8 h-8 text-ink-secondary mx-auto" />
            <p className="text-sm text-ink-secondary">
              No activity logged in this session yet. Analyze a project or load the Live Demo to see
              events here.
            </p>
            <Link href="/analyze">
              <Button>New Analysis</Button>
            </Link>
          </Card>
        ) : (
          notifications.map((n) => (
            <Card key={n.id} className="p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                {n.severity === "success" ? (
                  <CheckCircle2 className="w-4 h-4 text-[#27B889] shrink-0 mt-0.5" />
                ) : n.severity === "warning" ? (
                  <AlertTriangle className="w-4 h-4 text-[#E9AA45] shrink-0 mt-0.5" />
                ) : (
                  <Info className="w-4 h-4 text-[#4169E1] shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="text-sm font-semibold text-ink">{n.title}</p>
                  <p className="text-xs text-ink-secondary">{n.detail}</p>
                  <p className="text-[11px] font-mono text-ink-secondary mt-1">
                    {new Date(n.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
              <Link href={`/projects/${n.project_id}`}>
                <Badge variant="blue">Open</Badge>
              </Link>
            </Card>
          ))
        )}
      </div>
    </AppShell>
  );
}
