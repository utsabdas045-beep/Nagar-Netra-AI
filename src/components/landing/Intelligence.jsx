import { CheckCircle2, Cpu, GitBranch, Layers, ScanLine, TriangleAlert } from "lucide-react";
import { StatusBadge } from "@/components/hazard/Badges";

const STEPS = [
  { n: "01", t: "Citizen reports", d: "Photo, category, description and a map pin. GPS is optional: the pin can be placed by hand. New reports start as pending review." },
  { n: "02", t: "AI triage and duplicate check", d: "The image gets a suggested category and confidence. Nearby similar reports are flagged, never deleted." },
  { n: "03", t: "Authority review", d: "An administrator verifies, rejects or marks a duplicate. Every status change is written to an audit trail." },
  { n: "04", t: "Routing reacts", d: "Verified, active hazards add cost to routes that pass near them. Everything else is ignored." },
];

const LABELS = [
  { t: "User-reported", d: "Submitted by a citizen, not yet checked." },
  { t: "AI-suggested", d: "Machine-generated category and confidence." },
  { t: "Admin-verified", d: "Confirmed by a reviewer. Can affect routes." },
  { t: "Stale", d: "Past its expiry, no longer a current obstruction." },
  { t: "Simulated", d: "Demo record, never a live report." },
];

