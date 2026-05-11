import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import API from '../utils/api';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

const ACTIVITY_LEVELS = [
  { value: 'sedentary', label: 'Sedentary (desk job, no exercise)' },
  { value: 'lightly_active', label: 'Lightly Active (1-3 days/week)' },
  { value: 'moderately_active', label: 'Moderately Active (3-5 days/week)' },
  { value: 'very_active', label: 'Very Active (6-7 days/week)' },
  { value: 'extra_active', label: 'Extra Active (athlete)' },
];

export default function Signup() {
  const [form, setForm] = useState({
    name: '', email: '', password: '', age: '', height: '', weight: '',
    goal_weight: '', gender: 'male', activity_level: 'moderately_active',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const nav = useNavigate();

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const submit = async e => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await API.post('/auth/signup', {
        ...form,
        age: +form.age, height: +form.height, weight: +form.weight,
        goal_weight: +form.goal_weight,
      });
      await login(form.email, form.password);
      nav('/dashboard');
    } catch (err) {
      setError(err.response?.data?.detail || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-left">
        <div className="auth-hero">
          <div className="hero-icon">🌿</div>
          <h1 className="hero-title">Start Your Journey</h1>
          <p className="hero-sub">Get a personalized calorie plan, ML-based South Indian food recommendations, and daily tracking.</p>
          <div className="hero-features">
            {['BMI & BMR Calculation', 'KNN Diet Recommendations', 'Weight Prediction', 'Visual Progress Charts'].map(f => (
              <div key={f} className="hero-feature">✓ {f}</div>
            ))}
          </div>
        </div>
      </div>

      <div className="auth-right">
        <div className="auth-card wide">
          <h2 className="auth-title">Create Account</h2>
          <p className="auth-sub">Fill in your details to get started</p>

          {error && <div className="auth-error">{error}</div>}

          <form onSubmit={submit} className="auth-form">
            <div className="grid-2">
              <div>
                <label className="label">Full Name</label>
                <input className="input" value={form.name} onChange={set('name')} placeholder="Arjun Kumar" required />
              </div>
              <div>
                <label className="label">Email</label>
                <input className="input" type="email" value={form.email} onChange={set('email')} placeholder="you@email.com" required />
              </div>
            </div>

            <div>
              <label className="label">Password</label>
              <input className="input" type="password" value={form.password} onChange={set('password')} placeholder="Minimum 6 characters" minLength={6} required />
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Age</label>
                <input className="input" type="number" value={form.age} onChange={set('age')} placeholder="25" min={10} max={100} required />
              </div>
              <div>
                <label className="label">Gender</label>
                <select className="input" value={form.gender} onChange={set('gender')}>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Height (cm)</label>
                <input className="input" type="number" value={form.height} onChange={set('height')} placeholder="170" min={100} max={250} required />
              </div>
              <div>
                <label className="label">Current Weight (kg)</label>
                <input className="input" type="number" value={form.weight} onChange={set('weight')} placeholder="70" min={20} max={300} required step="0.1" />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label className="label">Goal Weight (kg)</label>
                <input className="input" type="number" value={form.goal_weight} onChange={set('goal_weight')} placeholder="65" min={20} max={300} required step="0.1" />
              </div>
              <div>
                <label className="label">Activity Level</label>
                <select className="input" value={form.activity_level} onChange={set('activity_level')}>
                  {ACTIVITY_LEVELS.map(a => <option key={a.value} value={a.value}>{a.label}</option>)}
                </select>
              </div>
            </div>

            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '14px' }} disabled={loading}>
              {loading ? 'Creating Account...' : 'Create Account & Start →'}
            </button>
          </form>

          <p className="auth-link">Already have an account? <Link to="/login">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
