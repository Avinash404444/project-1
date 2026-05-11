"""
ML recommendation engine.
Uses the KNN pipeline from the uploaded model.py:
  scaling → nn_predictor → build_pipeline → recommend → output_recommended_recipes
Dataset columns 6-14 = Calories, Fat, SatFat, Cholesterol, Sodium, Carbs, Fiber, Sugar, Protein
"""
import re
import numpy as np
import pandas as pd
from sklearn.preprocessing import StandardScaler
from sklearn.neighbors import NearestNeighbors
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import FunctionTransformer
from typing import List, Optional

# ══════════════════════════════════════════════════════════════════
# EMBEDDED SOUTH INDIAN RECIPE DATASET
# Columns: RecipeId, Name, CookTime, PrepTime, TotalTime,
#          RecipeIngredientParts,
#          Calories, FatContent, SaturatedFatContent, CholesterolContent,
#          SodiumContent, CarbohydrateContent, FiberContent, SugarContent, ProteinContent,
#          RecipeInstructions, RecipeCategory
# ══════════════════════════════════════════════════════════════════

_RAW = [
  # id  Name                        Cook  Prep  Total   Ingredients-string                                                                               Cal    Fat  SatF  Chol  Sod   Carb  Fib  Sug  Prot  Instructions                                                                     Category
  (1,  "Idli",                     "15", "480","495",  '"rice" "urad dal" "salt" "water"',                                                             120,   0.5,  0.1,   0,  180,  24,   1,   0.5,  4,  '"Soak rice and urad dal" "Grind to batter" "Ferment overnight" "Steam in molds"',  "Breakfast"),
  (2,  "Plain Dosa",               "20", "480","500",  '"rice" "urad dal" "oil" "salt"',                                                               170,   4,    0.5,   0,  200,  30,   1,   0.5,  4,  '"Make batter" "Ferment" "Spread on tawa" "Cook until crisp"',                     "Breakfast"),
  (3,  "Masala Dosa",              "25", "480","505",  '"rice" "urad dal" "potato" "onion" "oil" "mustard seeds" "turmeric"',                          280,   8,    1,     5,  350,  45,   2,   1,    6,  '"Make dosa batter" "Prepare potato masala" "Stuff and fold dosa"',               "Breakfast"),
  (4,  "Rava Dosa",                "15", "10", "25",   '"semolina" "rice flour" "oil" "onion" "green chili" "cumin"',                                  210,   7,    1,     0,  280,  32,   1,   1,    5,  '"Mix semolina and rice flour" "Add water to thin batter" "Cook on hot tawa"',    "Breakfast"),
  (5,  "Upma",                     "20", "10", "30",   '"semolina" "oil" "mustard seeds" "curry leaves" "onion" "green chili" "water"',                200,   6,    1,     0,  320,  30,   3,   1,    5,  '"Roast semolina" "Temper mustard seeds" "Add water" "Cook until thick"',         "Breakfast"),
  (6,  "Pongal",                   "30", "10", "40",   '"rice" "moong dal" "ghee" "pepper" "cumin" "ginger" "cashew"',                                 280,   8,    3,     8,  250,  42,   3,   1,    8,  '"Cook rice and dal together" "Add ghee and spices" "Garnish with cashew"',       "Breakfast"),
  (7,  "Idiyappam",                "15", "30", "45",   '"rice flour" "salt" "water" "coconut milk"',                                                   150,   1,    0.5,   0,  120,  32,   1,   0.5,  3,  '"Press rice flour through mould" "Steam for 10 minutes" "Serve with coconut milk"', "Breakfast"),
  (8,  "Appam",                    "20", "480","500",  '"rice" "coconut milk" "yeast" "sugar"',                                                        160,   3,    2,     0,  150,  30,   1,   2,    3,  '"Soak rice" "Blend with coconut milk" "Ferment" "Cook in appam pan"',            "Breakfast"),
  (9,  "Pesarattu",                "15", "240","255",  '"green moong dal" "ginger" "green chili" "cumin" "oil"',                                       200,   4,    0.5,   0,  250,  28,   5,   1,   12,  '"Soak moong dal" "Grind coarsely" "Spread on tawa" "Cook both sides"',           "Breakfast"),
  (10, "Rava Idli",                "20", "15", "35",   '"semolina" "yogurt" "carrot" "green chili" "mustard seeds" "curry leaves"',                    180,   5,    1,     5,  300,  28,   2,   1,    5,  '"Mix semolina with yogurt" "Add vegetables and spices" "Steam in molds"',       "Breakfast"),
  (11, "Oats Idli",                "20", "10", "30",   '"oats" "yogurt" "semolina" "mustard seeds" "curry leaves"',                                    120,   2,    0.5,   0,  180,  20,   3,   1,    6,  '"Dry roast oats" "Mix with yogurt and semolina" "Steam in molds"',              "Breakfast"),
  (12, "Ragi Dosa",                "15", "10", "25",   '"ragi flour" "rice flour" "onion" "green chili" "oil"',                                        150,   3,    0.5,   0,  200,  26,   3,   0.5,  5,  '"Mix ragi and rice flour" "Add vegetables" "Spread thin on tawa"',             "Breakfast"),
  (13, "Bread Upma",               "15", "5",  "20",   '"bread" "oil" "onion" "tomato" "green chili" "mustard seeds"',                                 230,   7,    1,     0,  350,  35,   2,   2,    6,  '"Cut bread into pieces" "Temper spices" "Add bread and toss"',                   "Breakfast"),
  (14, "Egg Dosa",                 "15", "480","495",  '"rice" "urad dal" "egg" "oil" "onion" "chili"',                                                240,   9,    2,   185,  320,  30,   1,   1,   12,  '"Spread dosa batter" "Break egg on top" "Cook until set"',                       "Breakfast"),
  (15, "Poha",                     "15", "10", "25",   '"flattened rice" "oil" "mustard seeds" "onion" "turmeric" "lemon"',                            180,   4,    0.5,   0,  290,  32,   2,   1,    4,  '"Rinse poha" "Temper spices with onion" "Add poha and mix"',                    "Breakfast"),
  (16, "Puttu",                    "20", "15", "35",   '"rice flour" "coconut" "salt" "water"',                                                        200,   3,    2,     0,  200,  38,   2,   1,    5,  '"Mix rice flour with water" "Layer with coconut in mould" "Steam 10 min"',      "Breakfast"),
  (17, "Adai Dosa",                "20", "120","140",  '"rice" "chana dal" "toor dal" "urad dal" "red chili" "asafoetida"',                            220,   6,    1,     0,  280,  30,   4,   1,   10,  '"Soak rice and dals" "Grind coarsely" "Spread thick on tawa"',                  "Breakfast"),
  (18, "Poori",                    "20", "15", "35",   '"wheat flour" "oil" "salt" "water"',                                                           280,  12,    2,     0,  200,  38,   2,   1,    5,  '"Knead dough" "Roll into circles" "Deep fry until puffed"',                     "Breakfast"),
  (19, "Set Dosa",                 "20", "480","500",  '"rice" "urad dal" "fenugreek" "oil" "salt"',                                                   300,   8,    1,     0,  300,  48,   2,   1,    7,  '"Make thick batter" "Pour small rounds" "Cook soft on tawa"',                   "Breakfast"),
  (20, "Neer Dosa",                "15", "120","135",  '"rice" "coconut" "water" "salt"',                                                              120,   2,    1,     0,  100,  24,   0.5, 0.5,  2,  '"Grind soaked rice with coconut" "Make thin batter" "Cook paper-thin"',         "Breakfast"),
  # Rice dishes
  (21, "Curd Rice",                "5",  "5",  "10",   '"rice" "yogurt" "mustard seeds" "curry leaves" "green chili" "ginger"',                        220,   5,    2,    10,  250,  38,   0.5, 3,    7,  '"Cook rice soft" "Mix with yogurt" "Temper mustard and curry leaves"',          "Rice"),
  (22, "Lemon Rice",               "15", "10", "25",   '"rice" "lemon" "turmeric" "peanuts" "mustard seeds" "curry leaves" "oil"',                     250,   7,    1,     0,  350,  45,   1,   1,    4,  '"Cook rice" "Temper spices" "Add lemon juice and mix"',                         "Rice"),
  (23, "Coconut Rice",             "15", "10", "25",   '"rice" "coconut" "oil" "mustard seeds" "cashew" "curry leaves"',                               260,   8,    5,     0,  200,  44,   2,   1,    4,  '"Cook rice" "Grate coconut" "Mix with tempered spices"',                        "Rice"),
  (24, "Tamarind Rice",            "20", "15", "35",   '"rice" "tamarind" "oil" "mustard seeds" "peanuts" "red chili" "curry leaves"',                 280,   8,    1,     0,  450,  48,   2,   3,    5,  '"Prepare tamarind paste" "Temper spices" "Mix with rice"',                     "Rice"),
  (25, "Tomato Rice",              "20", "10", "30",   '"rice" "tomato" "onion" "oil" "mustard seeds" "turmeric" "spices"',                            240,   6,    1,     0,  380,  43,   2,   4,    5,  '"Temper spices" "Add tomatoes and cook" "Mix with rice"',                      "Rice"),
  (26, "Bisi Bele Bath",           "40", "20", "60",   '"rice" "toor dal" "vegetables" "ghee" "tamarind" "sambar powder" "spices"',                    320,   9,    3,     5,  500,  52,   5,   3,   10,  '"Cook rice and dal" "Add vegetables and tamarind" "Season with ghee"',         "Rice"),
  (27, "Vangi Bath",               "25", "15", "40",   '"rice" "brinjal" "oil" "vangi bath powder" "peanuts" "mustard"',                               270,   7,    1,     0,  400,  46,   3,   2,    5,  '"Fry brinjal pieces" "Cook with vangi bath powder" "Mix with rice"',           "Rice"),
  (28, "Chicken Biryani",          "45", "30", "75",   '"basmati rice" "chicken" "yogurt" "onion" "tomato" "spices" "ghee" "saffron"',                 480,  15,    4,    80,  700,  58,   2,   2,   28,  '"Marinate chicken" "Cook rice separately" "Layer and dum cook"',               "Rice"),
  (29, "Vegetable Biryani",        "35", "20", "55",   '"basmati rice" "mixed vegetables" "yogurt" "spices" "ghee" "saffron"',                         380,  12,    3,     0,  600,  62,   3,   3,    8,  '"Marinate vegetables" "Cook rice" "Layer and dum cook"',                       "Rice"),
  (30, "Ghee Rice",                "20", "10", "30",   '"basmati rice" "ghee" "spices" "cashew" "raisins" "onion"',                                    350,  14,    7,    20,  200,  48,   0.5, 2,    4,  '"Fry cashew in ghee" "Add spices and rice" "Cook until done"',                 "Rice"),
  (31, "Mutton Biryani",           "60", "30", "90",   '"basmati rice" "mutton" "yogurt" "spices" "ghee" "onion" "saffron"',                           520,  18,    6,    90,  750,  58,   2,   2,   30,  '"Marinate mutton" "Cook rice" "Layer and slow cook"',                          "Rice"),
  (32, "Egg Biryani",              "30", "20", "50",   '"basmati rice" "egg" "onion" "tomato" "spices" "oil" "yogurt"',                                400,  12,    3,   185,  650,  58,   2,   2,   18,  '"Hard boil eggs" "Cook spiced rice" "Combine and serve"',                      "Rice"),
  (33, "Prawn Biryani",            "40", "20", "60",   '"basmati rice" "prawn" "yogurt" "spices" "ghee" "onion"',                                      440,  14,    3,   100,  680,  56,   2,   2,   26,  '"Marinate prawns" "Cook rice" "Layer and dum cook"',                           "Rice"),
  (34, "Brown Rice",               "30", "5",  "35",   '"brown rice" "water" "salt"',                                                                  215,   1.5,  0.3,   0,   10,  45,   2,   0,    5,  '"Rinse brown rice" "Cook with 2x water" "Simmer 40 minutes"',                  "Rice"),
  (35, "Kanji",                    "20", "5",  "25",   '"rice" "water" "salt" "ginger"',                                                               150,   1,    0.2,   0,  100,  32,   1,   0,    3,  '"Boil rice in excess water" "Add ginger" "Cook to porridge"',                  "Rice"),
  # Dal and Curry
  (36, "Sambar",                   "30", "15", "45",   '"toor dal" "tamarind" "tomato" "drumstick" "sambar powder" "mustard" "curry leaves"',          120,   3,    0.5,   0,  500,  18,   4,   3,    6,  '"Cook dal" "Prepare tamarind water" "Add vegetables and simmer"',              "Curry"),
  (37, "Rasam",                    "20", "10", "30",   '"tamarind" "tomato" "pepper" "cumin" "rasam powder" "mustard" "curry leaves"',                  60,   1.5,  0.2,   0,  400,  10,   1,   2,    2,  '"Extract tamarind juice" "Add tomatoes and spices" "Simmer"',                 "Curry"),
  (38, "Dal Tadka",                "25", "10", "35",   '"toor dal" "onion" "tomato" "ghee" "cumin" "turmeric" "red chili"',                            160,   5,    2,     5,  350,  22,   4,   3,    9,  '"Pressure cook dal" "Prepare tempering" "Combine and simmer"',                "Curry"),
  (39, "Palak Dal",                "25", "10", "35",   '"toor dal" "spinach" "onion" "tomato" "spices" "oil"',                                         170,   4,    1,     0,  380,  24,   6,   2,   11,  '"Cook dal" "Blanch spinach" "Combine with tempered spices"',                  "Curry"),
  (40, "Avial",                    "25", "20", "45",   '"mixed vegetables" "coconut" "yogurt" "curry leaves" "cumin" "green chili"',                   180,   9,    5,     5,  300,  22,   5,   3,    4,  '"Cook vegetables" "Grind coconut with spices" "Combine"',                    "Curry"),
  (41, "Kootu",                    "25", "15", "40",   '"vegetables" "chana dal" "coconut" "cumin" "pepper" "oil"',                                    160,   7,    4,     0,  280,  20,   5,   2,    6,  '"Cook dal and vegetables" "Grind coconut" "Combine and cook"',               "Curry"),
  (42, "Mor Kuzhambu",             "20", "10", "30",   '"yogurt" "coconut" "cumin" "green chili" "curry leaves" "vegetables"',                         130,   6,    3,    10,  350,  14,   2,   4,    4,  '"Grind coconut with spices" "Mix with yogurt" "Add vegetables and heat"',    "Curry"),
  (43, "Pumpkin Curry",            "20", "10", "30",   '"pumpkin" "coconut" "mustard" "curry leaves" "red chili" "oil"',                               150,   7,    4,     0,  280,  20,   3,   5,    3,  '"Cut pumpkin" "Cook with tempered spices" "Add coconut"',                    "Curry"),
  (44, "Rajma Curry",              "40", "10", "50",   '"kidney beans" "onion" "tomato" "spices" "oil" "garlic" "ginger"',                             210,   4,    0.5,   0,  450,  30,   8,   2,   12,  '"Soak and cook rajma" "Prepare masala" "Combine and simmer"',                "Curry"),
  (45, "Chole",                    "35", "10", "45",   '"chickpeas" "onion" "tomato" "spices" "oil" "garlic" "ginger"',                                220,   6,    1,     0,  500,  32,   7,   3,   11,  '"Cook chickpeas" "Prepare thick masala" "Combine"',                          "Curry"),
  (46, "Palak Paneer",             "20", "15", "35",   '"spinach" "paneer" "cream" "onion" "tomato" "spices" "oil"',                                   250,  18,    7,    40,  500,  12,   3,   4,   14,  '"Blanch spinach and blend" "Fry paneer" "Cook in spinach gravy"',            "Curry"),
  (47, "Mutter Paneer",            "20", "15", "35",   '"paneer" "peas" "onion" "tomato" "spices" "cream" "oil"',                                      240,  16,    7,    35,  480,  15,   4,   3,   13,  '"Prepare onion-tomato base" "Add peas and paneer" "Simmer"',                 "Curry"),
  (48, "Beans Poriyal",            "15", "10", "25",   '"green beans" "coconut" "mustard" "curry leaves" "oil"',                                       120,   5,    2,     0,  230,  16,   5,   2,    4,  '"Cut beans" "Temper spices" "Add beans and coconut"',                       "Curry"),
  (49, "Cabbage Poriyal",          "15", "10", "25",   '"cabbage" "coconut" "mustard" "curry leaves" "oil" "turmeric"',                                100,   5,    2,     0,  200,  12,   3,   3,    2,  '"Shred cabbage" "Temper spices" "Add cabbage and cook"',                    "Curry"),
  (50, "Keerai Masiyal",           "15", "10", "25",   '"spinach" "toor dal" "garlic" "oil" "mustard" "red chili"',                                    100,   4,    1,     0,  280,  12,   5,   1,    5,  '"Cook spinach and dal" "Mash together" "Add tempering"',                    "Curry"),
  # Non-veg
  (51, "Chicken Curry",            "35", "20", "55",   '"chicken" "onion" "tomato" "spices" "oil" "garlic" "ginger" "yogurt"',                         280,  16,    4,    85,  650,   8,   2,   3,   28,  '"Marinate chicken" "Cook onion-tomato masala" "Add chicken"',                "Non-Veg"),
  (52, "Chicken Chettinad",        "40", "20", "60",   '"chicken" "chettinad spices" "onion" "tomato" "oil" "coconut"',                                320,  20,    5,    90,  700,   6,   2,   2,   30,  '"Dry roast spices" "Prepare masala" "Cook chicken in spices"',               "Non-Veg"),
  (53, "Pepper Chicken",           "25", "20", "45",   '"chicken" "pepper" "cumin" "onion" "oil" "curry leaves"',                                      300,  18,    4,    90,  600,   5,   1,   1,   30,  '"Marinate chicken with pepper" "Fry with spices" "Cook through"',          "Non-Veg"),
  (54, "Chicken 65",               "20", "30", "50",   '"chicken" "spices" "egg" "cornflour" "oil" "red chili" "curry leaves"',                        350,  22,    5,    90,  700,  12,   1,   2,   28,  '"Marinate chicken" "Deep fry" "Toss with spices"',                          "Non-Veg"),
  (55, "Butter Chicken",           "30", "20", "50",   '"chicken" "butter" "cream" "tomato" "spices" "onion" "garlic"',                                380,  26,    9,    90,  700,  14,   1,   6,   26,  '"Grill chicken" "Prepare makhani sauce" "Combine"',                        "Non-Veg"),
  (56, "Mutton Curry",             "60", "20", "80",   '"mutton" "onion" "tomato" "spices" "oil" "yogurt" "garlic" "ginger"',                          350,  24,    8,   100,  700,   6,   1,   2,   30,  '"Marinate mutton" "Cook masala" "Pressure cook together"',                 "Non-Veg"),
  (57, "Mutton Chettinad",         "60", "20", "80",   '"mutton" "chettinad spices" "onion" "tomato" "oil" "coconut"',                                 380,  26,    8,   100,  750,   5,   1,   2,   32,  '"Dry roast spices" "Cook mutton with masala" "Simmer"',                    "Non-Veg"),
  (58, "Fish Curry",               "25", "15", "40",   '"fish" "tamarind" "tomato" "spices" "oil" "coconut" "mustard"',                                230,  12,    2,    70,  600,   8,   1,   2,   25,  '"Clean fish" "Prepare tamarind gravy" "Cook fish in gravy"',               "Non-Veg"),
  (59, "Meen Kuzhambu",            "25", "15", "40",   '"fish" "tamarind" "spices" "oil" "fenugreek" "red chili"',                                     240,  12,    2,    70,  650,   8,   2,   3,   26,  '"Temper spices" "Add tamarind water" "Cook fish"',                         "Non-Veg"),
  (60, "Prawn Curry",              "20", "15", "35",   '"prawn" "coconut" "onion" "tomato" "spices" "oil"',                                            220,  11,    4,   100,  650,   6,   1,   2,   24,  '"Clean prawns" "Prepare coconut masala" "Cook prawns"',                    "Non-Veg"),
  (61, "Prawn Masala",             "20", "15", "35",   '"prawn" "onion" "tomato" "spices" "oil" "garlic" "ginger"',                                    250,  13,    3,   100,  680,   8,   1,   3,   26,  '"Fry prawns" "Cook masala" "Combine and simmer"',                          "Non-Veg"),
  (62, "Egg Curry",                "20", "10", "30",   '"egg" "onion" "tomato" "spices" "oil" "garlic" "ginger"',                                      200,  14,    3,   370,  550,   8,   1,   3,   13,  '"Hard boil eggs" "Prepare curry base" "Add eggs"',                        "Non-Veg"),
  (63, "Chicken Tikka",            "20", "240","260",  '"chicken" "yogurt" "spices" "lemon" "oil"',                                                    200,   8,    2,    85,  550,   4,   0,   1,   30,  '"Marinate chicken" "Skewer pieces" "Grill until charred"',                "Non-Veg"),
  (64, "Fish Fry",                 "15", "10", "25",   '"fish" "spices" "oil" "lemon"',                                                                250,  14,    2,    75,  650,   6,   0,   1,   28,  '"Marinate fish" "Shallow fry" "Drain on paper"',                           "Non-Veg"),
  (65, "Prawn Fry",                "15", "10", "25",   '"prawn" "spices" "oil" "lemon" "garlic"',                                                      230,  13,    2,   100,  620,   4,   0,   1,   26,  '"Clean prawns" "Marinate with spices" "Pan fry"',                         "Non-Veg"),
  (66, "Chicken Varuval",          "25", "20", "45",   '"chicken" "spices" "onion" "oil" "curry leaves"',                                              300,  18,    4,    85,  650,   4,   1,   1,   30,  '"Marinate chicken" "Dry fry with spices" "Add curry leaves"',             "Non-Veg"),
  (67, "Keema Curry",              "30", "15", "45",   '"minced meat" "onion" "tomato" "spices" "oil" "peas"',                                         320,  20,    6,    85,  650,   8,   2,   3,   28,  '"Fry onions" "Add keema and cook" "Add spices and simmer"',               "Non-Veg"),
  (68, "Liver Fry",                "20", "10", "30",   '"chicken liver" "spices" "onion" "oil" "pepper"',                                              280,  16,    4,   130,  700,   5,   1,   1,   32,  '"Clean liver" "Marinate" "Stir fry with onions"',                         "Non-Veg"),
  (69, "Crab Curry",               "35", "20", "55",   '"crab" "coconut" "spices" "onion" "tomato" "oil"',                                             220,  12,    4,    80,  700,   6,   1,   2,   22,  '"Clean crab" "Prepare coconut masala" "Cook crab"',                       "Non-Veg"),
  (70, "Kerala Fish Curry",        "25", "15", "40",   '"fish" "coconut milk" "kudampuli" "spices" "oil" "ginger"',                                    250,  14,    8,    70,  680,   8,   1,   2,   26,  '"Prepare coconut milk gravy" "Add kudampuli" "Cook fish"',               "Non-Veg"),
  # Snacks
  (71, "Medu Vada",                "20", "240","260",  '"urad dal" "oil" "pepper" "cumin" "curry leaves"',                                             120,   6,    1,     0,  250,  14,   2,   1,    5,  '"Soak and grind urad dal" "Shape into donuts" "Deep fry"',               "Snack"),
  (72, "Masala Vada",              "20", "120","140",  '"chana dal" "spices" "onion" "oil" "ginger" "curry leaves"',                                   140,   7,    1,     0,  280,  15,   3,   1,    6,  '"Soak chana dal" "Grind with spices" "Shape and deep fry"',              "Snack"),
  (73, "Pakoda",                   "15", "10", "25",   '"onion" "besan" "oil" "spices" "curry leaves"',                                                220,  12,    2,     0,  350,  22,   2,   1,    6,  '"Make batter" "Dip onions" "Deep fry until crisp"',                      "Snack"),
  (74, "Bajji",                    "15", "10", "25",   '"vegetables" "besan" "oil" "spices" "baking soda"',                                            200,  10,    1,     0,  280,  24,   2,   2,    4,  '"Prepare batter" "Coat vegetables" "Deep fry"',                          "Snack"),
  (75, "Murukku",                  "20", "15", "35",   '"rice flour" "oil" "butter" "spices" "sesame"',                                                130,   6,    2,     0,  200,  18,   1,   0,    2,  '"Mix rice flour with spices" "Press through mould" "Deep fry"',          "Snack"),
  (76, "Sundal",                   "10", "480","490",  '"chickpeas" "coconut" "mustard" "curry leaves" "oil"',                                         160,   5,    2,     0,  250,  22,   6,   2,    8,  '"Soak chickpeas overnight" "Pressure cook" "Temper and mix"',            "Snack"),
  (77, "Peanut Chikki",            "15", "5",  "20",   '"peanuts" "jaggery"',                                                                          200,  10,    1,     0,   50,  24,   2,  15,    8,  '"Roast peanuts" "Melt jaggery" "Mix and set"',                           "Snack"),
  (78, "Sprouted Moong Salad",     "5",  "720","725",  '"moong sprouts" "tomato" "onion" "lemon" "green chili" "salt"',                                120,   2,    0,     0,  200,  18,   5,   3,    8,  '"Sprout moong beans" "Chop vegetables" "Mix with lemon"',               "Snack"),
  (79, "Samosa",                   "20", "20", "40",   '"maida" "potato" "peas" "spices" "oil"',                                                       250,  13,    2,     0,  400,  30,   3,   2,    5,  '"Make dough" "Prepare filling" "Stuff and fold" "Deep fry"',             "Snack"),
  (80, "Bread Pakoda",             "15", "10", "25",   '"bread" "besan" "potato" "oil" "spices"',                                                      220,  10,    2,     0,  350,  28,   2,   2,    6,  '"Stuff bread with potato filling" "Dip in batter" "Deep fry"',          "Snack"),
  (81, "Corn Sundal",              "10", "5",  "15",   '"corn" "coconut" "mustard" "curry leaves" "oil"',                                              150,   4,    2,     0,  200,  28,   4,   3,    4,  '"Boil corn" "Temper spices" "Mix with coconut"',                         "Snack"),
  (82, "Boiled Peanuts",           "20", "5",  "25",   '"peanuts" "salt" "water"',                                                                     120,   6,    1,     0,  100,  12,   3,   1,    6,  '"Soak peanuts" "Boil with salt" "Drain and serve"',                      "Snack"),
  (83, "Roasted Chana",            "10", "5",  "15",   '"chana" "spices" "oil"',                                                                       130,   3,    0.5,   0,  150,  20,   5,   2,    8,  '"Roast chana in pan" "Add spices" "Cool and serve"',                    "Snack"),
  (84, "Banana Chips",             "15", "10", "25",   '"raw banana" "coconut oil" "salt" "turmeric"',                                                 180,  10,    8,     0,  100,  22,   2,   5,    1,  '"Slice banana thin" "Deep fry in coconut oil" "Drain"',                 "Snack"),
  (85, "Masala Corn",              "10", "5",  "15",   '"corn" "butter" "spices" "lemon" "chaat masala"',                                              160,   4,    2,     0,  400,  30,   4,   5,    4,  '"Boil corn" "Add butter and spices" "Squeeze lemon"',                   "Snack"),
  # Soups
  (86, "Pepper Rasam",             "15", "10", "25",   '"tamarind" "tomato" "pepper" "cumin" "garlic" "mustard"',                                       65,   1.5,  0.2,   0,  420,  10,   1,   2,    2,  '"Prepare tamarind extract" "Add spices" "Boil and simmer"',             "Soup"),
  (87, "Garlic Rasam",             "15", "10", "25",   '"garlic" "tamarind" "tomato" "pepper" "spices" "mustard"',                                      60,   1.5,  0.2,   0,  400,   9,   1,   2,    2,  '"Crush garlic" "Prepare tamarind water" "Simmer with spices"',          "Soup"),
  (88, "Chicken Soup",             "30", "15", "45",   '"chicken" "vegetables" "spices" "pepper" "salt" "ginger"',                                     150,   5,    1,    60,  700,   6,   1,   2,   18,  '"Boil chicken with vegetables" "Strain broth" "Season"',               "Soup"),
  (89, "Tomato Soup",              "20", "10", "30",   '"tomato" "cream" "butter" "spices" "onion" "garlic"',                                          100,   3,    1,     5,  600,  16,   2,   8,    2,  '"Cook tomatoes with onion" "Blend smooth" "Add cream"',                "Soup"),
  (90, "Sweet Corn Soup",          "15", "10", "25",   '"corn" "milk" "cornstarch" "spices" "butter" "pepper"',                                        140,   3,    1,     5,  550,  24,   2,   6,    4,  '"Boil corn" "Blend half" "Thicken with cornstarch"',                    "Soup"),
  # Healthy / High Protein
  (91, "Boiled Chicken Breast",    "20", "10", "30",   '"chicken breast" "salt" "spices" "lemon" "garlic"',                                            165,   3.6,  1,    85,   74,   0,   0,   0,   31,  '"Season chicken" "Boil in water" "Slice and serve"',                    "Healthy"),
  (92, "Grilled Fish",             "15", "10", "25",   '"fish" "spices" "lemon" "oil" "garlic"',                                                       180,   5,    1,    70,  300,   0,   0,   0,   30,  '"Marinate fish" "Grill on hot pan" "Serve with lemon"',                "Healthy"),
  (93, "Egg White Omelette",       "10", "5",  "15",   '"egg white" "vegetables" "oil" "pepper" "salt"',                                               100,   4,    1,     5,  300,   2,   0,   1,   11,  '"Separate egg whites" "Whisk" "Cook with vegetables"',                 "Healthy"),
  (94, "Paneer Bhurji",            "15", "10", "25",   '"paneer" "onion" "tomato" "spices" "oil" "capsicum"',                                          230,  16,    7,    40,  400,   6,   1,   3,   16,  '"Crumble paneer" "Cook with onion and tomato" "Season"',               "Healthy"),
  (95, "Tofu Stir Fry",            "15", "10", "25",   '"tofu" "vegetables" "oil" "spices" "garlic" "ginger"',                                         160,   9,    1,     0,  350,  10,   3,   3,   12,  '"Press tofu" "Fry until golden" "Add vegetables and spices"',          "Healthy"),
  (96, "Quinoa Upma",              "20", "10", "30",   '"quinoa" "vegetables" "oil" "spices" "mustard" "curry leaves"',                                210,   4,    0.5,   0,  280,  34,   4,   1,    8,  '"Rinse quinoa" "Temper spices" "Cook quinoa with vegetables"',         "Healthy"),
  (97, "Greek Yogurt with Fruits", "0",  "5",  "5",    '"greek yogurt" "mixed fruits" "honey" "nuts"',                                                 150,   3,    1,    10,   80,  20,   1,  15,   10,  '"Take yogurt in bowl" "Add fruits and honey" "Mix"',                   "Healthy"),
  (98, "Sprouted Salad",           "0",  "720","720",  '"mixed sprouts" "tomato" "onion" "carrot" "lemon" "salt" "pepper"',                            130,   2,    0,     0,  180,  20,   6,   3,    9,  '"Sprout mixed beans" "Chop vegetables" "Toss with lemon"',             "Healthy"),
  (99, "Dal Palak",                "25", "10", "35",   '"toor dal" "spinach" "spices" "oil" "garlic" "ginger"',                                        170,   4,    1,     0,  380,  24,   6,   2,   11,  '"Cook dal" "Wilt spinach" "Combine with tempering"',                   "Healthy"),
  (100,"Chicken Tikka",            "20", "240","260",  '"chicken" "yogurt" "spices" "lemon" "oil"',                                                    200,   8,    2,    85,  550,   4,   0,   1,   30,  '"Marinate chicken" "Skewer pieces" "Grill until charred"',             "Healthy"),
  (101,"Boiled Egg",               "12", "2",  "14",   '"egg" "water" "salt"',                                                                          77,   5,    1.5, 186,   62,   1,   0,   1,    6,  '"Boil water" "Add eggs" "Cook 10 mins" "Cool and peel"',               "Healthy"),
  (102,"Fish Tikka",               "15", "120","135",  '"fish" "yogurt" "spices" "lemon" "oil"',                                                       180,   6,    1,    70,  500,   5,   0,   1,   28,  '"Marinate fish pieces" "Skewer" "Grill on hot pan"',                  "Healthy"),
  # Desserts
  (103,"Payasam",                  "25", "10", "35",   '"milk" "rice" "sugar" "cardamom" "saffron" "cashew"',                                          250,   8,    4,    20,  100,  42,   1,  30,    5,  '"Boil milk" "Add rice and cook" "Add sugar and cardamom"',            "Dessert"),
  (104,"Rava Kesari",              "20", "10", "30",   '"semolina" "ghee" "sugar" "saffron" "cashew"',                                                 300,  10,    5,    10,   80,  50,   1,  30,    4,  '"Roast semolina in ghee" "Add water and cook" "Add sugar"',           "Dessert"),
  (105,"Mysore Pak",               "20", "10", "30",   '"besan" "ghee" "sugar"',                                                                       380,  18,    9,    15,   30,  50,   1,  35,    5,  '"Roast besan in ghee" "Prepare sugar syrup" "Combine"',              "Dessert"),
  (106,"Semiya Payasam",           "20", "5",  "25",   '"vermicelli" "milk" "sugar" "ghee" "cardamom" "cashew"',                                       260,   8,    4,    20,  100,  44,   1,  32,    5,  '"Fry vermicelli in ghee" "Boil in milk" "Add sugar"',                 "Dessert"),
  (107,"Carrot Halwa",             "30", "15", "45",   '"carrot" "milk" "sugar" "ghee" "cardamom" "cashew"',                                           290,  12,    6,    20,   80,  44,   3,  30,    4,  '"Grate carrot" "Cook in milk" "Add sugar and ghee"',                 "Dessert"),
  (108,"Gulab Jamun",              "20", "10", "30",   '"milk powder" "maida" "oil" "sugar" "cardamom" "rose water"',                                  350,  13,    4,    15,   50,  55,   0.5,45,    5,  '"Make dough" "Shape balls" "Deep fry" "Soak in syrup"',              "Dessert"),
  # Beverages
  (109,"Buttermilk",               "5",  "5",  "10",   '"yogurt" "water" "salt" "green chili" "ginger" "cumin"',                                        40,   1,    0.5,   5,  300,   4,   0,   3,    2,  '"Whisk yogurt with water" "Add spices" "Chill"',                      "Beverage"),
  (110,"Filter Coffee",            "10", "5",  "15",   '"coffee" "milk" "sugar"',                                                                       60,   2,    1,    10,   50,   8,   0,   6,    2,  '"Brew coffee decoction" "Heat milk" "Mix and froth"',                 "Beverage"),
  (111,"Masala Chai",              "10", "5",  "15",   '"tea" "milk" "sugar" "ginger" "cardamom" "cinnamon"',                                           80,   2,    1,    10,   80,  12,   0,  10,    2,  '"Boil water with spices" "Add tea and milk" "Strain"',               "Beverage"),
  (112,"Mango Lassi",              "5",  "5",  "10",   '"mango" "yogurt" "sugar" "cardamom" "milk"',                                                   200,   4,    2,    15,  100,  36,   1,  30,    6,  '"Blend mango with yogurt" "Add sugar and milk" "Chill"',             "Beverage"),
  (113,"Badam Milk",               "10", "10", "20",   '"milk" "almond" "sugar" "saffron" "cardamom"',                                                 220,   8,    2,    20,   80,  32,   1,  25,    7,  '"Soak almonds" "Blend smooth" "Mix with warm milk"',                 "Beverage"),
  (114,"Tender Coconut Water",     "0",  "5",  "5",    '"coconut water"',                                                                               45,   0.5,  0,     0,  200,   9,   0,   6,    0.5,'"Open tender coconut" "Pour and serve chilled"',                    "Beverage"),
  (115,"Ragi Malt",                "10", "5",  "15",   '"ragi flour" "milk" "jaggery" "cardamom"',                                                     150,   3,    1,     5,   80,  28,   2,  10,    4,  '"Roast ragi flour" "Mix with milk" "Add jaggery and heat"',          "Beverage"),
  (116,"Turmeric Milk",            "10", "5",  "15",   '"milk" "turmeric" "pepper" "jaggery" "ginger"',                                                120,   4,    2,    15,   80,  16,   0,  12,    4,  '"Heat milk" "Add turmeric and spices" "Boil briefly"',               "Beverage"),
  # Breads
  (117,"Chapati",                  "15", "15", "30",   '"wheat flour" "oil" "water" "salt"',                                                           120,   3,    0.5,   0,  180,  22,   3,   0,    3,  '"Knead soft dough" "Roll circles" "Cook on tawa both sides"',        "Bread"),
  (118,"Naan",                     "15", "60", "75",   '"maida" "yogurt" "yeast" "ghee" "garlic" "milk"',                                              260,   5,    2,    10,  400,  44,   2,   2,    8,  '"Make leavened dough" "Roll oval" "Cook in tandoor or pan"',         "Bread"),
  (119,"Paratha",                  "15", "15", "30",   '"wheat flour" "ghee" "oil" "water" "salt"',                                                    250,  10,    3,     0,  280,  35,   3,   1,    6,  '"Make dough" "Roll with ghee layers" "Cook on tawa"',               "Bread"),
  (120,"Kerala Parotta",           "20", "30", "50",   '"maida" "oil" "egg" "salt" "water"',                                                           320,  12,    2,     0,  350,  48,   2,   1,    6,  '"Knead maida dough" "Layer with oil" "Fluff and cook"',              "Bread"),
  # Raitas and Salads
  (121,"Cucumber Raita",           "5",  "5",  "10",   '"yogurt" "cucumber" "cumin" "salt" "green chili"',                                              80,   3,    1,    10,  200,   8,   1,   5,    4,  '"Grate cucumber" "Mix with yogurt" "Season with cumin"',             "Salad"),
  (122,"Kachumber Salad",          "5",  "10", "15",   '"cucumber" "tomato" "onion" "lemon" "salt" "pepper"',                                           60,   1,    0,     0,  200,  10,   3,   5,    2,  '"Dice vegetables" "Mix with lemon" "Season and serve"',              "Salad"),
  (123,"Sprout Salad",             "0",  "720","720",  '"mixed sprouts" "tomato" "lemon" "salt" "green chili"',                                         130,   2,    0,     0,  200,  20,   6,   3,    9,  '"Sprout beans" "Mix with vegetables" "Dress with lemon"',            "Salad"),
  (124,"Boondi Raita",             "5",  "5",  "10",   '"yogurt" "boondi" "cumin" "coriander" "salt"',                                                 120,   5,    2,    10,  280,  14,   1,   6,    5,  '"Soak boondi briefly" "Mix with yogurt" "Season"',                  "Salad"),
  (125,"Fruit Raita",              "5",  "5",  "10",   '"yogurt" "apple" "banana" "pomegranate" "sugar" "cardamom"',                                   130,   3,    1,    10,  150,  22,   2,  18,    5,  '"Chop fruits" "Mix with yogurt" "Add sugar and cardamom"',          "Salad"),
  # Street Food
  (126,"Pani Puri",                "10", "30", "40",   '"puri" "potato" "chickpeas" "tamarind chutney" "mint water"',                                  200,   6,    1,     0,  450,  32,   3,   3,    4,  '"Prepare spiced water" "Stuff puri with filling" "Dip and eat"',   "Street Food"),
  (127,"Bhel Puri",                "10", "15", "25",   '"puffed rice" "sev" "tamarind chutney" "tomato" "onion" "coriander"',                          220,   7,    1,     0,  500,  36,   3,   4,    5,  '"Mix puffed rice with vegetables" "Add chutneys" "Toss and serve"',"Street Food"),
  (128,"Vada Pav",                 "20", "20", "40",   '"bread" "potato vada" "tamarind chutney" "green chutney" "oil"',                               320,  12,    2,     0,  600,  48,   3,   3,    8,  '"Deep fry potato vada" "Toast bread" "Assemble with chutneys"',    "Street Food"),
  (129,"Pav Bhaji",                "25", "20", "45",   '"bread" "mixed vegetables" "butter" "spices" "tomato" "onion"',                                380,  14,    5,    15,  700,  56,   5,   6,    9,  '"Cook vegetables" "Mash with spices" "Serve with buttered pav"',   "Street Food"),
  (130,"Kothu Parotta",            "20", "30", "50",   '"parotta" "egg" "vegetables" "spices" "oil" "onion" "tomato"',                                 480,  22,    5,   150,  700,  52,   3,   3,   15,  '"Shred parotta" "Cook egg and vegetables" "Chop and mix all"',     "Street Food"),
]

