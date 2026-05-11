import { useState, useEffect } from 'react';
import API from '../utils/api';
import './Tracker.css';

const MEAL_TYPES = ['breakfast','lunch','dinner','snack'];
const MEAL_COLORS = { breakfast:'#ffd166', lunch:'#00e5a0', dinner:'#00b8d4', snack:'#ff6b6b' };
const MEAL_ICONS  = { breakfast:'🌅', lunch:'☀️', dinner:'🌙', snack:'🍎' };

function Ring({ pct, color, size=90, stroke=9, label, sublabel }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const fill = (Math.min(pct,100)/100) * circ;
  return (
    <div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:8}}>
      <div style={{position:'relative',width:size,height:size}}>
        <svg width={size} height={size} style={{transform:'rotate(-90deg)'}}>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="var(--bg3)" strokeWidth={stroke}/>
          <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth={stroke}
            strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
            style={{transition:'stroke-dasharray .5s ease'}}/>
        </svg>
        <div style={{position:'absolute',inset:0,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center'}}>
          <span style={{fontSize:'1.1rem',fontWeight:800,color,fontFamily:'Syne,sans-serif'}}>{pct}%</span>
        </div>
      </div>
      <div style={{textAlign:'center'}}>
        <div style={{fontWeight:700,fontSize:'0.88rem'}}>{label}</div>
        <div style={{fontSize:'0.78rem',color:'var(--text2)'}}>{sublabel}</div>
      </div>
    </div>
  );
}

