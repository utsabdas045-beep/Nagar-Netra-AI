import React from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import { DashboardSummary } from '../types/hazard';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  ArcElement,
  Tooltip,
  Legend,
  Filler
);

const CHART_TEXT_COLOR = '#94A3B8';
const GRID_COLOR = 'rgba(255, 255, 255, 0.06)';

export const CategoryDistributionChart: React.FC<{
  breakdown: DashboardSummary['categoryBreakdown'];
}> = ({ breakdown }) => {
  const labels = Object.keys(breakdown);
  const values = Object.values(breakdown);

  const data = {
    labels,
    datasets: [
      {
        data: values,
        backgroundColor: ['#3B82F6', '#14B8A6', '#EF4444', '#F59E0B', '#64748B'],
        borderColor: '#162338',
        borderWidth: 2,
      },
    ],
  };

  return (
    <div className="h-56 flex items-center justify-center">
      <Doughnut
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'right',
              labels: {
                color: '#CBD5E1',
                boxWidth: 12,
                padding: 14,
                font: { size: 12 },
              },
            },
          },
        }}
      />
    </div>
  );
};

export const WeeklyActivityChart: React.FC<{
  trend: DashboardSummary['weeklyTrend'];
}> = ({ trend }) => {
  const data = {
    labels: trend.map((t) => t.day),
    datasets: [
      {
        label: 'Submitted',
        data: trend.map((t) => t.submitted),
        borderColor: '#3B82F6',
        backgroundColor: 'rgba(59, 130, 246, 0.16)',
        tension: 0.35,
        fill: true,
        pointRadius: 3,
      },
      {
        label: 'Verified',
        data: trend.map((t) => t.verified),
        borderColor: '#14B8A6',
        backgroundColor: 'rgba(20, 184, 166, 0.08)',
        tension: 0.35,
        fill: false,
        pointRadius: 3,
      },
    ],
  };

  return (
    <div className="h-56">
      <Line
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: '#CBD5E1', boxWidth: 12, font: { size: 12 } },
            },
          },
          scales: {
            x: {
              ticks: { color: CHART_TEXT_COLOR, font: { size: 11 } },
              grid: { color: GRID_COLOR },
            },
            y: {
              beginAtZero: true,
              ticks: { color: CHART_TEXT_COLOR, stepSize: 2, font: { size: 11 } },
              grid: { color: GRID_COLOR },
            },
          },
        }}
      />
    </div>
  );
};

export const SeverityBreakdownChart: React.FC<{
  severity: DashboardSummary['severityBreakdown'];
}> = ({ severity }) => {
  const data = {
    labels: ['Critical', 'High', 'Medium', 'Low'],
    datasets: [
      {
        label: 'Incidents',
        data: [severity.Critical, severity.High, severity.Medium, severity.Low],
        backgroundColor: ['#EF4444', '#F59E0B', '#EAB308', '#22C55E'],
        borderRadius: 6,
        barThickness: 28,
      },
    ],
  };

  return (
    <div className="h-56">
      <Bar
        data={data}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: {
              ticks: { color: '#CBD5E1', font: { size: 12 } },
              grid: { display: false },
            },
            y: {
              beginAtZero: true,
              ticks: { color: CHART_TEXT_COLOR, stepSize: 1, font: { size: 11 } },
              grid: { color: GRID_COLOR },
            },
          },
        }}
      />
    </div>
  );
};

export const HotspotChart: React.FC<{
  hotspots: DashboardSummary['hotspots'];
}> = ({ hotspots }) => {
  const data = {
    labels: hotspots.map((h) => h.district),
    datasets: [
      {
        label: 'Total Reports',
        data: hotspots.map((h) => h.count),
        backgroundColor: '#3B82F6',
        borderRadius: 5,
      },
      {
        label: 'Critical / High',
        data: hotspots.map((h) => h.criticalCount),
        backgroundColor: '#EF4444',
        borderRadius: 5,
      },
    ],
  };

  return (
    <div className="h-56">
      <Bar
        data={data}
        options={{
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { color: '#CBD5E1', boxWidth: 12, font: { size: 11 } } },
          },
          scales: {
            x: {
              beginAtZero: true,
              ticks: { color: CHART_TEXT_COLOR, stepSize: 1, font: { size: 11 } },
              grid: { color: GRID_COLOR },
            },
            y: {
              ticks: { color: '#CBD5E1', font: { size: 11 } },
              grid: { display: false },
            },
          },
        }}
      />
    </div>
  );
};
