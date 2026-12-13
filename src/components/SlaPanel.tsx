import type { HazardReport } from '../types/hazard';

export default function SlaPanel({ report }: { report: HazardReport }) {
  if (!report.slaDeadline) return null;
  const closed = ['Resolved', 'Rejected', 'Duplicate'].includes(report.status);
  const hours = Math.round((Date.parse(report.slaDeadline) - Date.now()) / 3_600_000);
  return (
    <div className="my-3 rounded-lg border border-white/10 bg-[#0B1220] p-3 text-xs text-slate-300 space-y-2">
      <div className={report.overdue ? 'font-semibold text-red-400' : ''}>
        SLA due {new Date(report.slaDeadline).toLocaleString()}
        {!closed && (hours >= 0 ? ` · ${hours} h left` : ` · overdue by ${-hours} h`)}
        {report.escalated && ' · Escalated'}
        {closed && report.overdue && ' · Missed SLA'}
      </div>
      {report.duplicateOf && <div className="text-amber-300">Possible duplicate of {report.duplicateOf}</div>}
      {report.repairImageUrl && (
        <figure>
          <img src={report.repairImageUrl} alt="After repair" className="max-h-48 rounded-md" />
          <figcaption className="mt-1">After-repair photo · {report.repairVerified ? 'verified' : 'awaiting verification'}</figcaption>
        </figure>
      )}
    </div>
  );
}