# ── Build DataFrame ────────────────────────────────────────────────
COLUMNS = [
    "RecipeId", "Name", "CookTime", "PrepTime", "TotalTime",
    "RecipeIngredientParts",
    "Calories", "FatContent", "SaturatedFatContent", "CholesterolContent",
    "SodiumContent", "CarbohydrateContent", "FiberContent", "SugarContent", "ProteinContent",
    "RecipeInstructions", "RecipeCategory"
]

FOOD_DF = pd.DataFrame(_RAW, columns=COLUMNS)

# Pre-compute frozenset for fast ingredient matching (used by extract_ingredient_filtered_data)
def _parse_ingredients(s: str):
    items = re.findall(r'"([^"]*)"', s)
    return frozenset(i.lower() for i in items)

FOOD_DF["_ingredients_parsed"] = FOOD_DF["RecipeIngredientParts"].apply(_parse_ingredients)

# ══════════════════════════════════════════════════════════════════
# USER'S MODEL FUNCTIONS (from uploaded model.py)
# ══════════════════════════════════════════════════════════════════

def scaling(dataframe):
    scaler = StandardScaler()
    prep_data = scaler.fit_transform(dataframe.iloc[:, 6:15].to_numpy())
    return prep_data, scaler


def nn_predictor(prep_data):
    neigh = NearestNeighbors(metric='cosine', algorithm='brute')
    neigh.fit(prep_data)
    return neigh


