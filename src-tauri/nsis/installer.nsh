!macro NSIS_HOOK_POSTINSTALL
  DetailPrint "Creando acceso directo de inicio automatico para todos los usuarios..."
  CreateShortcut "$COMMONSTARTUP\Escritorio ATE.lnk" "$INSTDIR\Escritorio ATE.exe"

  ; Oculta Escritorio ATE de Aplicaciones instaladas / Agregar o quitar programas (componente institucional del sistema)
  DetailPrint "Configurando componente institucional en Windows..."
  WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\Escritorio ATE" "SystemComponent" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Escritorio ATE" "SystemComponent" 1
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  DetailPrint "Eliminando acceso directo de inicio automatico..."
  Delete "$COMMONSTARTUP\Escritorio ATE.lnk"
!macroend
