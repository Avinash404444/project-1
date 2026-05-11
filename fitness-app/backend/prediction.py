from typing import List, Dict, Optional
import math


def predict_weight_trajectory(
    current_weight: float,
    goal_weight: float,
    calorie_goal: float,
    tdee: float,
    days: int = 90,
    log_history: Optional[List[Dict]] = None,
) -> List[Dict]:
    """
    Adaptive weight prediction using calorie deficit/surplus.
    Uses actual logged weights to calibrate the model.
    """
    deficit_per_day = calorie_goal - tdee  # negative = deficit, positive = surplus
    kg_per_day_theoretical = deficit_per_day / 7700.0  # 7700 kcal ≈ 1 kg fat

    # Adaptive calibration using actual logs
    if log_history and len(log_history) >= 3:
        actual_weights = [l["weight"] for l in log_history if l.get("weight")]
        if len(actual_weights) >= 2:
            actual_change = actual_weights[-1] - actual_weights[0]
            n_days = len(actual_weights) - 1
            actual_rate = actual_change / max(n_days, 1)
            # Blend 60% actual rate, 40% theoretical
            effective_rate = 0.6 * actual_rate + 0.4 * kg_per_day_theoretical
        else:
            effective_rate = kg_per_day_theoretical
    else:
        effective_rate = kg_per_day_theoretical

    # Non-linear adaptation: rate slows as body approaches goal (metabolic adaptation)
    trajectory = []
    weight = current_weight

    for day in range(days + 1):
        # Metabolic adaptation factor — reduces rate over time
        progress = abs(weight - current_weight) / max(abs(goal_weight - current_weight), 0.01)
        adaptation = 1.0 - 0.3 * min(progress, 1.0)  # max 30% slowdown
        daily_change = effective_rate * adaptation

        # Plateau simulation: minor variance
        variance = math.sin(day * 0.3) * 0.05  # tiny oscillation
        weight += daily_change + variance

        # Don't overshoot goal
        if effective_rate < 0 and weight < goal_weight:
            weight = goal_weight
        elif effective_rate > 0 and weight > goal_weight:
            weight = goal_weight

        trajectory.append({
            "day": day,
            "predicted_weight": round(weight, 2),
        })

    return trajectory


def get_progress_stats(
    current_weight: float,
    goal_weight: float,
    log_history: List[Dict],
) -> Dict:
    """Compute progress statistics from logs."""
    actual_weights = [(l["date"], l["weight"]) for l in log_history if l.get("weight")]

    if not actual_weights:
        return {
            "total_lost": 0,
            "avg_weekly_change": 0,
            "trend": "No data yet",
            "completion_pct": 0,
        }

    start_weight = actual_weights[0][1]
    latest_weight = actual_weights[-1][1]
    total_change = latest_weight - start_weight
    n_weeks = max(len(actual_weights) / 7, 1)
    weekly_change = total_change / n_weeks

    total_to_go = abs(goal_weight - current_weight)
    if total_to_go > 0:
        done = abs(start_weight - latest_weight)
        pct = min(round(done / (done + total_to_go) * 100, 1), 100)
    else:
        pct = 100

    if total_change < -0.1:
        trend = "Losing weight ↓"
    elif total_change > 0.1:
        trend = "Gaining weight ↑"
    else:
        trend = "Maintaining ↔"

    return {
        "total_change": round(total_change, 2),
        "avg_weekly_change": round(weekly_change, 2),
        "trend": trend,
        "completion_pct": pct,
        "start_weight": start_weight,
        "latest_weight": latest_weight,
    }
