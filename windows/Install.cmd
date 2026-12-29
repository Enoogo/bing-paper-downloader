@echo off
setlocal
set "target=%LOCALAPPDATA%\BingPaperDownloader"
set "compiler=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
if not exist "%target%" mkdir "%target%" || goto failed
"%compiler%" /nologo /optimize+ /codepage:65001 /reference:System.Drawing.dll /reference:System.Web.Extensions.dll /out:"%target%\BingPaperHost.exe" "%~dp0Host.cs" || goto failed
copy /y "%~dp0host.json" "%target%\host.json" >nul || goto failed
reg.exe add "HKCU\Software\Microsoft\Edge\NativeMessagingHosts\com.enoogo.bing_paper_downloader" /ve /t REG_SZ /d "%target%\host.json" /f || goto failed
echo Bing Paper Downloader is ready for Microsoft Edge.
pause
exit /b 0

:failed
echo Installation failed. You can still use the extension with the folder picker.
pause
exit /b 1
