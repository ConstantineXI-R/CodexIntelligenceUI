@echo off
setlocal EnableExtensions DisableDelayedExpansion
echo Intelligence UI 0.5.0  /  Codex desktop
echo.
if not exist "%~dp0desktop\prompt.mjs" goto missing
if not exist "%~dp0runtime\guide.md" goto missing
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 18 ? 0 : 1)" >nul 2>nul
if errorlevel 1 goto node
node.exe "%~dp0desktop\prompt.mjs" install
if errorlevel 1 goto fail
node.exe "%~dp0desktop\prompt.mjs" verify
if errorlevel 1 goto fail
echo.
echo Installed and verified. Reopen the Codex window.
echo Type /iui and choose prompts:iui to enable cards in a single chat.
pause
exit /b 0

:missing
echo Extract the entire ZIP first. Keep Install.cmd beside desktop and runtime.
goto fail
:node
echo Install Node.js 18 or newer, then reopen Install.cmd.
:fail
echo Installation could not be verified. See INSTALL.md for help.
pause
exit /b 1