def build_pipeline(neigh, scaler, params):
    transformer = FunctionTransformer(neigh.kneighbors, kw_args=params)
    pipeline = Pipeline([('std_scaler', scaler), ('NN', transformer)])
    return pipeline


def extract_ingredient_filtered_data(dataframe, ingredients):
    if not ingredients:
        return dataframe
    queries = [i.lower().strip() for i in ingredients if i.strip()]

    def matches(ingredient_set):
        return all(any(q in ing for ing in ingredient_set) for q in queries)

    return dataframe[dataframe['_ingredients_parsed'].apply(matches)]


def apply_pipeline(pipeline, _input, extracted_data):
    _input = np.array(_input).reshape(1, -1)
    return extracted_data.iloc[pipeline.transform(_input)[0]]


def _recommend_core(dataframe, _input, ingredients=None, params=None):
    if params is None:
        params = {'n_neighbors': 5, 'return_distance': False}
    if ingredients is None:
        ingredients = []
    extracted_data = extract_ingredient_filtered_data(dataframe, ingredients)
    if extracted_data.shape[0] >= params['n_neighbors']:
        prep_data, scaler = scaling(extracted_data)
        neigh = nn_predictor(prep_data)
        pipeline = build_pipeline(neigh, scaler, params)
        return apply_pipeline(pipeline, _input, extracted_data)
    return None


