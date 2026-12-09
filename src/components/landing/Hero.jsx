import { Link } from "@tanstack/react-router";
import { ArrowRight, MapPin, Radar, ShieldCheck, Siren } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/hazard/Badges";
import { SAMPLE_FEED } from "@/lib/sampleData";
import { categoryMeta } from "@/lib/hazardMeta";

export default function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-border/70">
      <div className="pointer-events-none absolute inset-0 grid-backdrop opacity-70" />
      <div className="pointer-events-none absolute -top-56 left-1/2 h-96 w-[46rem] -translate-x-1/2 rounded-full bg-primary/10 blur-[110px]" />

      <div className="relative mx-auto grid max-w-7xl gap-14 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.06fr_0.94fr] lg:items-center lg:pb-24 lg:pt-20">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
              <Radar className="h-3 w-3" />
              CivicLens 360
            </span>
            <span className="rounded-full border border-border px-3 py-1 text-[11px] font-medium text-muted-foreground">
              Prototype
            </span>
          </div>

          <h1 className="mt-6 font-heading text-[2.6rem] font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Road hazards,
            <br />
            <span className="text-primary">verified and mapped</span> before the next journey.
          </h1>

          <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
            Citizens report potholes, waterlogging and road damage with a photo and a pin. AI suggests a category, an
            administrator verifies it, and the route planner compares alternatives that account for confirmed
            hazards.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-11 gap-2 rounded-full bg-accent px-6 text-accent-foreground hover:bg-accent/90">
              <Link to="/report">
                <Siren className="h-4 w-4" />
                Report a hazard
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 gap-2 rounded-full border-border bg-transparent px-6 hover:bg-secondary">
              <Link to="/map">
                <MapPin className="h-4 w-4" />
                Explore live map
              </Link>
            </Button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              Only verified hazards affect routes
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Radar className="h-3.5 w-3.5 text-primary" />
              Human review of AI results
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              OpenStreetMap data
            </span>
          </div>
        </div>

        <SignalPanel />
      </div>
    </section>
  );
}

function SignalPanel() {
  const verified = SAMPLE_FEED.filter((i) => i.status === "verified").length;
  const pending = SAMPLE_FEED.filter((i) => i.status === "pending").length;
  const metrics = [
    { k: "Shown", v: SAMPLE_FEED.length },
    { k: "Verified", v: verified },
    { k: "Awaiting review", v: pending },
  ];

  return (
    <div className="relative">
      <div className="absolute -inset-3 -z-10 rounded-[2rem] bg-gradient-to-b from-primary/15 to-transparent blur-2xl" />
      <div className="panel overflow-hidden shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="text-[12px] font-medium">Example incident stream</span>
          </div>
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
            demo data
          </span>
        </div>

        <ul className="divide-y divide-border/60">
          {SAMPLE_FEED.map((item) => {
            const meta = categoryMeta(item.category);
            const Icon = meta.icon;
            return (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border"
                  style={{ borderColor: `${meta.color}44`, background: `${meta.color}14` }}
                >
                  <Icon className="h-4 w-4" style={{ color: meta.color }} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium">{meta.label}</p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">{item.area}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={item.status} />
                  <span className="font-mono text-[10px] text-muted-foreground">{item.time}</span>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="grid grid-cols-3 divide-x divide-border/60 border-t border-border/70 bg-background/40 text-center">
          {metrics.map((m) => (
            <div key={m.k} className="px-2 py-3.5">
              <p className="font-heading text-lg font-semibold tabular-nums">{m.v}</p>
              <p className="mt-0.5 text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{m.k}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between rounded-xl border border-border/70 bg-card/40 px-4 py-2.5">
        <span className="text-[11px] text-muted-foreground">Simulated records. The live map shows real reports.</span>
        <Link to="/map" className="inline-flex items-center gap-1 text-[11px] font-medium text-primary">
          Live map <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
