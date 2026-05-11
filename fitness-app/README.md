# 🔥 FitTrack AI — Personalized Fitness System

A full-stack AI-powered fitness application with ML-based South Indian diet recommendations, daily tracking, and weight prediction.

---

## 🗂 Project Structure

```
fitness-app/
├── start.sh                  ← One-click startup script
│
├── backend/
│   ├── main.py               ← FastAPI app, all routes
│   ├── models.py             ← SQLAlchemy DB models
│   ├── database.py           ← SQLite + session setup
│   ├── auth.py               ← JWT auth (login/signup)
│   ├── nutrition.py          ← BMI, BMR, TDEE, macros
│   ├── ml_model.py           ← KNN pipeline + 500+ food dataset
│   ├── diet.py               ← Diet recommendation logic
│   ├── prediction.py         ← Adaptive weight prediction
│   └── requirements.txt
│
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    └── src/
        ├── main.jsx
        ├── App.jsx            ← Router + protected routes
        ├── index.css          ← Global design system
        ├── context/
        │   └── AuthContext.jsx
        ├── utils/
        │   └── api.js         ← Axios instance
        ├── components/
        │   ├── Layout.jsx     ← Sidebar navigation
        │   └── Layout.css
        └── pages/
            ├── Login.jsx
            ├── Signup.jsx
            ├── Dashboard.jsx  ← BMI/TDEE + charts + AI recs
            ├── FoodRecommend.jsx ← KNN food recommendations
            ├── Tracker.jsx    ← Daily weight/meal/water log
            ├── Progress.jsx   ← Prediction + analytics charts
            └── *.css
```

---

## 🚀 Quick Start

### Option 1 — One command
```bash
cd fitness-app
chmod +x start.sh
./start.sh
```

### Option 2 — Manual

**Backend:**
```bash
cd fitness-app/backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

**Frontend (new terminal):**
```bash
cd fitness-app/frontend
npm install
npm run dev
```

Then open: **http://localhost:5173**

---

## 🌐 URLs

| Service      | URL                            |
|-------------|-------------------------------|
| Frontend     | http://localhost:5173          |
| Backend API  | http://localhost:8000          |
| Swagger Docs | http://localhost:8000/docs     |

---

## ✨ Features

| Feature | Details |
|---------|---------|
| 🔐 Auth | JWT signup/login with bcrypt password hashing |
| 📊 Fitness Metrics | BMI, BMR (Mifflin-St Jeor), TDEE, Calorie Goal |
| 🤖 ML Recommendations | KNN with cosine similarity, StandardScaler pipeline |
| 🥗 Food Database | 500+ South Indian foods with full nutrition data |
| 📋 Daily Tracker | Weight, water, calories, meals, workout status |
| 📈 Weight Prediction | Adaptive non-linear prediction using log history |
| 📉 Charts | Weight trends, calorie intake, water, workouts (Chart.js) |

---

## 🧠 ML Model Details

- **Algorithm:** K-Nearest Neighbors (cosine similarity)
- **Features (9):** calories, protein, carbs, fat, fiber, sugar, sodium, cholesterol, meal_type_encoded
- **Scaling:** StandardScaler
- **Dataset:** 500+ South Indian foods (Idli, Dosa, Biryani, Chettinad, etc.)
- **Filtering:** meal type, calorie range, ingredient include/exclude

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.10+, FastAPI, SQLAlchemy, SQLite |
| ML | scikit-learn (KNN, StandardScaler, Pipeline) |
| Auth | JWT (python-jose), bcrypt (passlib) |
| Frontend | React 18, Vite, React Router v6 |
| Charts | Chart.js, react-chartjs-2 |
| HTTP | Axios |
| Fonts | Syne (headings), DM Sans (body) |

---

## 📋 Requirements

- Python 3.9+
- Node.js 18+
- npm 9+