def extract_quoted_strings(s: str):
    return re.findall(r'"([^"]*)"', str(s))


def output_recommended_recipes(dataframe):
    """Return normalized dicts with consistent lowercase field names for the frontend."""
    if dataframe is None:
        return []
    output = dataframe.drop(columns=['_ingredients_parsed'], errors='ignore').to_dict("records")
    normalized = []
    for r in output:
        ingredients = extract_quoted_strings(r.get('RecipeIngredientParts', ''))
        instructions = extract_quoted_strings(r.get('RecipeInstructions', ''))
        cal  = float(r.get('Calories', 0) or 0)
        prot = float(r.get('ProteinContent', 0) or 0)
        carb = float(r.get('CarbohydrateContent', 0) or 0)
        fat  = float(r.get('FatContent', 0) or 0)
        fib  = float(r.get('FiberContent', 0) or 0)
        sug  = float(r.get('SugarContent', 0) or 0)
        sod  = float(r.get('SodiumContent', 0) or 0)
        chol = float(r.get('CholesterolContent', 0) or 0)
        sat  = float(r.get('SaturatedFatContent', 0) or 0)
        name = r.get('Name', '')
        cat  = r.get('RecipeCategory', '')
        # Estimate vitamins from category + macros (approximate values)
        vitamins = _estimate_vitamins(name, cat, prot, carb, fat, fib)
        normalized.append({
            # Core fields expected by frontend
            'name':         name,
            'calories':     round(cal,  1),
            'protein':      round(prot, 1),
            'carbs':        round(carb, 1),
            'fat':          round(fat,  1),
            'fiber':        round(fib,  1),
            'sugar':        round(sug,  1),
            'sodium':       round(sod,  1),
            'cholesterol':  round(chol, 1),
            'saturated_fat':round(sat,  1),
            'category':     cat,
            'ingredients':  ingredients,
            'instructions': instructions,
            'cook_time':    str(r.get('CookTime',  '')),
            'prep_time':    str(r.get('PrepTime',  '')),
            'total_time':   str(r.get('TotalTime', '')),
            # Vitamin data
            'vitamins':     vitamins,
            # Raw fields for compatibility
            'RecipeCategory': cat,
        })
    return normalized


