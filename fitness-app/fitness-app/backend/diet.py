from typing import List, Dict, Optional
from ml_model import recommend, search_by_ingredients, get_all_foods, FEATURE_COLS
from nutrition import build_nutrition_vector, MEAL_MACRO_DISTRIBUTION


def get_meal_recommendations(
    calorie_goal: float,
    goal_type: str,
    meal_type: str,
    top_n: int = 5,
    exclude_ingredients: Optional[List[str]] = None,
) -> List[Dict]:
    """Generate ML-based recommendations for a specific meal slot."""
    # Distribute calories across meals
    distribution = {"breakfast": 0.25, "lunch": 0.35, "dinner": 0.30, "snack": 0.10}
    meal_calories = calorie_goal * distribution.get(meal_type, 0.25)

    macro = MEAL_MACRO_DISTRIBUTION.get(meal_type, MEAL_MACRO_DISTRIBUTION["lunch"])
    protein_cal = meal_calories * macro["protein"]
    carbs_cal   = meal_calories * macro["carbs"]
    fat_cal     = meal_calories * macro["fat"]

    protein_g = protein_cal / 4
    carbs_g   = carbs_cal  / 4
    fat_g     = fat_cal    / 9

    vec = build_nutrition_vector(
        meal_type=meal_type,
        calories=meal_calories,
        protein=protein_g,
        carbs=carbs_g,
        fat=fat_g,
    )

    # Set calorie range ± 30%
    cal_low  = meal_calories * 0.7
    cal_high = meal_calories * 1.3

    return recommend(
        nutrition_vector=vec,
        meal_type=meal_type,
        top_n=top_n,
        exclude_ingredients=exclude_ingredients,
        calorie_range=(cal_low, cal_high),
    )


def get_daily_meal_plan(
    calorie_goal: float,
    goal_type: str,
    exclude_ingredients: Optional[List[str]] = None,
) -> Dict:
    """Full day meal plan with ML recommendations."""
    return {
        "breakfast": get_meal_recommendations(calorie_goal, goal_type, "breakfast", top_n=4, exclude_ingredients=exclude_ingredients),
        "lunch":     get_meal_recommendations(calorie_goal, goal_type, "lunch",     top_n=5, exclude_ingredients=exclude_ingredients),
        "dinner":    get_meal_recommendations(calorie_goal, goal_type, "dinner",    top_n=5, exclude_ingredients=exclude_ingredients),
        "snack":     get_meal_recommendations(calorie_goal, goal_type, "snack",     top_n=3, exclude_ingredients=exclude_ingredients),
    }


def custom_ingredient_search(ingredients: List[str], top_n: int = 10) -> List[Dict]:
    return search_by_ingredients(ingredients, top_n=top_n)


def get_foods_list(meal_type: Optional[str] = None, category: Optional[str] = None) -> List[Dict]:
    return get_all_foods(meal_type=meal_type, category=category)
