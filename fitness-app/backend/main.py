from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
from datetime import date as date_type, timedelta
import models, auth, nutrition, ml_model
from database import engine, get_db

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="FitTrack AI API", version="2.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True, allow_methods=["*"], allow_headers=["*"])

# ── Schemas ─────────────────────────────────────────────────────────
class UserCreate(BaseModel):
    name: str; email: str; password: str; age: int
    height: float; weight: float; goal_weight: float
    gender: str; activity_level: str

class UserOut(BaseModel):
    id: int; name: str; email: str; age: int
    height: float; weight: float; goal_weight: float
    gender: str; activity_level: str
    class Config: from_attributes = True

class DailyLogCreate(BaseModel):
    date: str; weight: Optional[float]=None; water_intake: Optional[float]=0
    calories_consumed: Optional[float]=0; workout_done: Optional[bool]=False
    notes: Optional[str]=None

class MealLogCreate(BaseModel):
    date: str; meal_type: str; food_name: str; calories: float
    protein: Optional[float]=0; carbs: Optional[float]=0; fat: Optional[float]=0

class WorkoutLogCreate(BaseModel):
    date: str; exercise: str; duration_minutes: int; notes: Optional[str]=None

class DietRecommendReq(BaseModel):
    meal_type: Optional[str]=None
    exclude_ingredients: Optional[List[str]]=None

class CustomFoodReq(BaseModel):
    calories: float
    protein: Optional[float]=20
    fat: Optional[float]=15
    sat_fat: Optional[float]=5
    cholesterol: Optional[float]=30
    sodium: Optional[float]=400
    carbs: Optional[float]=40
    fiber: Optional[float]=5
    sugar: Optional[float]=8
    ingredients: Optional[List[str]]=None
    n: Optional[int]=6

class IngredientSearchReq(BaseModel):
    ingredients: List[str]; n: Optional[int]=10

class Token(BaseModel):
    access_token: str; token_type: str

# ── Auth ────────────────────────────────────────────────────────────
@app.post("/auth/signup", response_model=UserOut)
def signup(u: UserCreate, db: Session = Depends(get_db)):
    if db.query(models.User).filter(models.User.email == u.email).first():
        raise HTTPException(400, "Email already registered")
    user = models.User(
        name=u.name, email=u.email,
        hashed_password=auth.get_password_hash(u.password),
        age=u.age, height=u.height, weight=u.weight,
        goal_weight=u.goal_weight, gender=u.gender, activity_level=u.activity_level,
    )
    db.add(user); db.commit(); db.refresh(user)
    return user

@app.post("/auth/login", response_model=Token)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(models.User).filter(models.User.email == form.username).first()
    if not user or not auth.verify_password(form.password, user.hashed_password):
        raise HTTPException(401, "Invalid credentials")
    token = auth.create_access_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer"}

# ── User / Dashboard ────────────────────────────────────────────────
@app.get("/user/me", response_model=UserOut)
def get_me(u: models.User = Depends(auth.get_current_user)):
    return u

@app.get("/user/dashboard")
def dashboard(u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    bmi     = nutrition.calculate_bmi(u.weight, u.height)
    bmr     = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee    = nutrition.calculate_tdee(bmr, u.activity_level)
    cal_info= nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    macros  = nutrition.get_macro_goals(cal_info["calorie_goal"], cal_info["goal_type"])
    water   = nutrition.water_intake_goal(u.weight, u.activity_level)

    today = str(date_type.today())
    today_log = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id, models.DailyLog.date==today).first()
    today_meals = db.query(models.MealLog).filter(models.MealLog.user_id==u.id, models.MealLog.date==today).all()
    today_workouts = db.query(models.WorkoutLog).filter(models.WorkoutLog.user_id==u.id, models.WorkoutLog.date==today).all()

    meals_cal  = sum(m.calories for m in today_meals)
    burned_cal = sum(w.calories_burned for w in today_workouts)
    net_cal    = meals_cal - burned_cal

    return {
        "user": {
            "name": u.name, "email": u.email, "age": u.age, "gender": u.gender,
            "height": u.height, "weight": u.weight, "goal_weight": u.goal_weight,
            "activity_level": u.activity_level,
        },
        "fitness": {
            "bmi": bmi, "bmi_category": nutrition.bmi_category(bmi),
            "bmr": bmr, "tdee": tdee,
            **cal_info, **macros, "water_goal_liters": water,
        },
        "today": {
            "date": today,
            "calories_consumed": today_log.calories_consumed if today_log else meals_cal,
            "water_intake": today_log.water_intake if today_log else 0,
            "workout_done": bool(today_workouts) or (today_log.workout_done if today_log else False),
            "weight_logged": today_log.weight if today_log else None,
            "meals": [{"meal_type": m.meal_type, "food_name": m.food_name, "calories": m.calories,
                       "protein": m.protein, "carbs": m.carbs, "fat": m.fat} for m in today_meals],
            "workouts": [{"id": w.id, "exercise": w.exercise, "duration_minutes": w.duration_minutes,
                          "calories_burned": w.calories_burned, "notes": w.notes} for w in today_workouts],
            "calories_burned": burned_cal, "net_calories": net_cal,
        },
    }

