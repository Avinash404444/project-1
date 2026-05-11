import { useState, useEffect } from 'react';
import { Line, Doughnut } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend, Filler } from 'chart.js';
import API from '../utils/api';
import './Dashboard.css';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, ArcElement, Tooltip, Legend, Filler);

const MEAL_COLORS = { breakfast: '#ffd166', lunch: '#00e5a0', dinner: '#00b8d4', snack: '#ff6b6b' };
const MEAL_ICONS  = { breakfast: '🌅', lunch: '☀️', dinner: '🌙', snack: '🍎' };

function Ring({ pct, color, size = 80, stroke = 8, children }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const fill = (Math.min(pct, 100) / 100) * circ;
  return (
    <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--bg3)" strokeWidth={stroke}/>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
          style={{ transition: 'stroke-dasharray 0.6s ease' }}/>
      </svg>
      <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column' }}>
        {children}
      </div>
    </div>
  );
}

function MacroRing({ protein, carbs, fat }) {
  const data = { datasets: [{ data: [protein||1, carbs||1, fat||1], backgroundColor: ['#00e5a0','#00b8d4','#ffd166'], borderWidth: 0 }] };
  return (
    <div style={{ position:'relative', height:110, width:110 }}>
      <Doughnut data={data} options={{ responsive:true, maintainAspectRatio:false, cutout:'74%', plugins:{ legend:{ display:false } } }}/>
      <div style={{ position:'absolute', inset:0, display:'flex', alignItems:'center', justifyContent:'center' }}>
        <span style={{ fontSize:'0.65rem', color:'var(--text2)' }}>Macros</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [dash, setDash] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [recs, setRecs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true); setError('');
    try {
      const r = await API.get('/user/dashboard');
      setDash(r.data);
      const [w, rec] = await Promise.allSettled([
        API.get('/stats/weekly'),
        API.post('/recommend/daily-plan', {}),
      ]);
      if (w.status === 'fulfilled') setWeekly(w.value.data);
      if (rec.status === 'fulfilled') setRecs(rec.value.data);
    } catch (e) {
      const s = e?.response?.status;
      if (s === 401) setError('Session expired — please log out and back in.');
      else if (!e?.response) setError('Cannot reach backend at localhost:8000 — is it running?');
      else setError(e?.response?.data?.detail || `Server error ${s}`);
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="page" style={{textAlign:'center',paddingTop:80}}><div className="spinner"/><p style={{color:'var(--text2)',marginTop:16}}>Loading dashboard…</p></div>;

  if (error) return (
    <div className="page">
      <div className="dash-error-box">
        <div style={{fontSize:'2.5rem',marginBottom:12}}>⚠️</div>
        <h3 style={{color:'var(--accent3)',marginBottom:8}}>Dashboard failed to load</h3>
        <p style={{color:'var(--text2)',marginBottom:20,fontSize:'0.9rem'}}>{error}</p>
        <button className="btn btn-primary" onClick={load}>↻ Retry</button>
      </div>
      <div className="card" style={{marginTop:16}}>
        <div style={{fontWeight:700,marginBottom:12}}>🛠 Troubleshooting</div>
        <ol style={{color:'var(--text2)',fontSize:'0.88rem',lineHeight:2,paddingLeft:18}}>
          <li>Run <code style={{background:'var(--bg3)',padding:'2px 6px',borderRadius:4}}>uvicorn main:app --reload --port 8000</code> in your backend folder</li>
          <li>Open <a href="http://localhost:8000/docs" target="_blank" rel="noreferrer" style={{color:'var(--accent2)'}}>http://localhost:8000/docs</a> to verify backend is running</li>
          <li>Log out (sidebar) and log back in</li>
          <li>Check your backend terminal for red Python errors</li>
        </ol>
      </div>
    </div>
  );

  if (!dash) return null;

  const { user, fitness, today } = dash;
  const logs = [...(weekly?.logs || [])].reverse();
  const calGoal = fitness.calorie_goal;
  const calConsumed = today?.calories_consumed || 0;
  const calBurned = today?.calories_burned || 0;
  const netCal = today?.net_calories ?? calConsumed;
  const calPct  = Math.min(Math.round((netCal / calGoal) * 100), 100);
  const waterPct = Math.min(Math.round(((today?.water_intake||0) / fitness.water_goal_liters) * 100), 100);
  const hour = new Date().getHours();

  const calChart = {
    labels: logs.length ? logs.map(l=>l.date?.slice(5)) : ['—'],
    datasets: [
      { label:'Consumed', data: logs.length ? logs.map(l=>l.calories_consumed||0) : [0], borderColor:'#00e5a0', backgroundColor:'rgba(0,229,160,0.07)', fill:true, tension:0.4, pointRadius:3 },
      { label:'Goal',     data: logs.length ? logs.map(()=>calGoal) : [calGoal],         borderColor:'#263350', borderDash:[4,4], pointRadius:0, tension:0 },
    ],
  };
  const waterChart = {
    labels: logs.length ? logs.map(l=>l.date?.slice(5)) : ['—'],
    datasets: [{ label:'Water (L)', data: logs.length ? logs.map(l=>l.water_intake||0) : [0], borderColor:'#00b8d4', backgroundColor:'rgba(0,184,212,0.07)', fill:true, tension:0.4, pointRadius:3 }],
  };
  const chartOpts = { responsive:true, maintainAspectRatio:false, plugins:{legend:{display:false}}, scales:{ x:{grid:{color:'#1e2d45'},ticks:{color:'#8899bb',font:{size:10}}}, y:{grid:{color:'#1e2d45'},ticks:{color:'#8899bb',font:{size:10}}} } };

  const mealsByType = {};
  (today?.meals||[]).forEach(m => { (mealsByType[m.meal_type] = mealsByType[m.meal_type]||[]).push(m); });

  return (
    <div className="page">
      {/* Header */}
      <div className="dash-header mb-24">
        <div>
          <h1 style={{fontSize:'1.7rem'}}>{hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'}, {user.name.split(' ')[0]} 👋</h1>
          <p className="text-muted mt-8">{new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p>
        </div>
        <span className="badge badge-green" style={{fontSize:'0.85rem',padding:'6px 14px'}}>{fitness.goal_type}</span>
      </div>

      {/* KPI Row */}
      <div className="grid-4 mb-20">
        {/* Net Calories */}
        <div className="stat-card kpi-glow-green">
          <div className="kpi-top">
            <div className="kpi-icon-wrap" style={{background:'rgba(0,229,160,0.1)'}}>🔥</div>
            <span className="badge badge-green" style={{fontSize:'0.7rem'}}>{fitness.goal_type}</span>
          </div>
          <div className="value" style={{color:'var(--accent)',fontSize:'2.2rem',lineHeight:1}}>{netCal}</div>
          <div className="label">Net Calories Today</div>
          <div className="progress-bar mt-8"><div className="progress-fill" style={{width:`${calPct}%`,background:'var(--accent)'}}/></div>
          <div style={{display:'flex',justifyContent:'space-between',marginTop:6}}>
            <span className="text-sm text-muted">Eaten: {calConsumed}</span>
            {calBurned > 0 && <span className="text-sm" style={{color:'var(--accent3)'}}>Burned: -{calBurned}</span>}
          </div>
          <div className="text-sm text-muted">Goal: {calGoal} kcal</div>
        </div>

        {/* Water */}
        <div className="stat-card kpi-glow-blue">
          <div className="kpi-top">
            <div className="kpi-icon-wrap" style={{background:'rgba(0,184,212,0.1)'}}>💧</div>
          </div>
          <div className="value" style={{color:'var(--accent2)',fontSize:'2.2rem',lineHeight:1}}>{today?.water_intake||0}<span style={{fontSize:'1rem',fontWeight:400}}>L</span></div>
          <div className="label">Water Today</div>
          <div className="progress-bar mt-8"><div className="progress-fill" style={{width:`${waterPct}%`,background:'var(--accent2)'}}/></div>
          <div className="text-sm text-muted mt-8">Goal: {fitness.water_goal_liters}L · {waterPct}% done</div>
        </div>

        {/* TDEE */}
        <div className="stat-card kpi-glow-yellow">
          <div className="kpi-top">
            <div className="kpi-icon-wrap" style={{background:'rgba(255,209,102,0.1)'}}>⚡</div>
          </div>
          <div className="value" style={{color:'var(--accent4)',fontSize:'2.2rem',lineHeight:1}}>{fitness.tdee}</div>
          <div className="label">TDEE (kcal/day)</div>
          <div style={{marginTop:10,display:'flex',flexDirection:'column',gap:4}}>
            <div className="text-sm text-muted">BMR: <strong style={{color:'var(--text)'}}>{fitness.bmr}</strong> kcal</div>
            <div className="text-sm text-muted">Adj: <strong style={{color: fitness.adjustment<0?'var(--accent3)':'var(--accent)'}}>{fitness.adjustment>0?'+':''}{fitness.adjustment}</strong> kcal</div>
          </div>
        </div>

        {/* Workout */}
        <div className="stat-card kpi-glow-red">
          <div className="kpi-top">
            <div className="kpi-icon-wrap" style={{background:'rgba(255,107,107,0.1)'}}>🏋️</div>
          </div>
          <div className="value" style={{color: calBurned>0?'var(--accent3)':'var(--text3)',fontSize:'2.2rem',lineHeight:1}}>
            {calBurned > 0 ? `-${calBurned}` : '—'}
          </div>
          <div className="label">Calories Burned</div>
          <div style={{marginTop:10}}>
            {(today?.workouts||[]).length === 0
              ? <span className="text-sm text-muted">No workouts logged today</span>
              : (today.workouts||[]).map((w,i) => (
                  <div key={i} className="text-sm" style={{color:'var(--accent3)',marginBottom:2}}>
                    {w.exercise} · {w.duration_minutes}min
                  </div>
                ))
            }
          </div>
        </div>
      </div>

      {/* BMI + Macros */}
      <div className="grid-2 mb-20" style={{gridTemplateColumns:'1fr 2fr'}}>
        <div className="card">
          <h3 className="mb-16">Body Metrics</h3>
          <div className="bmi-section">
            <Ring pct={(fitness.bmi/40)*100} color={fitness.bmi<18.5?'#00b8d4':fitness.bmi<25?'#00e5a0':fitness.bmi<30?'#ffd166':'#ff6b6b'} size={100} stroke={10}>
              <span style={{fontSize:'1.2rem',fontWeight:800,color:'var(--text)'}}>{fitness.bmi}</span>
              <span style={{fontSize:'0.6rem',color:'var(--text2)'}}>BMI</span>
            </Ring>
            <div>
              <div style={{fontWeight:700,marginBottom:4,color:fitness.bmi<25?'var(--accent)':'var(--accent4)'}}>{fitness.bmi_category}</div>
              <div className="metrics-mini">
                <span className="text-muted text-sm">Weight</span><strong>{user.weight} kg</strong>
                <span className="text-muted text-sm">Goal</span><strong>{user.goal_weight} kg</strong>
                <span className="text-muted text-sm">Height</span><strong>{user.height} cm</strong>
                <span className="text-muted text-sm">Age</span><strong>{user.age} yrs</strong>
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flex-between mb-16">
            <h3>Daily Macro Targets</h3>
            <MacroRing protein={fitness.protein_g} carbs={fitness.carbs_g} fat={fitness.fat_g}/>
          </div>
          <div style={{display:'flex',flexDirection:'column',gap:14}}>
            {[
              {label:'Protein',       val:fitness.protein_g, color:'#00e5a0', kcal: fitness.protein_g*4 },
              {label:'Carbohydrates', val:fitness.carbs_g,   color:'#00b8d4', kcal: fitness.carbs_g*4 },
              {label:'Fats',          val:fitness.fat_g,     color:'#ffd166', kcal: fitness.fat_g*9 },
            ].map(m => (
              <div key={m.label}>
                <div className="flex-between mb-8">
                  <span className="text-sm">{m.label}</span>
                  <div style={{display:'flex',gap:10,alignItems:'center'}}>
                    <span className="text-sm text-muted">{Math.round(m.kcal)} kcal</span>
                    <span style={{fontWeight:700,fontSize:'0.9rem',color:m.color}}>{m.val}g</span>
                  </div>
                </div>
                <div className="progress-bar"><div className="progress-fill" style={{width:'100%',background:m.color}}/></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid-2 mb-20">
        <div className="card">
          <h3 className="mb-16">📊 Calorie Intake — 7 Days</h3>
          {logs.length===0
            ? <div className="empty-state">Log daily data in the <strong>Tracker</strong> tab to see charts here.</div>
            : <div style={{height:180}}><Line data={calChart} options={chartOpts}/></div>
          }
        </div>
        <div className="card">
          <h3 className="mb-16">💧 Water Intake — 7 Days</h3>
          {logs.length===0
            ? <div className="empty-state">Log daily data in the <strong>Tracker</strong> tab to see charts here.</div>
            : <div style={{height:180}}><Line data={waterChart} options={chartOpts}/></div>
          }
        </div>
      </div>

      {/* Today's Meals — Professional Layout */}
      <div className="card mb-20">
        <div className="flex-between mb-20">
          <div>
            <h3 style={{marginBottom:4}}>🍽 Today's Meals</h3>
            <span className="text-muted text-sm">{new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'short'})}</span>
          </div>
          <div style={{display:'flex',gap:10,alignItems:'center'}}>
            {calBurned>0 && <span className="badge badge-red">−{calBurned} burned</span>}
            <span className="badge badge-green">{calConsumed} kcal eaten</span>
          </div>
        </div>

        {!(today?.meals?.length) ? (
          <div className="empty-state">No meals logged today. Use the <strong>Tracker</strong> tab to add meals.</div>
        ) : (
          <div className="meals-timeline">
            {['breakfast','lunch','dinner','snack'].map(mt => {
              const items = mealsByType[mt];
              if (!items?.length) return null;
              const mtCal = items.reduce((s,m)=>s+(m.calories||0),0);
              return (
                <div key={mt} className="meal-timeline-group">
                  <div className="meal-timeline-header">
                    <div className="meal-timeline-dot" style={{background:MEAL_COLORS[mt]}}/>
                    <div className="meal-timeline-line"/>
                    <span className="meal-timeline-label">{MEAL_ICONS[mt]} {mt.charAt(0).toUpperCase()+mt.slice(1)}</span>
                    <span className="badge" style={{background:`rgba(${mt==='breakfast'?'255,209,102':mt==='lunch'?'0,229,160':mt==='dinner'?'0,184,212':'255,107,107'},0.12)`,color:MEAL_COLORS[mt],marginLeft:'auto'}}>{mtCal} kcal</span>
                  </div>
                  <div className="meal-timeline-items">
                    {items.map((m,i) => (
                      <div key={i} className="meal-timeline-item">
                        <div className="mti-name">{m.food_name}</div>
                        <div className="mti-macros">
                          <span className="mti-cal">{m.calories} kcal</span>
                          <span className="mti-chip" style={{color:'#00e5a0',background:'rgba(0,229,160,0.08)'}}>P {m.protein}g</span>
                          <span className="mti-chip" style={{color:'#00b8d4',background:'rgba(0,184,212,0.08)'}}>C {m.carbs}g</span>
                          <span className="mti-chip" style={{color:'#ffd166',background:'rgba(255,209,102,0.08)'}}>F {m.fat}g</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            {/* Summary bar */}
            <div className="meals-summary-bar">
              <div className="msb-item"><span>Total Eaten</span><strong style={{color:'var(--accent)'}}>{calConsumed} kcal</strong></div>
              {calBurned>0 && <div className="msb-item"><span>Burned</span><strong style={{color:'var(--accent3)'}}>−{calBurned} kcal</strong></div>}
              <div className="msb-item"><span>Net</span><strong style={{color:'var(--accent4)'}}>{netCal} kcal</strong></div>
              <div className="msb-item"><span>Remaining</span><strong style={{color: calGoal-netCal>=0?'var(--accent)':'var(--accent3)'}}>{calGoal-netCal} kcal</strong></div>
            </div>
          </div>
        )}
      </div>

      {/* AI Recommendations */}
      <div className="card">
        <div className="flex-between mb-20">
          <div>
            <h3 style={{marginBottom:4}}>🤖 AI Diet Recommendations</h3>
            <span className="text-muted text-sm">KNN model · cosine similarity · 500+ South Indian foods</span>
          </div>
          <span className="badge badge-blue">ML-Powered</span>
        </div>
        {!recs ? (
          <div className="empty-state">Recommendations unavailable — check backend terminal.</div>
        ) : (
          ['breakfast','lunch','dinner','snack'].map(mt => {
            const items = (recs.plan?.[mt]||[]).slice(0,4);
            if (!items.length) return null;
            return (
              <div key={mt} className="rec-section mb-20">
                <div className="flex-between mb-12">
                  <span style={{fontWeight:700,fontSize:'0.95rem'}}>{MEAL_ICONS[mt]} {mt.charAt(0).toUpperCase()+mt.slice(1)}</span>
                  <span className="text-sm text-muted">{items.length} suggestions</span>
                </div>
                <div className="recs-grid">
                  {items.map((r,i) => (
                    <div key={i} className="rec-card">
                      <div className="rec-name">{r.name}</div>
                      <div className="rec-cal">{r.calories} kcal</div>
                      <div className="rec-macros">
                        <span style={{color:'#00e5a0'}}>P:{r.protein}g</span>
                        <span style={{color:'#00b8d4'}}>C:{r.carbs}g</span>
                        <span style={{color:'#ffd166'}}>F:{r.fat}g</span>
                      </div>
                      <div className="rec-tags" style={{marginTop:8,display:'flex',gap:6,flexWrap:'wrap'}}>
                        <span className="tag">{r.category}</span>
                        {r.similarity_score && <span style={{fontSize:'0.72rem',color:'var(--accent)',background:'rgba(0,229,160,0.1)',padding:'2px 7px',borderRadius:5}}>{Math.round(r.similarity_score*100)}% match</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
