ACTIVITY_MULTIPLIERS = {
    "sedentary":         1.2,
    "lightly_active":    1.375,
    "moderately_active": 1.55,
    "very_active":       1.725,
    "extra_active":      1.9,
}

# Per-meal nutrition sampling ranges for the KNN input vector
# Order matches model columns: fat, sat_fat, cholesterol, sodium, carbs, fiber, sugar, protein
NUTRITION_RANGES = {
    "breakfast": {
        "fat":         (5,  25),
        "sat_fat":     (1,  8),
        "cholesterol": (0,  80),
        "sodium":      (100,500),
        "carbs":       (25, 70),
        "fiber":       (2,  8),
        "sugar":       (2,  18),
        "protein":     (4,  20),
    },
    "lunch": {
        "fat":         (10, 35),
        "sat_fat":     (2,  12),
        "cholesterol": (20, 150),
        "sodium":      (200,700),
        "carbs":       (30, 80),
        "fiber":       (3,  12),
        "sugar":       (2,  12),
        "protein":     (15, 40),
    },
    "dinner": {
        "fat":         (10, 35),
        "sat_fat":     (2,  12),
        "cholesterol": (20, 150),
        "sodium":      (200,700),
        "carbs":       (20, 65),
        "fiber":       (3,  12),
        "sugar":       (1,  8),
        "protein":     (15, 40),
    },
    "snack": {
        "fat":         (3,  18),
        "sat_fat":     (1,  6),
        "cholesterol": (0,  40),
        "sodium":      (50, 350),
        "carbs":       (10, 35),
        "fiber":       (1,  5),
        "sugar":       (3,  18),
        "protein":     (2,  14),
    },
}