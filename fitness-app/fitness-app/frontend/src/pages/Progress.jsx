import { useState, useEffect } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement,
  LineElement, BarElement, Tooltip, Legend, Filler
} from 'chart.js';
import API from '../utils/api';
import './Progress.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Tooltip, Legend, Filler);

const baseOpts = {
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#8899bb', font: { family: 'DM Sans', size: 12 } } } },
  scales: {
    x: { grid: { color: '#1a2235' }, ticks: { color: '#8899bb', font: { size: 10 } } },
    y: { grid: { color: '#1a2235' }, ticks: { color: '#8899bb', font: { size: 10 } } },
  },
};

export default function Progress() {
  const [predData, setPredData] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState(90);

  const load = async (d) => {
    setLoading(true);
    try {
      const [p, w] = await Promise.all([
        API.get(`/predict/weight?days=${d}`),
        API.get('/stats/weekly'),
      ]);
      setPredData(p.data);
      setWeekly(w.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(days); }, [days]);

  if (loading) return <div className="page"><div className="spinner" /></div>;

  const { trajectory = [], stats = {}, actual_logs = [] } = predData || {};
  const weekLogs = [...(weekly?.logs || [])].reverse();

  // Weight chart — predicted + actual
  const predLabels = trajectory.filter((_, i) => i % 5 === 0).map(t => `Day ${t.day}`);
  const predWeights = trajectory.filter((_, i) => i % 5 === 0).map(t => t.predicted_weight);

  const actualMap = {};
  actual_logs.forEach(l => { actualMap[l.date] = l.weight; });

  const weightChartData = {
    labels: predLabels,
    datasets: [
      {
        label: 'Predicted Weight',
        data: predWeights,
        borderColor: '#00e5a0',
        backgroundColor: 'rgba(0,229,160,0.06)',
        fill: true, tension: 0.4, pointRadius: 2,
      },
    ],
  };

  if (actual_logs.length > 0) {
    weightChartData.datasets.push({
      label: 'Actual Weight',
      data: actual_logs.map(l => l.weight),
      borderColor: '#ffd166',
      backgroundColor: 'rgba(255,209,102,0.15)',
      fill: false, tension: 0.3, pointRadius: 5,
    });
    weightChartData.labels = [...new Set([...predLabels, ...actual_logs.map(l => l.date?.slice(5))])];
  }

  // Calorie chart
  const calChart = {
    labels: weekLogs.map(l => l.date?.slice(5)),
    datasets: [
      {
        label: 'Consumed',
        data: weekLogs.map(l => l.calories_consumed || 0),
        backgroundColor: 'rgba(0,229,160,0.7)', borderRadius: 6, borderSkipped: false,
      },
      {
        label: 'Goal',
        data: weekLogs.map(() => weekly?.calorie_goal || 0),
        backgroundColor: 'rgba(38,51,80,0.8)', borderRadius: 6, borderSkipped: false,
      },
    ],
  };

  // Water chart
  const waterChart = {
    labels: weekLogs.map(l => l.date?.slice(5)),
    datasets: [{
      label: 'Water (L)',
      data: weekLogs.map(l => l.water_intake || 0),
      borderColor: '#00b8d4', backgroundColor: 'rgba(0,184,212,0.1)',
      fill: true, tension: 0.4, pointRadius: 4,
    }],
  };

  // Workout chart
  const workoutChart = {
    labels: weekLogs.map(l => l.date?.slice(5)),
    datasets: [{
      label: 'Workout',
      data: weekLogs.map(l => l.workout_done ? 1 : 0),
      backgroundColor: weekLogs.map(l => l.workout_done ? 'rgba(0,229,160,0.8)' : 'rgba(38,51,80,0.6)'),
      borderRadius: 6, borderSkipped: false,
    }],
  };

  return (
    <div className="page">
      <div className="flex-between mb-24">
        <div>
          <h1>Progress & Analytics</h1>
          <p className="text-muted mt-8">Your fitness journey visualized with ML-powered predictions</p>
        </div>
        <div className="days-selector">
          {[30, 60, 90].map(d => (
            <button key={d} className={`days-btn ${days === d ? 'active' : ''}`} onClick={() => setDays(d)}>
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid-4 mb-20">
        <div className="stat-card">
          <div className="stat-icon">⚖️</div>
          <div className="value" style={{ color: 'var(--accent)', fontSize: '1.6rem' }}>{stats.latest_weight || '—'} kg</div>
          <div className="label">Current Weight</div>
          {stats.total_change !== undefined && (
            <div className={`text-sm mt-8 ${stats.total_change < 0 ? 'text-accent' : 'text-muted'}`}>
              {stats.total_change > 0 ? '+' : ''}{stats.total_change} kg total
            </div>
          )}
        </div>
        <div className="stat-card">
          <div className="stat-icon">📉</div>
          <div className="value" style={{ color: 'var(--accent2)', fontSize: '1.6rem' }}>
            {stats.avg_weekly_change !== undefined ? `${stats.avg_weekly_change > 0 ? '+' : ''}${stats.avg_weekly_change}` : '—'}
          </div>
          <div className="label">Avg Weekly Change (kg)</div>
          <div className="text-sm text-muted mt-8">{stats.trend || 'No data yet'}</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🎯</div>
          <div className="value" style={{ color: 'var(--accent4)', fontSize: '1.6rem' }}>{stats.completion_pct || 0}%</div>
          <div className="label">Goal Progress</div>
          <div className="progress-bar mt-8"><div className="progress-fill" style={{ width: `${stats.completion_pct || 0}%`, background: 'var(--accent4)' }} /></div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🏋️</div>
          <div className="value" style={{ color: 'var(--accent3)', fontSize: '1.6rem' }}>
            {weekLogs.filter(l => l.workout_done).length}/{weekLogs.length}
          </div>
          <div className="label">Workouts This Week</div>
          <div className="text-sm text-muted mt-8">Days logged with workout</div>
        </div>
      </div>

      {/* Weight Prediction Chart */}
      <div className="card mb-20">
        <div className="flex-between mb-16">
          <div>
            <h3>Weight Prediction</h3>
            <p className="text-muted text-sm mt-8">ML-predicted trajectory vs actual logged weights</p>
          </div>
          <span className="badge badge-green">Adaptive KNN Model</span>
        </div>
        <div style={{ height: 280 }}>
          <Line data={weightChartData} options={baseOpts} />
        </div>
        {actual_logs.length === 0 && (
          <div className="no-actual-note">
            💡 Log your daily weight in the <strong>Tracker</strong> to see actual vs predicted comparison
          </div>
        )}
      </div>

      {/* Calorie + Water Charts */}
      <div className="grid-2 mb-20">
        <div className="card">
          <h3 className="mb-4">Calorie Intake vs Goal</h3>
          <p className="text-muted text-sm mb-16">Last 7 days comparison</p>
          <div style={{ height: 220 }}>
            <Bar data={calChart} options={baseOpts} />
          </div>
        </div>
        <div className="card">
          <h3 className="mb-4">Water Intake</h3>
          <p className="text-muted text-sm mb-16">Daily hydration tracking (Liters)</p>
          <div style={{ height: 220 }}>
            <Line data={waterChart} options={baseOpts} />
          </div>
        </div>
      </div>

      {/* Workout Consistency */}
      <div className="card">
        <h3 className="mb-4">Workout Consistency</h3>
        <p className="text-muted text-sm mb-16">Green = workout done, dark = rest day</p>
        <div style={{ height: 160 }}>
          <Bar data={workoutChart} options={{ ...baseOpts, scales: { ...baseOpts.scales, y: { ...baseOpts.scales.y, max: 1.2, ticks: { display: false } } } }} />
        </div>
      </div>
    </div>
  );
}
