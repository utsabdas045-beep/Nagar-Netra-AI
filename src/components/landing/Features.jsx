import {
  Building2,
  Copy,
  MapPin,
  Radar,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

const FEATURES = [
  {
    icon: ScanLine,
    title: "AI image triage",
    body: "A YOLOv8 model checks each photograph for potholes, garbage and faulty streetlights and returns a suggestion with a confidence value. The citizen's own report is always kept beside it.",
  },
  {
    icon: ShieldCheck,
    title: "Verification before consequence",
    body: "An AI suggestion is never treated as fact. Only an authority decision moves a report to verified, and only verified, active hazards change a route.",
  },
  {
    icon: MapPin,
    title: "One hazard map",
    body: "Markers by category, severity colours and review status on an OpenStreetMap canvas. Every marker shows its report time and how fresh it is.",
  },
  {
    icon: Copy,
    title: "Duplicate detection",
    body: "Nearby reports of the same kind within a short time window are flagged as possible duplicates. Nothing is deleted. A reviewer links or keeps them.",
  },
  {
    icon: Radar,
    title: "Hazard-aware route scoring",
    body: "Candidate routes are scored on travel time plus a penalty for verified hazards near the path. The planner explains why it recommends one route.",
  },
  {
    icon: Building2,
    title: "Authority console",
    body: "A review queue with the photo, the AI suggestion, a status trail and notes. Hotspot and category charts help reviewers decide what to fix first.",
  },
];

export default function Features() {
  return (
    <section className="border-b border-border/70">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="eyebrow">What the platform does</p>
          <h2 className="mt-3 font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
            Civic reports and route planning, in one loop.
          </h2>
          <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">
            A report is only the start. CivicLens 360 connects what citizens see to what reviewers verify and to the
            routes people compare.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <div
                key={feature.title}
                className="group rounded-2xl border border-border/80 bg-card/40 p-6 transition-colors hover:border-primary/40 hover:bg-card/70"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <h3 className="mt-5 font-heading text-[15px] font-semibold">{feature.title}</h3>
                <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{feature.body}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
