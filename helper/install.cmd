@echo off
reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\de.schild.dns" /ve /d "%~dp0host.json" /f >nul && echo Schild DNS ist eingerichtet. Du kannst dieses Fenster schliessen.
pause >nul
