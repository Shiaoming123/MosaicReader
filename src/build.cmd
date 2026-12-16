@echo off
cd /d "%~dp0"
"%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" -nologo -codepage:65001 -platform:x64 -target:winexe -optimize+ -resource:words.bin,words.bin -out:..\MosaicReader.exe Reader.cs Adaptive.cs App.cs I18n.cs
