@echo off
reg delete "HKCU\Software\Google\Chrome\NativeMessagingHosts\de.schild.dns" /f >nul 2>&1
reg delete "HKCU\Software\Policies\Google\Chrome" /v DnsOverHttpsMode /f >nul 2>&1
reg delete "HKCU\Software\Policies\Google\Chrome" /v DnsOverHttpsTemplates /f >nul 2>&1
echo Shield DNS ist entfernt. Chrome nutzt nach dem naechsten Neustart wieder das normale DNS.
pause >nul
