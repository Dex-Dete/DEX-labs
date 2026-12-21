@echo off
rem Never terminate a process just because it owns a configured port.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-managed.ps1" -Target All