export default function Intelligence() {
  return (
    <>
      <section className="border-b border-border/70 bg-card/20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-2 lg:items-start">
            <div>
              <p className="eyebrow">AI hazard detection</p>
              <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                A second pair of eyes, never the final word.
              </h2>
              <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">
                Each uploaded photograph is analysed to suggest a category and severity. The result is stored beside
                the report, marked as machine-generated, and shown to reviewers as a suggestion only.
              </p>

              <ul className="mt-7 space-y-3.5">
                {[
                  "Structured output: category, severity, confidence and visible findings.",
                  "A suggestion can never verify a report on its own.",
                  "A low-confidence detection never closes or blocks a road.",
                  "A YOLOv8 detector finds potholes, garbage and faulty streetlights in the photo and returns boxes with confidence.",
                  "If a model or its weights are unavailable, the interface says so and falls back to the citizen's chosen category.",
                ].map((line) => (
                  <li key={line} className="flex gap-2.5 text-[13px] leading-relaxed text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {line}
                  </li>
                ))}
              </ul>

              <div className="mt-8 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/[0.06] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-300">
                    <ScanLine className="h-3.5 w-3.5" /> Live
                  </div>
                  <p className="mt-2 text-[13px] font-medium">Image triage</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                    Runs on the server against the uploaded photograph.
                  </p>
                </div>
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-4">
                  <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em] text-amber-300">
                    <TriangleAlert className="h-3.5 w-3.5" /> Config state
                  </div>
                  <p className="mt-2 text-[13px] font-medium">YOLO road-hazard detector</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                    Runs as a separate service. It needs the trained best.pt file and the DETECTOR_URL setting. Without them the interface reports it as unavailable.
                  </p>
                </div>
              </div>
            </div>

            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
                <div className="flex items-center gap-2 text-[12px] font-medium">
                  <Cpu className="h-3.5 w-3.5 text-primary" />
                  Example triage output
                </div>
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-amber-300">
                  AI-suggested
                </span>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-background/50 px-4 py-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Suggested category</p>
                    <p className="mt-1 text-[14px] font-medium">Pothole</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Severity</p>
                    <p className="mt-1 text-[14px] font-medium text-orange-300">High</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                    <span>Confidence</span>
                    <span className="font-mono text-[11px] text-foreground">0.82</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div className="h-full w-[82%] rounded-full bg-primary" />
                  </div>
                </div>

                <div className="rounded-xl border border-border/70 bg-background/50 p-4">
                  <p className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Visible findings</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {["Surface depression", "Exposed aggregate", "Wet patch"].map((f) => (
                      <span key={f} className="rounded-md border border-border bg-secondary/60 px-2 py-1 font-mono text-[11px]">
                        {f}
                      </span>
                    ))}
                  </div>
                </div>

                <pre className="overflow-x-auto rounded-xl border border-border/70 bg-[#050a14] p-4 font-mono text-[11px] leading-relaxed text-muted-foreground">
{`{
  "category": "pothole",
  "severity": "high",
  "confidence": 0.82,
  "requires_human_review": true
}`}
                </pre>

                <div className="flex items-center justify-between border-t border-border/70 pt-3">
                  <span className="text-[11px] text-muted-foreground">Report status remains</span>
                  <StatusBadge status="pending" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-[0.95fr_1.05fr] lg:items-center">
            <div className="panel overflow-hidden">
              <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
                <div className="flex items-center gap-2 text-[12px] font-medium">
                  <GitBranch className="h-3.5 w-3.5 text-primary" />
                  Route comparison
                </div>
                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
                  simulated example
                </span>
              </div>
              <div className="divide-y divide-border/60">
                {[
                  { name: "Via Outer Ring Road", time: "18 min", dist: "9.4 km", hazards: 0, best: true },
                  { name: "Via MG Road", time: "24 min", dist: "7.1 km", hazards: 2 },
                  { name: "Via Station Road", time: "31 min", dist: "11.2 km", hazards: 1 },
                ].map((route) => (
                  <div key={route.name} className="flex items-center gap-3 px-4 py-3.5">
                    <span className={`grid h-8 w-8 place-items-center rounded-lg border ${route.best ? "border-primary/40 bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}>
                      <Layers className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-medium">{route.name}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">
                        {route.dist} · {route.time}
                      </p>
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        route.hazards === 0
                          ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                          : "border-amber-400/30 bg-amber-400/10 text-amber-300"
                      }`}
                    >
                      {route.hazards === 0 ? "No verified hazards near path" : `${route.hazards} verified hazards nearby`}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-border/70 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
                Scoring penalises verified, active hazards inside a buffer around the route. It never promises a road
                is safe or that a route is the fastest.
              </div>
            </div>

            <div>
              <p className="eyebrow">Hazard-aware routing</p>
              <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
                Routes that account for what has been verified.
              </h2>
              <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">
                Candidate routes come from a routing provider. Each is scored against hazards that are verified, still
                active and near the path. A hazard awaiting review is a claim, not a fact, so it never closes a road.
                If no alternative exists or the routing service is down, the planner says so.
              </p>

              <div className="mt-6 space-y-2 rounded-xl border border-border/70 bg-card/40 p-4 font-mono text-[11.5px] leading-relaxed text-muted-foreground">
                <p>
                  <span className="text-foreground">RouteCost</span> = wT·TravelTime + wH·HazardPenalty + wD·Distance
                </p>
                <p>
                  <span className="text-foreground">Risk</span> = Severity × Freshness × Confidence × RoadImpact
                </p>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 text-[12px]">
                <div className="rounded-xl border border-border/70 bg-card/40 p-4">
                  <p className="font-medium text-foreground">Counts against a route</p>
                  <p className="mt-1.5 text-muted-foreground">Verified · Assigned · In progress</p>
                </div>
                <div className="rounded-xl border border-border/70 bg-card/40 p-4">
                  <p className="font-medium text-foreground">Never blocks a route</p>
                  <p className="mt-1.5 text-muted-foreground">Pending · Rejected · Duplicate · Resolved · Expired</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-border/70 bg-card/20">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
          <p className="eyebrow">How it works</p>
          <h2 className="mt-3 max-w-xl font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Four steps, each one auditable.
          </h2>
          <div className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-border/80 bg-border/70 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.n} className="bg-card/70 p-6">
                <span className="font-mono text-[11px] text-primary">{step.n}</span>
                <h3 className="mt-3 font-heading text-[15px] font-semibold">{step.t}</h3>
                <p className="mt-2 text-[12.5px] leading-relaxed text-muted-foreground">{step.d}</p>
              </div>
            ))}
          </div>

          <div className="mt-10">
            <p className="text-[13px] font-medium">Labels you will see on every record</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {LABELS.map((l) => (
                <div key={l.t} className="rounded-xl border border-border/70 bg-card/40 p-4">
                  <p className="text-[12.5px] font-medium">{l.t}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{l.d}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