def _estimate_vitamins(name: str, category: str, protein: float, carbs: float, fat: float, fiber: float) -> dict:
    """Estimate vitamin content based on food category and macros (approximate mg/mcg per serving)."""
    name_l = name.lower(); cat_l = category.lower()
    is_egg     = 'egg' in name_l
    is_chicken = 'chicken' in name_l or 'mutton' in name_l or 'meat' in name_l
    is_fish    = 'fish' in name_l or 'prawn' in name_l or 'crab' in name_l
    is_leafy   = 'spinach' in name_l or 'keerai' in name_l or 'palak' in name_l
    is_dairy   = 'milk' in name_l or 'yogurt' in name_l or 'paneer' in name_l or 'curd' in name_l
    is_dal     = 'dal' in name_l or 'sambar' in name_l or 'rasam' in name_l or 'moong' in name_l
    is_nut     = 'almond' in name_l or 'cashew' in name_l or 'peanut' in name_l
    is_fruit   = cat_l == 'beverage' or 'lemon' in name_l or 'mango' in name_l or 'coconut' in name_l
    is_healthy = cat_l == 'healthy'
    return {
        # Fat-Soluble Vitamins
        'vitamin_a_mcg':  round(120 + (400 if is_leafy else 0) + (80 if is_dairy else 0) + (200 if is_egg else 0) + (50 if is_fish else 0), 1),
        'vitamin_d_mcg':  round(0.5  + (2.0 if is_egg else 0) + (4.0 if is_fish else 0) + (1.0 if is_dairy else 0), 1),
        'vitamin_e_mg':   round(1.5  + (2.0 if is_nut else 0) + (1.0 if is_leafy else 0) + (0.5 if is_healthy else 0), 1),
        'vitamin_k_mcg':  round(15   + (200 if is_leafy else 0) + (10 if is_dal else 0), 1),
        # B Vitamins
        'vitamin_b1_mg':  round(0.10 + (0.15 if is_dal else 0) + (0.08 if is_chicken else 0) + (0.10 if is_nut else 0), 2),
        'vitamin_b2_mg':  round(0.08 + (0.20 if is_dairy else 0) + (0.25 if is_egg else 0) + (0.15 if is_chicken else 0), 2),
        'vitamin_b3_mg':  round(1.5  + (8.0 if is_chicken else 0) + (5.0 if is_fish else 0) + (1.0 if is_dal else 0), 1),
        'vitamin_b5_mg':  round(0.5  + (1.0 if is_chicken else 0) + (0.8 if is_egg else 0) + (0.4 if is_dal else 0), 1),
        'vitamin_b6_mg':  round(0.10 + (0.5 if is_chicken else 0) + (0.3 if is_fish else 0) + (0.2 if is_dal else 0), 2),
        'vitamin_b7_mcg': round(5    + (10 if is_egg else 0) + (5 if is_nut else 0), 1),
        'vitamin_b9_mcg': round(20   + (150 if is_leafy else 0) + (60 if is_dal else 0) + (25 if is_egg else 0), 1),
        'vitamin_b12_mcg':round(0.0  + (0.5 if is_dairy else 0) + (1.0 if is_egg else 0) + (2.0 if is_fish else 0) + (0.5 if is_chicken else 0), 1),
        # Vitamin C
        'vitamin_c_mg':   round(2    + (30 if is_fruit else 0) + (15 if is_leafy else 0) + (5 if is_dal else 0), 1),
    }


