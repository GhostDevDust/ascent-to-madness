@echo off
rem Starts the demo server and opens the launcher in your browser.
cd /d "%~dp0"
start "" http://localhost:8091
node serve.mjs 8091
