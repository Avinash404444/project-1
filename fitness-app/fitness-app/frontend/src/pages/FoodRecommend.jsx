import { useState, useEffect, useRef } from 'react';
import { Doughnut, Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import API from '../utils/api';
import './FoodRecommend.css';

ChartJS.register(ArcElement, Tooltip, Legend);

const MEAL_TYPES = ['breakfast','lunch','dinner','snack'];
const MEAL_ICONS = { breakfast:'🌅', lunch:'☀️', dinner:'🌙', snack:'🍎' };
const MEAL_COLORS = { breakfast:'#ffd166', lunch:'#00e5a0', dinner:'#00b8d4', snack:'#ff6b6b' };
const ALL_CATEGORIES = ['All','Breakfast','Rice','Curry','Non-Veg','Snack','Dessert','Healthy','Soup','Street Food','Beverage','Bread','Salad'];
const CAT_ICONS = { All:'🍱',Breakfast:'🌅',Rice:'🍚',Curry:'🍛','Non-Veg':'🍗',Snack:'🥨',Dessert:'🍮',Healthy:'🥗',Soup:'🥣','Street Food':'🌮',Beverage:'🥤',Bread:'🫓',Salad:'🥗' };
const POPULAR_INGS = ['rice','chicken','coconut','tamarind','moong dal','urad dal','mustard seeds','curry leaves','toor dal','paneer','egg','fish','potato','spinach','tomato','onion','ginger','garlic','ghee','oil'];

const VIT_FAT = [
  { key:'vitamin_a_mcg',  label:'Vitamin A',   unit:'mcg', dv:900,  color:'#ff9f43' },
  { key:'vitamin_d_mcg',  label:'Vitamin D',   unit:'mcg', dv:20,   color:'#feca57' },
  { key:'vitamin_e_mg',   label:'Vitamin E',   unit:'mg',  dv:15,   color:'#ff6b6b' },
  { key:'vitamin_k_mcg',  label:'Vitamin K',   unit:'mcg', dv:120,  color:'#ee5a24' },
];
const VIT_B = [
  { key:'vitamin_b1_mg',  label:'B1 Thiamine',    unit:'mg',  dv:1.2,  color:'#00d2d3' },
  { key:'vitamin_b2_mg',  label:'B2 Riboflavin',  unit:'mg',  dv:1.3,  color:'#54a0ff' },
  { key:'vitamin_b3_mg',  label:'B3 Niacin',      unit:'mg',  dv:16,   color:'#5f27cd' },
  { key:'vitamin_b5_mg',  label:'B5 Pantothenic', unit:'mg',  dv:5,    color:'#48dbfb' },
  { key:'vitamin_b6_mg',  label:'B6 Pyridoxine',  unit:'mg',  dv:1.7,  color:'#ff9ff3' },
  { key:'vitamin_b7_mcg', label:'B7 Biotin',      unit:'mcg', dv:30,   color:'#f368e0' },
  { key:'vitamin_b9_mcg', label:'B9 Folate',      unit:'mcg', dv:400,  color:'#00e5a0' },
  { key:'vitamin_b12_mcg',label:'B12 Cobalamin',  unit:'mcg', dv:2.4,  color:'#0abde3' },
];
const VIT_C = { key:'vitamin_c_mg', label:'Vitamin C', unit:'mg', dv:90, color:'#ff6b6b' };

function qty(v, q) { return Math.round((parseFloat(v)||0) * q * 10)/10; }

// ── Vitamin Bar ──────────────────────────────────────────────────────
function VitBar({ label, value, unit, dv, color }) {
  const pct = Math.min(Math.round((value/dv)*100), 100);
  return (
    <div className="vit-row">
      <div className="vit-label">{label}</div>
      <div className="vit-bar-wrap">
        <div className="vit-bar"><div className="vit-fill" style={{ width:`${pct}%`, background: color }}/></div>
      </div>
      <div className="vit-val">{value}{unit}</div>
      <div className="vit-pct" style={{ color }}>{pct}%</div>
    </div>
  );
}

// ── Nutrition Pie ────────────────────────────────────────────────────
function NutritionPie({ food }) {
  const data = {
    labels: ['Calories','Fat','Sat. Fat','Cholesterol','Sodium','Carbs','Fiber','Sugar','Protein'],
    datasets:[{ data:[food.calories,food.fat,food.saturated_fat,food.cholesterol,food.sodium,food.carbs,food.fiber,food.sugar,food.protein],
      backgroundColor:['#5f27cd','#ffd166','#ee5a24','#ff6b6b','#00b8d4','#00e5a0','#2ed573','#ff9f43','#54a0ff'],
      borderWidth:0 }]
  };
  return (
    <div style={{height:200,width:200,margin:'0 auto'}}>
      <Pie data={data} options={{ plugins:{ legend:{ display:false } }, responsive:true, maintainAspectRatio:false }}/>
    </div>
  );
}

// ── Food Detail Modal ────────────────────────────────────────────────
function FoodDetailModal({ food, onClose, onLog }) {
  const [q, setQ] = useState(1);
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [logMeal, setLogMeal] = useState('lunch');
  const [logMsg,  setLogMsg]  = useState('');

  const cal  = qty(food.calories, q);
  const prot = qty(food.protein, q);
  const carb = qty(food.carbs, q);
  const fat  = qty(food.fat, q);
  const fib  = qty(food.fiber, q);
  const sod  = qty(food.sodium, q);
  const chol = qty(food.cholesterol, q);
  const vitaminsMult = (v) => Math.round((v||0) * q * 10)/10;

  const doLog = async () => {
    try {
      await API.post('/logs/meal', {
        date: logDate, meal_type: logMeal,
        food_name: food.name, calories: cal,
        protein: prot, carbs: carb, fat: fat,
      });
      setLogMsg('✓ Logged successfully!');
      setTimeout(() => { setLogMsg(''); onClose(); }, 1400);
    } catch(e) {
      setLogMsg('❌ Error: ' + (e?.response?.data?.detail || 'Try again'));
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="detail-modal" onClick={e=>e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>

        {/* Header */}
        <div className="dm-header">
          <h2 className="dm-title">{food.name}</h2>
          <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}>
            <span className="badge badge-blue">{food.category}</span>
            {food.cook_time && <span className="tag">🕐 {food.cook_time} min cook</span>}
          </div>
        </div>

        <div className="dm-body">
          {/* Quantity + Log */}
          <div className="dm-log-row">
            <div className="dm-qty">
              <span className="text-sm text-muted">Quantity</span>
              <div className="qty-ctrl">
                <button className="qty-btn" onClick={()=>setQ(q=>Math.max(0.5,+(q-0.5).toFixed(1)))}>−</button>
                <span className="qty-val">{q}×</span>
                <button className="qty-btn" onClick={()=>setQ(q=>+(q+0.5).toFixed(1))}>+</button>
              </div>
            </div>
            <select className="input" value={logMeal} onChange={e=>setLogMeal(e.target.value)} style={{width:140}}>
              {MEAL_TYPES.map(m=><option key={m} value={m}>{MEAL_ICONS[m]} {m}</option>)}
            </select>
            <input className="input" type="date" value={logDate} onChange={e=>setLogDate(e.target.value)} style={{width:160}}/>
            <button className="btn btn-primary" onClick={doLog} style={{whiteSpace:'nowrap'}}>+ Log Food</button>
          </div>
          {logMsg && <div className={`save-msg ${logMsg.startsWith('✓')?'ok':'err'}`} style={{marginBottom:12}}>{logMsg}</div>}

          {/* Macros + Pie */}
          <div className="dm-macro-pie">
            <div className="dm-macros">
              <div className="dm-macro-big"><span style={{color:'var(--accent)',fontSize:'2rem',fontWeight:800,fontFamily:'Syne,sans-serif'}}>{cal}</span><span className="text-muted"> kcal</span></div>
              <div className="macro-bar-3">
                <div style={{flex:prot,background:'#00e5a0',height:6,borderRadius:3}}/>
                <div style={{flex:carb,background:'#00b8d4',height:6,borderRadius:3}}/>
                <div style={{flex:fat, background:'#ffd166',height:6,borderRadius:3}}/>
              </div>
              <div className="dm-macro-row">
                {[['Protein',prot,'#00e5a0'],['Carbs',carb,'#00b8d4'],['Fat',fat,'#ffd166'],['Fiber',fib,'#2ed573'],['Sodium',sod+'mg','#54a0ff'],['Cholesterol',chol+'mg','#ff6b6b']].map(([l,v,c])=>(
                  <div key={l} className="dm-m-chip"><span style={{color:c,fontWeight:800}}>{v}</span><span className="text-muted text-sm">{typeof v==='number'?'g':''} {l}</span></div>
                ))}
              </div>
            </div>
            <NutritionPie food={{...food,calories:cal,protein:prot,carbs:carb,fat,saturated_fat:qty(food.saturated_fat,q),cholesterol:chol,sodium:sod,fiber:fib,sugar:qty(food.sugar,q)}}/>
          </div>

          {/* Vitamins */}
          {food.vitamins && (
            <div className="dm-vitamins">
              <div className="vit-section-title">🧈 Fat-Soluble Vitamins <span className="text-muted text-sm">(% of Daily Value)</span></div>
              {VIT_FAT.map(v=><VitBar key={v.key} label={v.label} value={vitaminsMult(food.vitamins[v.key])} unit={v.unit} dv={v.dv} color={v.color}/>)}
              <div className="vit-section-title mt-16">💧 Water-Soluble — B Complex</div>
              {VIT_B.map(v=><VitBar key={v.key} label={v.label} value={vitaminsMult(food.vitamins[v.key])} unit={v.unit} dv={v.dv} color={v.color}/>)}
              <div className="vit-section-title mt-16">💊 Vitamin C</div>
              <VitBar label={VIT_C.label} value={vitaminsMult(food.vitamins[VIT_C.key])} unit={VIT_C.unit} dv={VIT_C.dv} color={VIT_C.color}/>
            </div>
          )}

          {/* Ingredients & Instructions */}
          {food.ingredients?.length > 0 && (
            <div className="dm-section">
              <div className="dm-sec-title">🧄 Ingredients</div>
              <div className="ing-chips-wrap">{food.ingredients.map(i=><span key={i} className="ing-chip">{i}</span>)}</div>
            </div>
          )}
          {food.instructions?.length > 0 && (
            <div className="dm-section">
              <div className="dm-sec-title">📋 Instructions</div>
              <ol className="dm-steps">{food.instructions.map((s,i)=><li key={i}>{s}</li>)}</ol>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Food Card (compact) ─────────────────────────────────────────────
function FoodCard({ food, onLog }) {
  const [q, setQ] = useState(1);
  const [showDetail, setShowDetail] = useState(false);

  const cal  = qty(food.calories, q);
  const prot = qty(food.protein,  q);
  const carb = qty(food.carbs,    q);
  const fat  = qty(food.fat,      q);

  const handleLog = (e) => {
    e.stopPropagation();
    onLog({ ...food, calories: cal, protein: prot, carbs: carb, fat });
  };

  return (
    <>
      <div className="fc" onClick={()=>setShowDetail(true)}>
        <div className="fc-name">{food.name || '—'}</div>
        <div className="fc-cat">
          <span className="tag">{food.category}</span>
        </div>

        <div className="fc-qty-row" onClick={e=>e.stopPropagation()}>
          <span className="text-sm text-muted">Qty</span>
          <div className="qty-ctrl">
            <button className="qty-btn" onClick={()=>setQ(q=>Math.max(0.5,+(q-0.5).toFixed(1)))}>−</button>
            <span className="qty-val">{q}×</span>
            <button className="qty-btn" onClick={()=>setQ(q=>+(q+0.5).toFixed(1))}>+</button>
          </div>
        </div>

        <div className="fc-cal">{cal} <span>kcal</span></div>

        <div className="fc-macro-bar">
          <div style={{flex:prot,background:'#00e5a0'}}/>
          <div style={{flex:carb,background:'#00b8d4'}}/>
          <div style={{flex:fat, background:'#ffd166'}}/>
        </div>
        <div className="fc-macros">
          <div className="fcm"><span className="fcm-v" style={{color:'#00e5a0'}}>{prot}g</span><span className="fcm-l">Protein</span></div>
          <div className="fcm"><span className="fcm-v" style={{color:'#00b8d4'}}>{carb}g</span><span className="fcm-l">Carbs</span></div>
          <div className="fcm"><span className="fcm-v" style={{color:'#ffd166'}}>{fat}g</span><span className="fcm-l">Fat</span></div>
        </div>
        <div className="fc-footer" onClick={e=>e.stopPropagation()}>
          <span className="fc-detail-hint">👁 View details</span>
          <button className="btn btn-primary fc-add" onClick={handleLog}>+ Log</button>
        </div>
      </div>

      {showDetail && <FoodDetailModal food={food} onClose={()=>setShowDetail(false)} onLog={onLog}/>}
    </>
  );
}

// ── Custom Slider ────────────────────────────────────────────────────
function NutrientSlider({ label, value, min, max, step=1, unit, onChange }) {
  return (
    <div className="nut-slider">
      <div className="nut-slider-head">
        <span className="nut-label">{label}</span>
        <span className="nut-val-badge">{value} {unit}</span>
      </div>
      <div className="nut-slider-row">
        <span className="nut-min">{min}</span>
        <input type="range" min={min} max={max} step={step} value={value}
          onChange={e=>onChange(+e.target.value)} className="nut-range"/>
        <span className="nut-max">{max}</span>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════
export default function FoodRecommend() {
  const [tab, setTab] = useState('ai');

  // AI tab
  const [mealType, setMealType] = useState('lunch');
  const [exclude, setExclude] = useState('');
  const [recs, setRecs] = useState(null);
  const [recsLoading, setRecsLoading] = useState(false);

  // Ingredient Search tab
  const [ingredients, setIngredients] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [activeIng, setActiveIng] = useState([]);

  // Browse tab
  const [allFoods, setAllFoods] = useState(null);
  const [filterCat, setFilterCat] = useState('All');
  const [browseLoading, setBrowseLoading] = useState(false);

  // Custom tab (Streamlit-style)
  const [customSliders, setCustomSliders] = useState({
    calories:200, fat:15, sat_fat:3, cholesterol:30,
    sodium:400, carbs:50, fiber:5, sugar:8, protein:15,
  });
  const [customIng, setCustomIng] = useState('');
  const [customN, setCustomN] = useState(5);
  const [customRecs, setCustomRecs] = useState(null);
  const [customLoading, setCustomLoading] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState(null);

  // Log flow
  const [logFood, setLogFood] = useState(null);
  const [logDate, setLogDate] = useState(new Date().toISOString().split('T')[0]);
  const [logMeal, setLogMeal] = useState('lunch');
  const [logMsg,  setLogMsg]  = useState('');

  const fetchAI = async () => {
    setRecsLoading(true); setRecs(null);
    try {
      const excList = exclude.split(',').map(s=>s.trim()).filter(Boolean);
      const { data } = await API.post('/recommend/daily-plan', { meal_type: mealType, exclude_ingredients: excList });
      setRecs(data);
    } catch(e) { console.error(e); }
    finally { setRecsLoading(false); }
  };

  useEffect(() => { if (tab === 'ai') fetchAI(); }, [mealType, tab]);

  useEffect(() => {
    if (tab === 'browse') {
      setBrowseLoading(true);
      const cat = filterCat === 'All' ? '' : filterCat;
      API.get(`/foods?category=${cat}&n=40`).then(r=>setAllFoods(r.data.foods)).catch(()=>setAllFoods([])).finally(()=>setBrowseLoading(false));
    }
  }, [tab, filterCat]);

  const toggleIng = (ing) => {
    setActiveIng(prev => prev.includes(ing) ? prev.filter(i=>i!==ing) : [...prev, ing]);
  };
  useEffect(() => { if (activeIng.length) setIngredients(activeIng.join(', ')); }, [activeIng]);

  const searchByIng = async () => {
    const ings = ingredients.split(',').map(s=>s.trim()).filter(Boolean);
    if (!ings.length) return;
    setSearchLoading(true); setSearchResults(null);
    try {
      const { data } = await API.post('/recommend/ingredients', { ingredients: ings, n: 20 });
      setSearchResults(data.results);
    } catch(e) { console.error(e); }
    finally { setSearchLoading(false); }
  };

  const generateCustom = async () => {
    setCustomLoading(true); setCustomRecs(null); setSelectedRecipe(null);
    try {
      const ings = customIng.split(';').map(s=>s.trim()).filter(Boolean);
      const { data } = await API.post('/recommend/custom', {
        ...customSliders, ingredients: ings, n: customN,
      });
      setCustomRecs(data.recommendations);
      if (data.recommendations?.length) setSelectedRecipe(data.recommendations[0]);
    } catch(e) { console.error(e); }
    finally { setCustomLoading(false); }
  };

  const doLog = async () => {
    if (!logFood) return;
    try {
      await API.post('/logs/meal', {
        date: logDate, meal_type: logMeal,
        food_name: logFood.name,
        calories: parseFloat(logFood.calories) || 0,
        protein:  parseFloat(logFood.protein)  || 0,
        carbs:    parseFloat(logFood.carbs)    || 0,
        fat:      parseFloat(logFood.fat)      || 0,
      });
      setLogMsg('✓ Food logged successfully!');
      setTimeout(() => { setLogFood(null); setLogMsg(''); }, 1500);
    } catch(e) { setLogMsg('❌ ' + (e?.response?.data?.detail || 'Error logging food')); }
  };

  const plan = recs?.plan || {};

  return (
    <div className="page">
      <div className="flex-between mb-20">
        <div>
          <h1>🥗 Food Recommendations</h1>
          <p className="text-muted mt-8">KNN · cosine similarity · 130 South Indian recipes with vitamins</p>
        </div>
        {recs && <span className="badge badge-green" style={{padding:'6px 14px'}}>{recs.goal_type} · {recs.calorie_goal} kcal/day</span>}
      </div>

      {/* Tabs */}
      <div className="fr-tabs mb-24">
        {[['ai','🤖 AI Recommend'],['custom','🎛 Custom Nutrition'],['search','🔍 Ingredient Search'],['browse','📋 Browse All']].map(([k,l])=>(
          <button key={k} className={`fr-tab ${tab===k?'on':''}`} onClick={()=>setTab(k)}>{l}</button>
        ))}
      </div>

      {/* ── AI TAB ── */}
      {tab==='ai' && (
        <div>
          <div className="card fr-filter-card mb-20">
            <div className="fr-filter-row">
              <div>
                <label className="label">Meal Type</label>
                <div className="pill-row">
                  {MEAL_TYPES.map(m=>(
                    <button key={m} className={`pill ${mealType===m?'on':''}`} onClick={()=>setMealType(m)}>
                      {MEAL_ICONS[m]} {m}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{flex:1,maxWidth:400}}>
                <label className="label">Exclude Ingredients</label>
                <div style={{display:'flex',gap:8}}>
                  <input className="input" value={exclude} onChange={e=>setExclude(e.target.value)} placeholder="e.g. chicken, fish"/>
                  <button className="btn btn-primary" onClick={fetchAI} disabled={recsLoading}>{recsLoading?'…':'Update'}</button>
                </div>
              </div>
            </div>
          </div>

          {recsLoading ? <div className="spinner"/> : (
            ['breakfast','lunch','dinner','snack'].map(mt=>{
              const items = plan[mt]||[];
              if (!items.length) return null;
              return (
                <div key={mt} className="mb-24">
                  <div className="meal-sec-hdr mb-14">
                    <span className="meal-sec-dot" style={{background:MEAL_COLORS[mt]}}/>
                    <span style={{fontWeight:700}}>{MEAL_ICONS[mt]} {mt.charAt(0).toUpperCase()+mt.slice(1)}</span>
                    <span className="text-muted text-sm">({items.length} options · click card for details)</span>
                  </div>
                  <div className="food-grid">
                    {items.map((f,i)=><FoodCard key={i} food={f} onLog={setLogFood}/>)}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ── CUSTOM NUTRITION TAB (Streamlit-style) ── */}
      {tab==='custom' && (
        <div className="custom-tab">
          <div className="grid-2" style={{gap:20,alignItems:'start'}}>
            {/* Left: Sliders */}
            <div className="card">
              <h3 className="mb-20">Nutritional Values</h3>
              <NutrientSlider label="Calories"           value={customSliders.calories}    min={0}  max={2000} unit="kcal" onChange={v=>setCustomSliders(s=>({...s,calories:v}))}/>
              <NutrientSlider label="Fat Content"        value={customSliders.fat}         min={0}  max={100}  unit="g"    onChange={v=>setCustomSliders(s=>({...s,fat:v}))}/>
              <NutrientSlider label="Saturated Fat"      value={customSliders.sat_fat}     min={0}  max={50}   unit="g"    step={0.5} onChange={v=>setCustomSliders(s=>({...s,sat_fat:v}))}/>
              <NutrientSlider label="Cholesterol"        value={customSliders.cholesterol} min={0}  max={300}  unit="mg"   onChange={v=>setCustomSliders(s=>({...s,cholesterol:v}))}/>
              <NutrientSlider label="Sodium"             value={customSliders.sodium}      min={0}  max={2300} unit="mg"   step={10}  onChange={v=>setCustomSliders(s=>({...s,sodium:v}))}/>
              <NutrientSlider label="Carbohydrates"      value={customSliders.carbs}       min={0}  max={325}  unit="g"    onChange={v=>setCustomSliders(s=>({...s,carbs:v}))}/>
              <NutrientSlider label="Fiber"              value={customSliders.fiber}       min={0}  max={50}   unit="g"    onChange={v=>setCustomSliders(s=>({...s,fiber:v}))}/>
              <NutrientSlider label="Sugar"              value={customSliders.sugar}       min={0}  max={40}   unit="g"    onChange={v=>setCustomSliders(s=>({...s,sugar:v}))}/>
              <NutrientSlider label="Protein"            value={customSliders.protein}     min={0}  max={40}   unit="g"    onChange={v=>setCustomSliders(s=>({...s,protein:v}))}/>

              <div style={{borderTop:'1px solid var(--border)',paddingTop:20,marginTop:8}}>
                <h3 className="mb-16">Recommendation Options</h3>
                <NutrientSlider label="Number of Results" value={customN} min={5} max={20} unit="" onChange={setCustomN}/>
                <div style={{marginTop:12}}>
                  <label className="label">Specify ingredients (separated by ";")</label>
                  <input className="input" value={customIng} onChange={e=>setCustomIng(e.target.value)} placeholder="Ingredient1;Ingredient2;..."/>
                  <div className="text-sm text-muted mt-8">Example: rice;chicken;coconut</div>
                </div>
                <button className="btn btn-primary" style={{width:'100%',justifyContent:'center',marginTop:16,padding:14,fontSize:'1rem'}}
                  onClick={generateCustom} disabled={customLoading}>
                  {customLoading ? '⏳ Finding matches…' : '🔍 Generate Recommendations'}
                </button>
              </div>
            </div>

            {/* Right: Results */}
            <div>
              {!customRecs && !customLoading && (
                <div className="card" style={{textAlign:'center',padding:48}}>
                  <div style={{fontSize:'3rem',marginBottom:16}}>🎛</div>
                  <h3 style={{marginBottom:8}}>Set your nutrition targets</h3>
                  <p className="text-muted">Adjust the sliders on the left and click Generate to find matching South Indian recipes using the KNN model.</p>
                </div>
              )}
              {customLoading && <div className="spinner"/>}
              {customRecs && customRecs.length === 0 && (
                <div className="empty-state">No matching recipes found. Try relaxing the ingredients filter.</div>
              )}
              {customRecs && customRecs.length > 0 && (
                <>
                  {/* Overview — Select recipe + Pie chart */}
                  <div className="card mb-16">
                    <div className="flex-between mb-16">
                      <h3>Overview</h3>
                      <span className="badge badge-blue">{customRecs.length} recipes found</span>
                    </div>
                    <div>
                      <label className="label">Select a recipe</label>
                      <select className="input" value={selectedRecipe?.name||''} onChange={e=>setSelectedRecipe(customRecs.find(r=>r.name===e.target.value))}>
                        {customRecs.map((r,i)=><option key={i} value={r.name}>{r.name}</option>)}
                      </select>
                    </div>
                    {selectedRecipe && (
                      <div style={{marginTop:20}}>
                        <h4 style={{marginBottom:4,color:'var(--text2)',fontSize:'0.82rem',textTransform:'uppercase',letterSpacing:'0.06em'}}>
                          Nutrition Values — {selectedRecipe.name}
                        </h4>
                        <div style={{display:'flex',gap:20,alignItems:'center',flexWrap:'wrap',marginTop:16}}>
                          <NutritionPie food={selectedRecipe}/>
                          <div style={{flex:1,minWidth:200}}>
                            {/* Legend */}
                            {[
                              ['Calories',selectedRecipe.calories,'kcal','#5f27cd'],
                              ['Fat',selectedRecipe.fat,'g','#ffd166'],
                              ['Carbs',selectedRecipe.carbs,'g','#00e5a0'],
                              ['Protein',selectedRecipe.protein,'g','#54a0ff'],
                              ['Sodium',selectedRecipe.sodium,'mg','#00b8d4'],
                              ['Cholesterol',selectedRecipe.cholesterol,'mg','#ff6b6b'],
                            ].map(([l,v,u,c])=>(
                              <div key={l} style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}>
                                <div style={{width:10,height:10,borderRadius:2,background:c,flexShrink:0}}/>
                                <span style={{flex:1,fontSize:'0.82rem'}}>{l}</span>
                                <span style={{fontWeight:700,color:c,fontSize:'0.88rem'}}>{v} {u}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Recipe cards */}
                  <div className="food-grid">
                    {customRecs.map((f,i)=><FoodCard key={i} food={f} onLog={setLogFood}/>)}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── INGREDIENT SEARCH TAB ── */}
      {tab==='search' && (
        <div>
          <div className="card mb-16">
            <h3 className="mb-14">Search by Ingredients</h3>
            <div style={{display:'flex',gap:10,marginBottom:14}}>
              <input className="input" value={ingredients} onChange={e=>setIngredients(e.target.value)}
                placeholder="e.g. rice, coconut, tamarind"
                onKeyDown={e=>e.key==='Enter'&&searchByIng()}/>
              <button className="btn btn-primary" onClick={searchByIng} disabled={searchLoading}>
                {searchLoading?'…':'🔍 Search'}
              </button>
            </div>

            {/* Ingredient chips panel */}
            <div className="ing-panel">
              <div className="ing-panel-title">🧄 Click ingredients to add them to your search</div>
              <div className="ing-chips-grid">
                {POPULAR_INGS.map(ing=>(
                  <button key={ing} className={`ing-chip-btn ${activeIng.includes(ing)?'on':''}`} onClick={()=>toggleIng(ing)}>
                    {activeIng.includes(ing)?'✓ ':''}{ing}
                  </button>
                ))}
              </div>
              {activeIng.length>0 && (
                <div style={{marginTop:12,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
                  <span className="text-sm text-muted">Selected:</span>
                  {activeIng.map(i=><span key={i} className="ing-active-chip" onClick={()=>toggleIng(i)}>{i} ×</span>)}
                  <button className="btn btn-secondary" style={{padding:'4px 12px',fontSize:'0.78rem'}} onClick={()=>{setActiveIng([]);setIngredients('');}}>Clear</button>
                </div>
              )}
            </div>
          </div>
          {searchLoading && <div className="spinner"/>}
          {searchResults !== null && (
            <div>
              <div className="flex-between mb-14">
                <h3>{searchResults.length} foods found</h3>
                <span className="text-muted text-sm">for: {ingredients}</span>
              </div>
              {!searchResults.length
                ? <div className="empty-state">No foods found. Try different ingredients.</div>
                : <div className="food-grid">{searchResults.map((f,i)=><FoodCard key={i} food={f} onLog={setLogFood}/>)}</div>
              }
            </div>
          )}
        </div>
      )}

      {/* ── BROWSE TAB ── */}
      {tab==='browse' && (
        <div>
          <div className="card mb-16">
            <label className="label mb-10">Category</label>
            <div className="cat-grid">
              {ALL_CATEGORIES.map(c=>(
                <button key={c} className={`cat-btn ${filterCat===c?'on':''}`} onClick={()=>setFilterCat(c)}>
                  <span>{CAT_ICONS[c]||'🍽'}</span><span>{c}</span>
                </button>
              ))}
            </div>
          </div>
          {browseLoading ? <div className="spinner"/> : (
            <div>
              <div className="flex-between mb-14">
                <h3>{(allFoods||[]).length} recipes</h3>
                <span className="badge badge-blue">{filterCat}</span>
              </div>
              {(allFoods||[]).length>0 && (
                <div className="browse-ing-panel mb-16">
                  <div className="bip-title">🧂 Common ingredients in this category — click to search</div>
                  <div className="bip-chips">
                    {[...new Set((allFoods||[]).flatMap(f=>f.ingredients||[]))].slice(0,24).map(i=>(
                      <span key={i} className="bip-chip" onClick={()=>{setTab('search');setIngredients(i);setActiveIng([i]);}}>{i}</span>
                    ))}
                  </div>
                </div>
              )}
              <div className="food-grid">
                {(allFoods||[]).map((f,i)=><FoodCard key={i} food={f} onLog={setLogFood}/>)}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Log Modal */}
      {logFood && (
        <div className="modal-overlay" onClick={()=>setLogFood(null)}>
          <div className="modal-card" onClick={e=>e.stopPropagation()}>
            <div className="modal-food-header">
              <div className="modal-food-name">{logFood.name}</div>
              <div style={{display:'flex',gap:8,marginTop:8,flexWrap:'wrap'}}>
                <span className="badge badge-green">{logFood.calories} kcal</span>
                <span className="badge badge-blue">P:{logFood.protein}g C:{logFood.carbs}g F:{logFood.fat}g</span>
              </div>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12,marginBottom:16}}>
              <div><label className="label">Date</label><input className="input" type="date" value={logDate} onChange={e=>setLogDate(e.target.value)}/></div>
              <div><label className="label">Meal Type</label>
                <select className="input" value={logMeal} onChange={e=>setLogMeal(e.target.value)}>
                  {MEAL_TYPES.map(m=><option key={m} value={m}>{MEAL_ICONS[m]} {m}</option>)}
                </select>
              </div>
            </div>
            {logMsg
              ? <div className={`save-msg ${logMsg.startsWith('✓')?'ok':'err'}`} style={{textAlign:'center',padding:14}}>{logMsg}</div>
              : <div style={{display:'flex',gap:10}}>
                  <button className="btn btn-primary" style={{flex:1,justifyContent:'center'}} onClick={doLog}>✓ Log It</button>
                  <button className="btn btn-secondary" onClick={()=>setLogFood(null)}>Cancel</button>
                </div>
            }
          </div>
        </div>
      )}
    </div>
  );
}