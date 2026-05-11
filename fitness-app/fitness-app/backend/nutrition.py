from random import randint as rnd
from typing import Dict
from config import ACTIVITY_MULTIPLIERS, NUTRITION_RANGES

# ── Fitness calculations ──────────────────────────────────────────

def calculate_bmi(weight: float, height: float) -> float:
    return round(weight / ((height / 100) ** 2), 2)

def bmi_category(bmi: float) -> str:
    if bmi < 18.5: return "Underweight"
    elif bmi < 25:  return "Normal weight"
    elif bmi < 30:  return "Overweight"
    return "Obese"

def calculate_bmr(weight: float, height: float, age: int, gender: str) -> float:
    """Mifflin-St Jeor equation."""
    base = 10 * weight + 6.25 * height - 5 * age
    return round(base + 5 if gender.lower() == "male" else base - 161, 2)

def calculate_tdee(bmr: float, activity: str) -> float:
    return round(bmr * ACTIVITY_MULTIPLIERS.get(activity, 1.375), 2)

def calculate_calorie_goal(tdee: float, current_weight: float, goal_weight: float) -> Dict:
    diff = goal_weight - current_weight
    if diff < -2:   adjustment, goal_type = -750, "Weight Loss"
    elif diff < 0:  adjustment, goal_type = -500, "Weight Loss"
    elif diff > 2:  adjustment, goal_type = +300, "Muscle Gain"
    elif diff > 0:  adjustment, goal_type = +200, "Lean Gain"
    else:           adjustment, goal_type =    0, "Maintenance"
    return {"calorie_goal": round(max(1200, tdee + adjustment)), "goal_type": goal_type, "adjustment": adjustment}

def get_macro_goals(calorie_goal: float, goal_type: str) -> Dict:
    p, c, f = (0.30, 0.45, 0.25) if goal_type in ("Muscle Gain", "Lean Gain") else (0.35, 0.40, 0.25)
    return {
        "protein_g": round(calorie_goal * p / 4, 1),
        "carbs_g":   round(calorie_goal * c / 4, 1),
        "fat_g":     round(calorie_goal * f / 9, 1),
    }

def water_intake_goal(weight_kg: float, activity_level: str) -> float:
    base = weight_kg * 0.033
    bonus = 0.5 if activity_level in ("very_active", "extra_active") else 0.25
    return round(base + bonus, 2)

# ── ML vector builder (matches user's nutrition.py) ──────────────

def build_nutrition_vector(meal_calories: float, meal_type: str) -> list:
    """9-element input vector for KNN model: calories + 8 macro ranges."""
    key = meal_type if meal_type in NUTRITION_RANGES else "snack"
    r = NUTRITION_RANGES[key]
    return [
        meal_calories,
        rnd(*r["fat"]),
        rnd(*r["sat_fat"]),
        rnd(*r["cholesterol"]),
        rnd(*r["sodium"]),
        rnd(*r["carbs"]),
        rnd(*r["fiber"]),
        rnd(*r["sugar"]),
        rnd(*r["protein"]),
    ]

# ── Workout calorie burn (MET-based) ─────────────────────────────

WORKOUT_EXERCISES = {
    "running":        {"label": "Running",          "icon": "🏃", "met": 9.8,  "category": "cardio"},
    "walking":        {"label": "Walking",           "icon": "🚶", "met": 3.5,  "category": "cardio"},
    "cycling":        {"label": "Cycling",           "icon": "🚴", "met": 7.5,  "category": "cardio"},
    "swimming":       {"label": "Swimming",          "icon": "🏊", "met": 8.0,  "category": "cardio"},
    "jump_rope":      {"label": "Jump Rope",         "icon": "🪢", "met": 11.0, "category": "cardio"},
    "hiit":           {"label": "HIIT",              "icon": "⚡", "met": 10.0, "category": "cardio"},
    "yoga":           {"label": "Yoga",              "icon": "🧘", "met": 3.0,  "category": "flexibility"},
    "strength":       {"label": "Strength Training", "icon": "🏋️", "met": 5.0,  "category": "strength"},
    "dancing":        {"label": "Dancing",           "icon": "💃", "met": 5.5,  "category": "cardio"},
    "football":       {"label": "Football",          "icon": "⚽", "met": 7.0,  "category": "sport"},
    "cricket":        {"label": "Cricket",           "icon": "🏏", "met": 4.8,  "category": "sport"},
    "badminton":      {"label": "Badminton",         "icon": "🏸", "met": 5.5,  "category": "sport"},
    "stair_climbing": {"label": "Stair Climbing",    "icon": "🪜", "met": 8.0,  "category": "cardio"},
    "elliptical":     {"label": "Elliptical",        "icon": "🔄", "met": 5.0,  "category": "cardio"},
}

def calories_burned(exercise_key: str, duration_minutes: int, weight_kg: float) -> float:
    ex = WORKOUT_EXERCISES.get(exercise_key)
    if not ex: return 0.0
    return round(ex["met"] * weight_kg * (duration_minutes / 60), 1)