# ── Workout endpoints ────────────────────────────────────────────────
@app.get("/workouts/exercises")
def get_exercises():
    return {"exercises": [
        {"key": k, "label": v["label"], "icon": v["icon"], "met": v["met"], "category": v["category"]}
        for k, v in nutrition.WORKOUT_EXERCISES.items()
    ]}

@app.post("/workouts/log")
def log_workout(w: WorkoutLogCreate, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    burned = nutrition.calories_burned(w.exercise, w.duration_minutes, u.weight)
    log = models.WorkoutLog(user_id=u.id, date=w.date, exercise=w.exercise,
                            duration_minutes=w.duration_minutes, calories_burned=burned, notes=w.notes)
    db.add(log); db.commit(); db.refresh(log)
    return {"message": "Workout logged", "id": log.id, "calories_burned": burned}

@app.get("/workouts/logs")
def get_workout_logs(date: Optional[str]=None, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    q = db.query(models.WorkoutLog).filter(models.WorkoutLog.user_id==u.id)
    if date: q = q.filter(models.WorkoutLog.date==date)
    return [{"id": w.id, "date": w.date, "exercise": w.exercise,
             "duration_minutes": w.duration_minutes, "calories_burned": w.calories_burned, "notes": w.notes}
            for w in q.order_by(models.WorkoutLog.created_at.desc()).limit(50).all()]

@app.delete("/workouts/log/{log_id}")
def delete_workout(log_id: int, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    w = db.query(models.WorkoutLog).filter(models.WorkoutLog.id==log_id, models.WorkoutLog.user_id==u.id).first()
    if not w: raise HTTPException(404, "Not found")
    db.delete(w); db.commit()
    return {"message": "Deleted"}

# ── Daily logs ────────────────────────────────────────────────────────
@app.post("/logs/daily")
def add_daily_log(log: DailyLogCreate, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    existing = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id, models.DailyLog.date==log.date).first()
    if existing:
        for k, v in log.dict(exclude_unset=True).items(): setattr(existing, k, v)
        db.commit(); return {"message": "Updated", "id": existing.id}
    new = models.DailyLog(user_id=u.id, **log.dict())
    db.add(new); db.commit(); db.refresh(new)
    return {"message": "Created", "id": new.id}

@app.get("/logs/daily")
def get_daily_logs(days: int=30, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    logs = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id).order_by(models.DailyLog.date.desc()).limit(days).all()
    return [{"date": l.date, "weight": l.weight, "water_intake": l.water_intake,
             "calories_consumed": l.calories_consumed, "workout_done": l.workout_done, "notes": l.notes}
            for l in logs]

# ── Meal logs ─────────────────────────────────────────────────────────
@app.post("/logs/meal")
def add_meal(m: MealLogCreate, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    meal = models.MealLog(user_id=u.id, **m.dict())
    db.add(meal)
    daily = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id, models.DailyLog.date==m.date).first()
    if daily: daily.calories_consumed = (daily.calories_consumed or 0) + m.calories
    db.commit(); db.refresh(meal)
    return {"message": "Meal logged", "id": meal.id}

@app.get("/logs/meals")
def get_meals(date: Optional[str]=None, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    q = db.query(models.MealLog).filter(models.MealLog.user_id==u.id)
    if date: q = q.filter(models.MealLog.date==date)
    return [{"id": m.id, "date": m.date, "meal_type": m.meal_type, "food_name": m.food_name,
             "calories": m.calories, "protein": m.protein, "carbs": m.carbs, "fat": m.fat}
            for m in q.order_by(models.MealLog.created_at.desc()).limit(100).all()]

@app.delete("/logs/meal/{meal_id}")
def delete_meal(meal_id: int, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    m = db.query(models.MealLog).filter(models.MealLog.id==meal_id, models.MealLog.user_id==u.id).first()
    if not m: raise HTTPException(404, "Not found")
    db.delete(m); db.commit()
    return {"message": "Deleted"}

# ── Weekly stats ──────────────────────────────────────────────────────
@app.get("/stats/weekly")
def weekly_stats(u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    logs = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id).order_by(models.DailyLog.date.desc()).limit(7).all()
    bmr  = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee = nutrition.calculate_tdee(bmr, u.activity_level)
    cal  = nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    return {
        "calorie_goal": cal["calorie_goal"],
        "logs": [{"date": l.date, "weight": l.weight, "water_intake": l.water_intake,
                  "calories_consumed": l.calories_consumed, "workout_done": l.workout_done} for l in logs]
    }

# ── Weight prediction ─────────────────────────────────────────────────
@app.get("/predict/weight")
def weight_prediction(days: int=90, u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    from prediction import predict_weight_trajectory, get_progress_stats
    bmr  = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee = nutrition.calculate_tdee(bmr, u.activity_level)
    cal  = nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    logs = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id).order_by(models.DailyLog.date).all()
    log_history = [{"date": l.date, "weight": l.weight} for l in logs if l.weight]
    traj  = predict_weight_trajectory(u.weight, u.goal_weight, cal["calorie_goal"], tdee, days, log_history)
    stats = get_progress_stats(u.weight, u.goal_weight, log_history)
    return {"trajectory": traj, "stats": stats, "actual_logs": log_history}

# ══════════════════════════════════════════════════════════════════════
# ML RECOMMENDATION ENDPOINTS
# ══════════════════════════════════════════════════════════════════════

@app.post("/recommend/daily-plan")
def daily_plan(req: DietRecommendReq, u: models.User = Depends(auth.get_current_user)):
    bmr  = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee = nutrition.calculate_tdee(bmr, u.activity_level)
    cal  = nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    plan = ml_model.get_full_day_plan(cal["calorie_goal"], cal["goal_type"], req.exclude_ingredients)
    return {"calorie_goal": cal["calorie_goal"], "goal_type": cal["goal_type"], "plan": plan}

@app.post("/recommend/meal")
def meal_rec(req: DietRecommendReq, u: models.User = Depends(auth.get_current_user)):
    bmr  = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee = nutrition.calculate_tdee(bmr, u.activity_level)
    cal  = nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    recs = ml_model.get_diet_recommendation(cal["calorie_goal"], req.meal_type or "lunch", n=8, exclude_ingredients=req.exclude_ingredients)
    return {"recommendations": recs, "calorie_goal": cal["calorie_goal"]}

@app.post("/recommend/custom")
def custom_rec(req: CustomFoodReq, u: models.User = Depends(auth.get_current_user)):
    """Custom food recommendation — matches the Streamlit Custom Food Recommendation page."""
    vec = [req.calories, req.fat, req.sat_fat, req.cholesterol,
           req.sodium, req.carbs, req.fiber, req.sugar, req.protein]
    recs = ml_model.get_custom_food_recommendation(vec, req.ingredients, req.n)
    return {"recommendations": recs}

@app.post("/recommend/ingredients")
def ingredient_rec(req: IngredientSearchReq, u: models.User = Depends(auth.get_current_user)):
    recs = ml_model.get_ingredient_recipes(req.ingredients, req.n)
    return {"results": recs}

@app.get("/foods")
def list_foods(query: Optional[str]="", category: Optional[str]="", n: int=30, u: models.User = Depends(auth.get_current_user)):
    return {"foods": ml_model.search_foods(query or "", category or "", n)}

@app.get("/foods/categories")
def food_categories(u: models.User = Depends(auth.get_current_user)):
    return {"categories": ml_model.get_categories()}

# ══════════════════════════════════════════════════════════════════════
# SEED DATA ENDPOINT (pre-fills 7 days of data for chart testing)
# ══════════════════════════════════════════════════════════════════════
@app.post("/dev/seed-data")
def seed_data(u: models.User = Depends(auth.get_current_user), db: Session = Depends(get_db)):
    """Inserts 7 days of realistic test data so charts populate immediately."""
    import random, math
    bmr  = nutrition.calculate_bmr(u.weight, u.height, u.age, u.gender)
    tdee = nutrition.calculate_tdee(bmr, u.activity_level)
    cal  = nutrition.calculate_calorie_goal(tdee, u.weight, u.goal_weight)
    goal = cal["calorie_goal"]
    today = date_type.today()
    created = 0
    for i in range(7, 0, -1):
        d = str(today - timedelta(days=i))
        existing = db.query(models.DailyLog).filter(models.DailyLog.user_id==u.id, models.DailyLog.date==d).first()
        if existing: continue
        weight_delta = (u.weight - u.goal_weight) / 30 * i
        w = round(u.weight + weight_delta * 0.3 + random.uniform(-0.3, 0.3), 1)
        cal_consumed = round(goal * random.uniform(0.85, 1.1))
        water = round(random.uniform(1.5, 3.0), 1)
        log = models.DailyLog(user_id=u.id, date=d, weight=w,
                              water_intake=water, calories_consumed=cal_consumed,
                              workout_done=random.choice([True, True, False]))
        db.add(log); created += 1
        # Add sample meals
        sample_meals = [
            ("breakfast", "Idli + Sambar",        240, 9, 48,  3),
            ("lunch",     "Rice + Dal + Chicken", 580, 32, 66, 18),
            ("dinner",    "Chapati + Palak Dal",  380, 12, 52, 15),
            ("snack",     "Sprouted Moong Salad", 130,  9, 18,  2),
        ]
        for mt, fn, kcal, prot, carb, fat in sample_meals:
            meal = models.MealLog(user_id=u.id, date=d, meal_type=mt,
                                  food_name=fn, calories=kcal, protein=prot, carbs=carb, fat=fat)
            db.add(meal)
    db.commit()
    return {"message": f"Seeded {created} days of data successfully!",
            "tip": "Refresh the dashboard and progress pages to see charts."}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)