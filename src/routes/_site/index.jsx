import { useEffect, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRight, Siren, TriangleAlert } from "lucide-react";
import Hero from "@/components/landing/Hero";
import StatsStrip from "@/components/landing/StatsStrip";
import Features from "@/components/landing/Features";
import Intelligence from "@/components/landing/Intelligence";
import { Button } from "@/components/ui/button";
import { SAMPLE_STATS } from "@/lib/sampleData";
import { getPlatformStats } from "@/lib/server-fns";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    meta: [
      { title: "CivicLens 360 — Road hazard reporting and hazard-aware routes" },
      {
        name: "description",
        content:
          "Report road hazards with a photo and a pin, let AI suggest a category, and compare routes that account for verified hazards. A prototype for citizens and authorities.",
      },
    ],
  }),
  component: LandingPage,
});

function LandingPage() {
  const [stats, setStats] = useState(SAMPLE_STATS);

  useEffect(() => {
    let alive = true;
    getPlatformStats()
      .then((data) => alive && setStats(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <>
      <Hero />
      <StatsStrip stats={stats} />
      <Features />
      <Intelligence />

      <section className="border-b border-border/70">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
          <div className="flex gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.06] p-5">
            <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div className="text-[13px] leading-relaxed text-muted-foreground">
              <p className="font-medium text-foreground">This is a prototype, not an emergency service.</p>
              <p className="mt-1.5">
                In a real emergency, call your local emergency number (112 in India) first. CivicLens 360 does not
                dispatch ambulances, guarantee the fastest route, or confirm that a road is clear. A road with no
                reports is not a road known to be safe. Route suggestions are decision support only, and every
                hazard shows its report time, verification status and freshness.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-50" />
        <div className="relative mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 lg:py-24">
          <h2 className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            One verified report can change the route someone takes.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[14px] leading-relaxed text-muted-foreground">
            It takes under a minute. Add a photo, drop a pin, and the report joins the queue the city reviews. If
            GPS is off, place the pin by hand.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="h-11 gap-2 rounded-full bg-accent px-6 text-accent-foreground hover:bg-accent/90">
              <Link to="/report">
                <Siren className="h-4 w-4" />
                Report a hazard
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 gap-2 rounded-full px-6">
              <Link to="/route-planner">
                Compare routes
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
