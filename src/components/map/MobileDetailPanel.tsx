"use client";

import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CinemaDetailContent } from "@/components/map/CinemaDetailView";
import type { CinemaDetails } from "@/types/cinema";

interface MobileDetailPanelProps {
  cinema: CinemaDetails | null;
  isLoading: boolean;
  onBack: () => void;
}

/** Detail-mode sheet content: a pinned back button over the shared detail content. */
export function MobileDetailPanel({ cinema, isLoading, onBack }: MobileDetailPanelProps) {
  return (
    <>
      <div className="shrink-0 border-b border-white/10 px-3 pb-2">
        <Button variant="ghost" size="sm" onClick={onBack} className="w-fit">
          <ArrowLeft />
          Zurück zur Liste
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <CinemaDetailContent cinema={cinema} isLoading={isLoading} />
      </div>
    </>
  );
}
