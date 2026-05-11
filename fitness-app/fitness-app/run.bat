@echo off

echo Starting Backend...
start /min cmd /k "cd /d %~dp0fitness-app\backend && uvicorn main:app --reload --port 8000"

timeout /t 4 > nul

echo Starting Frontend...
start /min cmd /k "cd /d %~dp0fitness-app\frontend && npm run dev"

timeout /t 6 > nul

echo Opening Browser...
start http://localhost:5173

echo Project is running!
exit