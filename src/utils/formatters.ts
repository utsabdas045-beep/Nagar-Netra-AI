import { HazardCategory, HazardSeverity, ReportStatus } from '../types/hazard';

export function getSeverityColorHex(severity: HazardSeverity): string {
  switch (severity) {
    case 'Critical':
      return '#EF4444';
    case 'High':
      return '#F59E0B';
    case 'Medium':
      return '#EAB308';
    case 'Low':
      return '#22C55E';
  }
}

export function getSeverityTextClass(severity: HazardSeverity): string {
  switch (severity) {
    case 'Critical':
      return 'text-red-400';
    case 'High':
      return 'text-amber-400';
    case 'Medium':
      return 'text-yellow-300';
    case 'Low':
      return 'text-emerald-400';
  }
}

export function getStatusTextClass(status: ReportStatus): string {
  switch (status) {
    case 'Verified':
      return 'text-teal-400';
    case 'Pending':
      return 'text-amber-400';
    case 'Assigned':
      return 'text-blue-400';
    case 'In Progress':
      return 'text-sky-300';
    case 'Resolved':
      return 'text-emerald-400';
    case 'Rejected':
      return 'text-red-400';
    case 'Duplicate':
      return 'text-slate-400';
  }
}

export function categoryLabel(category: HazardCategory | 'All'): string {
  const names: Partial<Record<HazardCategory, string>> = {
    Pothole: 'Potholes', 'Road damage': 'Road Cracks', 'Broken Streetlight': 'Broken Streetlights',
    'Broken Traffic Signal': 'Broken Traffic Signals', 'Road obstruction': 'Road Obstructions', Other: 'Other Emergencies',
  };
  return category === 'All' ? category : (names[category] ?? category);
}

export function getCategoryIconLabel(category: HazardCategory): string {
  switch (category) {
    case 'Broken Streetlight':
      return 'Lighting';
    case 'Broken Traffic Signal':
      return 'Signal Fault';
    case 'Pothole':
      return 'Surface Cavity';
    case 'Waterlogging':
      return 'Drainage / Flood';
    case 'Road damage':
      return 'Structural Asphalt';
    case 'Road obstruction':
      return 'Work Zone';
    case 'Other':
      return 'Roadway Issue';
  }
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