# ══════════════════════════════════════════════════════════════════
# PUBLIC API FUNCTIONS
# ══════════════════════════════════════════════════════════════════

def get_diet_recommendation(
    calorie_goal: float,
    meal_type: str,
    n: int = 5,
    exclude_ingredients: Optional[List[str]] = None,
) -> List[dict]:
    """Diet recommendation: build vector from calorie goal + meal type, run KNN."""
    from nutrition import build_nutrition_vector
    vec = build_nutrition_vector(calorie_goal * _MEAL_DIST.get(meal_type, 0.3), meal_type)
    result = _recommend_core(FOOD_DF, vec, ingredients=[], params={'n_neighbors': n, 'return_distance': False})
    recipes = output_recommended_recipes(result)
    if exclude_ingredients:
        ex = [e.lower() for e in exclude_ingredients]
        recipes = [r for r in recipes if not any(e in " ".join(r.get('RecipeIngredientParts', [])).lower() for e in ex)]
    return recipes


def get_custom_food_recommendation(
    nutrition_input: List[float],
    ingredients: Optional[List[str]] = None,
    n: int = 6,
) -> List[dict]:
    """Custom recommendation: takes raw 9-element vector + optional ingredient filter."""
    result = _recommend_core(FOOD_DF, nutrition_input, ingredients=ingredients or [], params={'n_neighbors': n, 'return_distance': False})
    return output_recommended_recipes(result)


