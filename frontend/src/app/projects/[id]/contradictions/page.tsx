import React from "react";
import { AnalysisWorkspace } from "@/components/workspace/AnalysisWorkspace";

export default function ContradictionsPage({ params }: { params: { id: string } }) {
  return <AnalysisWorkspace projectId={params.id} initialTab="contradictory" />;
}
