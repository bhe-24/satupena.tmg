import * as React from "react";
import { HomeHeroShell } from "@/components/home/HomeHeroShell";
import { HomeLiveSections } from "@/components/home/HomeLiveSections";
import { NewYearBanner } from "@/components/home/NewYearBanner";

export default function HomePage() {
  return (
    <div className="mx-auto max-w-6xl px-3.5 pt-3.5 sm:px-6 sm:pt-6">
      <NewYearBanner />
      <React.Suspense
        fallback={
          <div className="h-40 animate-pulse rounded-[18px] bg-[#d6eafa]" />
        }
      >
        <HomeHeroShell />
      </React.Suspense>

      <React.Suspense fallback={null}>
        <HomeLiveSections />
      </React.Suspense>
    </div>
  );
}
