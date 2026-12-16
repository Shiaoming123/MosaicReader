@echo off
setlocal
set "output=%~f1"
cd /d "%~dp0"
if not defined output set "output=..\MosaicReader.exe"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" -nologo -codepage:65001 -platform:x64 -target:winexe -win32icon:MosaicReader.ico -optimize+ -resource:words.bin,words.bin "-out:%output%" Reader.cs Adaptive.cs App.cs I18n.cs
exit /b %errorlevel%
