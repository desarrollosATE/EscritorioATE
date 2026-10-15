!macro customInstall
  DetailPrint "Creando acceso directo de inicio automatico..."
  CreateShortcut "$COMMONSTARTUP\Escritorio ATE.lnk" "$INSTDIR\Escritorio ATE.exe"
!macroend

!macro customUnInstall
  DetailPrint "Eliminando acceso directo de inicio automatico..."
  Delete "$COMMONSTARTUP\Escritorio ATE.lnk"
!macroend