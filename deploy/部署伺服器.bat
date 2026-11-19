@echo off
chcp 65001 >nul
rem 熱血排球 一鍵安裝＋部署：雙擊就好。要換 port 或其他選項，在命令列加參數，例如：
rem   部署伺服器.bat -Port 9000 -AutoStart -Tunnel
rem   （-AutoStart 登入時自動開伺服器；-Tunnel 開 Cloudflare 臨時網址給外面的朋友；說明見 deploy\setup.ps1 開頭）
title 熱血排球 部署
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0setup.ps1" %*
pause