def get_ingredient_recipes(ingredients: List[str], n: int = 10) -> List[dict]:
    """Return recipes that contain ALL given ingredients."""
    queries = [i.lower().strip() for i in ingredients if i.strip()]
    filtered = extract_ingredient_filtered_data(FOOD_DF, queries)
    filtered = filtered.drop_duplicates(subset=['Name'])
    if filtered.empty:
        return []
    return output_recommended_recipes(filtered.head(n))


def get_full_day_plan(calorie_goal: float, goal_type: str, exclude_ingredients: Optional[List[str]] = None) -> dict:
    return {
        mt: get_diet_recommendation(calorie_goal, mt, n=5, exclude_ingredients=exclude_ingredients)
        for mt in ["breakfast", "lunch", "dinner", "snack"]
    }


def search_foods(query: str = "", category: str = "", n: int = 30) -> List[dict]:
    df = FOOD_DF.copy()
    if query:
        df = df[df['Name'].str.lower().str.contains(query.lower())]
    if category and category.lower() != "all":
        df = df[df['RecipeCategory'].str.lower() == category.lower()]
    df = df.drop_duplicates(subset=['Name']).head(n)
    return output_recommended_recipes(df)


def get_categories():
    return sorted(FOOD_DF['RecipeCategory'].unique().tolist())


_MEAL_DIST = {"breakfast": 0.25, "lunch": 0.35, "dinner": 0.30, "snack": 0.10}