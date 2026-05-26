@echo off
 
echo Iniciando Backend...
start cmd /k "cd backend && npm run dev"
 
timeout /t 3 >nul
 
echo Iniciando Frontend...
start cmd /k "cd frontend && npm start"
 
echo ---------------------------
echo Tudo iniciado com sucesso!
pause