export default function Tracker() {
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [dailyLog, setDailyLog] = useState({ weight:'', water_intake:'', calories_consumed:'', workout_done:false, notes:'' });
  const [meals, setMeals] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [exercises, setExercises] = useState([]);
  const [dashboard, setDashboard] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const [mealForm, setMealForm] = useState({ meal_type:'breakfast', food_name:'', calories:'', protein:'', carbs:'', fat:'' });
  const [mealMsg,  setMealMsg]  = useState('');
  const [mealSaving, setMealSaving] = useState(false);

  const [workoutForm, setWorkoutForm] = useState({ exercise:'running', duration_minutes:30, notes:'' });
  const [workoutMsg, setWorkoutMsg] = useState('');
  const [workoutSaving, setWorkoutSaving] = useState(false);
  const [showWorkout, setShowWorkout] = useState(true);
  const [previewBurn, setPreviewBurn] = useState(null);

  const loadData = async () => {
    try {
      const [logs, m, w, db, exList] = await Promise.all([
        API.get('/logs/daily').then(r=>r.data).catch(()=>[]),
        API.get(`/logs/meals?date=${date}`).then(r=>r.data).catch(()=>[]),
        API.get(`/workouts/logs?date=${date}`).then(r=>r.data).catch(()=>[]),
        API.get('/user/dashboard').then(r=>r.data).catch(()=>null),
        API.get('/workouts/exercises').then(r=>r.data.exercises).catch(()=>[]),
      ]);
      const today = logs.find(l=>l.date===date);
      if (today) setDailyLog({ weight:today.weight||'', water_intake:today.water_intake||'', calories_consumed:today.calories_consumed||'', workout_done:today.workout_done||false, notes:today.notes||'' });
      else setDailyLog({ weight:'', water_intake:'', calories_consumed:'', workout_done:false, notes:'' });
      setMeals(m);
      setWorkouts(w);
      setDashboard(db);
      setExercises(exList);
    } catch {}
  };

  useEffect(() => { loadData(); }, [date]);

  // Preview burn when exercise/duration changes
  useEffect(() => {
    if (!exercises.length || !dashboard) return;
    const ex = exercises.find(e=>e.key===workoutForm.exercise);
    if (!ex) return;
    const w = dashboard?.user?.weight || 70;
    const burned = Math.round(ex.met * w * (workoutForm.duration_minutes / 60));
    setPreviewBurn(burned);
  }, [workoutForm.exercise, workoutForm.duration_minutes, exercises, dashboard]);

  const saveDaily = async () => {
    setSaving(true); setMsg('');
    try {
      await API.post('/logs/daily', { date, ...dailyLog, weight: dailyLog.weight ? +dailyLog.weight : null, water_intake: +dailyLog.water_intake||0, calories_consumed: +dailyLog.calories_consumed||0 });
      setMsg('✓ Daily log saved!');
    } catch { setMsg('❌ Error saving'); }
    finally { setSaving(false); setTimeout(()=>setMsg(''),3000); }
  };

  const logMeal = async () => {
    if (!mealForm.food_name || !mealForm.calories) return;
    setMealSaving(true); setMealMsg('');
    try {
      await API.post('/logs/meal', { date, ...mealForm, calories:+mealForm.calories, protein:+mealForm.protein||0, carbs:+mealForm.carbs||0, fat:+mealForm.fat||0 });
      setMealMsg('✓ Meal logged!');
      setMealForm({ meal_type:'breakfast', food_name:'', calories:'', protein:'', carbs:'', fat:'' });
      loadData();
    } catch { setMealMsg('❌ Error'); }
    finally { setMealSaving(false); setTimeout(()=>setMealMsg(''),3000); }
  };

  const logWorkout = async () => {
    setWorkoutSaving(true); setWorkoutMsg('');
    try {
      const res = await API.post('/workouts/log', { date, ...workoutForm, duration_minutes:+workoutForm.duration_minutes });
      setWorkoutMsg(`✓ Logged! ~${res.data.calories_burned} kcal burned`);
      loadData();
    } catch { setWorkoutMsg('❌ Error logging workout'); }
    finally { setWorkoutSaving(false); setTimeout(()=>setWorkoutMsg(''),4000); }
  };

  const deleteMeal = async (id) => { try { await API.delete(`/logs/meal/${id}`); loadData(); } catch {} };
  const deleteWorkout = async (id) => { try { await API.delete(`/workouts/log/${id}`); loadData(); } catch {} };

  const mealCal   = meals.reduce((s,m)=>s+(m.calories||0),0);
  const burnedCal = workouts.reduce((s,w)=>s+(w.calories_burned||0),0);
  const netCal    = mealCal - burnedCal;
  const goal      = dashboard?.fitness?.calorie_goal || 2000;
  const waterGoal = dashboard?.fitness?.water_goal_liters || 2.5;
  const calPct    = Math.min(Math.round((netCal/goal)*100),100);
  const waterPct  = Math.min(Math.round(((+dailyLog.water_intake)/waterGoal)*100),100);
  const mealsByType = {};
  meals.forEach(m=>{(mealsByType[m.meal_type]=mealsByType[m.meal_type]||[]).push(m);});

  const byCategory = exercises.reduce((acc,ex)=>{ (acc[ex.category]=acc[ex.category]||[]).push(ex); return acc; },{});

  return (
    <div className="page">
      <div className="flex-between mb-20">
        <div><h1>📋 Daily Tracker</h1><p className="text-muted mt-8">Log meals, water, workouts and daily stats</p></div>
        <div style={{display:'flex',alignItems:'flex-end',flexDirection:'column',gap:4}}>
          <label className="label">Date</label>
          <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)} style={{width:180}}/>
        </div>
      </div>

      {/* Progress Rings */}
      <div className="tr-rings-row mb-20">
        <div className="card tr-ring-card">
          <Ring pct={calPct} color="var(--accent)" label={`${netCal} kcal net`} sublabel={`Goal: ${goal} kcal`}/>
          {burnedCal>0 && <div style={{textAlign:'center',marginTop:8}}><span className="badge badge-red" style={{fontSize:'0.75rem'}}>−{burnedCal} burned</span></div>}
        </div>
        <div className="card tr-ring-card">
          <Ring pct={waterPct} color="var(--accent2)" label={`${dailyLog.water_intake||0}L water`} sublabel={`Goal: ${waterGoal}L`}/>
        </div>
        <div className="card tr-ring-card">
          <Ring pct={meals.length>0?100:0} color="var(--accent4)" label={`${meals.length} meals`} sublabel="logged today"/>
        </div>
        <div className="card tr-ring-card">
          <Ring pct={workouts.length>0?100:0} color="var(--accent3)" label={`${workouts.length} workout${workouts.length!==1?'s':''}`} sublabel={burnedCal>0?`${burnedCal} kcal burned`:'no workouts yet'}/>
        </div>
      </div>

      <div className="grid-2" style={{alignItems:'start',gap:20}}>
        {/* Daily Log */}
        <div className="card">
          <h3 className="mb-16">📝 Daily Log</h3>
          <div className="form-grid">
            <div><label className="label">Weight (kg)</label>
              <input className="input" type="number" step="0.1" value={dailyLog.weight} onChange={e=>setDailyLog(p=>({...p,weight:e.target.value}))} placeholder="70.5"/></div>
            <div><label className="label">Water Intake (L)</label>
              <input className="input" type="number" step="0.1" value={dailyLog.water_intake} onChange={e=>setDailyLog(p=>({...p,water_intake:e.target.value}))} placeholder="2.5"/></div>
            <div className="span-2"><label className="label">Notes</label>
              <textarea className="input" rows={2} value={dailyLog.notes} onChange={e=>setDailyLog(p=>({...p,notes:e.target.value}))} placeholder="How are you feeling today?"/></div>
          </div>
          <div className="flex gap-12 mt-16">
            <button className="btn btn-primary" onClick={saveDaily} disabled={saving}>{saving?'Saving…':'💾 Save Log'}</button>
            {msg && <span className={`save-msg ${msg.startsWith('✓')?'ok':'err'}`}>{msg}</span>}
          </div>
        </div>

        {/* Meal Log */}
        <div className="card">
          <h3 className="mb-16">🍽 Log a Meal</h3>
          <div className="form-grid">
            <div><label className="label">Meal Type</label>
              <select className="input" value={mealForm.meal_type} onChange={e=>setMealForm(p=>({...p,meal_type:e.target.value}))}>
                {MEAL_TYPES.map(m=><option key={m} value={m}>{MEAL_ICONS[m]} {m}</option>)}</select></div>
            <div><label className="label">Food Name</label>
              <input className="input" value={mealForm.food_name} onChange={e=>setMealForm(p=>({...p,food_name:e.target.value}))} placeholder="Idli Sambar"/></div>
            <div><label className="label">Calories</label>
              <input className="input" type="number" value={mealForm.calories} onChange={e=>setMealForm(p=>({...p,calories:e.target.value}))} placeholder="250"/></div>
            <div><label className="label">Protein (g)</label>
              <input className="input" type="number" value={mealForm.protein} onChange={e=>setMealForm(p=>({...p,protein:e.target.value}))} placeholder="8"/></div>
            <div><label className="label">Carbs (g)</label>
              <input className="input" type="number" value={mealForm.carbs} onChange={e=>setMealForm(p=>({...p,carbs:e.target.value}))} placeholder="40"/></div>
            <div><label className="label">Fat (g)</label>
              <input className="input" type="number" value={mealForm.fat} onChange={e=>setMealForm(p=>({...p,fat:e.target.value}))} placeholder="5"/></div>
          </div>
          <div className="flex gap-12 mt-16">
            <button className="btn btn-primary" onClick={logMeal} disabled={mealSaving}>{mealSaving?'Logging…':'+ Log Meal'}</button>
            {mealMsg && <span className={`save-msg ${mealMsg.startsWith('✓')?'ok':'err'}`}>{mealMsg}</span>}
          </div>
        </div>
      </div>

      {/* ── WORKOUT SECTION ── */}
      <div className="card mt-20">
        <div className="flex-between" style={{cursor:'pointer'}} onClick={()=>setShowWorkout(v=>!v)}>
          <div>
            <h3 style={{marginBottom:4}}>🏋️ Workout & Cardio</h3>
            <span className="text-muted text-sm">Log exercise to update net calories on dashboard</span>
          </div>
          <span style={{fontSize:'1.2rem',color:'var(--text2)'}}>{showWorkout?'▲':'▼'}</span>
        </div>

        {showWorkout && (
          <div style={{marginTop:20}}>
            {/* Exercise picker */}
            <label className="label mb-10">Choose Exercise</label>
            {Object.entries(byCategory).map(([cat, exList]) => (
              <div key={cat} style={{marginBottom:14}}>
                <div style={{fontSize:'0.78rem',color:'var(--text2)',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.05em',marginBottom:8}}>{cat}</div>
                <div className="exercise-grid">
                  {exList.map(ex => (
                    <button key={ex.key}
                      className={`ex-btn ${workoutForm.exercise===ex.key?'on':''}`}
                      onClick={()=>setWorkoutForm(p=>({...p,exercise:ex.key}))}>
                      <span className="ex-icon">{ex.icon}</span>
                      <span className="ex-label">{ex.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {/* Duration + preview */}
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16,marginTop:8}}>
              <div>
                <label className="label">Duration (minutes)</label>
                <div style={{display:'flex',alignItems:'center',gap:10}}>
                  <input className="input" type="range" min={5} max={180} step={5}
                    value={workoutForm.duration_minutes}
                    onChange={e=>setWorkoutForm(p=>({...p,duration_minutes:+e.target.value}))}
                    style={{flex:1,accentColor:'var(--accent)'}}/>
                  <span style={{minWidth:50,fontWeight:800,fontSize:'1.1rem',color:'var(--accent)',fontFamily:'Syne,sans-serif'}}>{workoutForm.duration_minutes}m</span>
                </div>
                <div style={{display:'flex',gap:8,marginTop:8,flexWrap:'wrap'}}>
                  {[15,20,30,45,60,90].map(d=>(
                    <button key={d} className={`pill ${workoutForm.duration_minutes===d?'on':''}`}
                      style={{padding:'4px 12px',fontSize:'0.8rem'}}
                      onClick={()=>setWorkoutForm(p=>({...p,duration_minutes:d}))}>{d}m</button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Notes (optional)</label>
                <input className="input" value={workoutForm.notes} onChange={e=>setWorkoutForm(p=>({...p,notes:e.target.value}))} placeholder="e.g. morning run, gym session"/>
                {previewBurn !== null && (
                  <div className="burn-preview">
                    <span className="burn-icon">🔥</span>
                    <div>
                      <div style={{fontWeight:800,fontSize:'1.2rem',color:'var(--accent3)',fontFamily:'Syne,sans-serif'}}>{previewBurn} kcal</div>
                      <div style={{fontSize:'0.78rem',color:'var(--text2)'}}>estimated burn</div>
                    </div>
                  </div>
                )}
              </div>
            </div>
            <div className="flex gap-12 mt-16">
              <button className="btn btn-primary" onClick={logWorkout} disabled={workoutSaving}>
                {workoutSaving?'Logging…':'🏃 Log Workout'}
              </button>
              {workoutMsg && <span className={`save-msg ${workoutMsg.startsWith('✓')?'ok':'err'}`}>{workoutMsg}</span>}
            </div>

            {/* Logged workouts today */}
            {workouts.length > 0 && (
              <div style={{marginTop:20}}>
                <h4 style={{marginBottom:12,color:'var(--text2)',fontSize:'0.85rem',fontWeight:700}}>TODAY'S WORKOUTS</h4>
                <div style={{display:'flex',flexDirection:'column',gap:8}}>
                  {workouts.map(w=>{
                    const ex = exercises.find(e=>e.key===w.exercise);
                    return (
                      <div key={w.id} className="workout-row">
                        <span className="workout-icon">{ex?.icon||'🏃'}</span>
                        <div style={{flex:1}}>
                          <span style={{fontWeight:700}}>{ex?.label||w.exercise}</span>
                          {w.notes && <span className="text-muted text-sm"> · {w.notes}</span>}
                        </div>
                        <span className="text-muted text-sm">{w.duration_minutes} min</span>
                        <span className="badge badge-red" style={{fontSize:'0.78rem'}}>−{w.calories_burned} kcal</span>
                        <button className="del-btn" onClick={()=>deleteWorkout(w.id)}>✕</button>
                      </div>
                    );
                  })}
                  <div className="workout-total-row">
                    <span>Total burned today</span>
                    <span style={{fontWeight:800,color:'var(--accent3)',fontFamily:'Syne,sans-serif'}}>−{burnedCal} kcal</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── MEALS TABLE — Professional ── */}
      <div className="card mt-20">
        <div className="flex-between mb-20">
          <div>
            <h3 style={{marginBottom:4}}>🍽 Meals on {new Date(date+'T12:00:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})}</h3>
            <span className="text-muted text-sm">{meals.length} item{meals.length!==1?'s':''} logged</span>
          </div>
          <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap'}}>
            {burnedCal>0 && <span className="badge badge-red">−{burnedCal} burned</span>}
            <span className="badge badge-green">{mealCal} eaten</span>
            <span className="badge badge-blue">Net {netCal} kcal</span>
          </div>
        </div>

        {!meals.length ? (
          <div className="empty-state">No meals logged for this date. Use the form above or the <strong>Food AI</strong> page.</div>
        ) : (
          <div className="meals-pro">
            {MEAL_TYPES.map(mt=>{
              const items = mealsByType[mt];
              if (!items?.length) return null;
              const mtCal = items.reduce((s,m)=>s+(m.calories||0),0);
              return (
                <div key={mt} className="meal-pro-group">
                  <div className="meal-pro-header">
                    <div className="meal-pro-indicator" style={{background:MEAL_COLORS[mt]}}/>
                    <span className="meal-pro-title">{MEAL_ICONS[mt]} {mt.charAt(0).toUpperCase()+mt.slice(1)}</span>
                    <span style={{marginLeft:'auto',fontWeight:700,fontSize:'0.88rem',color:MEAL_COLORS[mt]}}>{mtCal} kcal</span>
                  </div>
                  <div className="meal-pro-table-wrap">
                    <table className="meal-pro-table">
                      <thead>
                        <tr><th>Food</th><th>Calories</th><th>Protein</th><th>Carbs</th><th>Fat</th><th></th></tr>
                      </thead>
                      <tbody>
                        {items.map(m=>(
                          <tr key={m.id}>
                            <td className="meal-food-name">{m.food_name}</td>
                            <td><span style={{color:'var(--accent)',fontWeight:700}}>{m.calories}</span></td>
                            <td><span style={{color:'#00e5a0'}}>{m.protein}g</span></td>
                            <td><span style={{color:'#00b8d4'}}>{m.carbs}g</span></td>
                            <td><span style={{color:'#ffd166'}}>{m.fat}g</span></td>
                            <td><button className="del-btn" onClick={()=>deleteMeal(m.id)}>✕</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
            {/* Summary footer */}
            <div className="meal-summary-footer">
              <div className="msf-item"><div className="msf-val" style={{color:'var(--accent)'}}>{mealCal}</div><div className="msf-lbl">Total kcal</div></div>
              <div className="msf-item"><div className="msf-val" style={{color:'#00e5a0'}}>{meals.reduce((s,m)=>s+(m.protein||0),0)}g</div><div className="msf-lbl">Protein</div></div>
              <div className="msf-item"><div className="msf-val" style={{color:'#00b8d4'}}>{meals.reduce((s,m)=>s+(m.carbs||0),0)}g</div><div className="msf-lbl">Carbs</div></div>
              <div className="msf-item"><div className="msf-val" style={{color:'#ffd166'}}>{meals.reduce((s,m)=>s+(m.fat||0),0)}g</div><div className="msf-lbl">Fat</div></div>
              {burnedCal>0 && <div className="msf-item"><div className="msf-val" style={{color:'var(--accent3)'}}>−{burnedCal}</div><div className="msf-lbl">Burned</div></div>}
              <div className="msf-item"><div className="msf-val" style={{color:'var(--accent4)'}}>{netCal}</div><div className="msf-lbl">Net kcal</div></div>
              <div className="msf-item"><div className="msf-val" style={{color: goal-netCal>=0?'var(--accent)':'var(--accent3)'}}>{goal-netCal}</div><div className="msf-lbl">Remaining</div></div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
