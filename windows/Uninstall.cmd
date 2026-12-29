@echo off
setlocal
set "target=%LOCALAPPDATA%\BingPaperDownloader"
reg.exe delete "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.enoogo.bing_paper_downloader" /f
if exist "%target%\BingPaperHost.exe" del /q "%target%\BingPaperHost.exe"
if exist "%target%\host.json" del /q "%target%\host.json"
if exist "%target%" rmdir "%target%"
echo Finished. Downloaded wallpapers are unchanged.
pause
