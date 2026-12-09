; Custom NSIS hooks, included by electron-builder before its own templates (nsis.include defaults to this file).
; Macros are expanded where electron-builder inserts them; Functions live in customHeader, which is inserted
; after MUI2 / FileFunc / UAC / StdUtils are included. Everything except the app check is installer-only: the
; uninstaller is built from the same files with BUILD_UNINSTALLER, and an unused Function or Var there is a warning,
; which electron-builder turns into an error.
;
; What the user could see before (reproduced on a test product, see .claude/rules/release.md):
;  - «Не вдалося закрити Vault … Повторити» with nothing running: the stock message for three different failures —
;    the app check, the old version's uninstaller failing 5 times (a locked or protected file in the install folder),
;    and copying the new files failing 5 times (folder not writable, disk full). Retry never helped the last two.
;  - «Не вдалось видалити старі файли застосунку…: 2» even in a silent update (that box has no /SD).
;  - A silent install into a folder it could not write finished with exit code 0, registered, without any files.
;  - A second launch while another setup ran (e.g. a silent update) exited without a word.
; Now every step goes to %TEMP%\<product>-setup.log, the folder, disk space and files are checked before anything is
; removed, and a failure says the real reason and where the log is.

; The stock `appCannotBeClosed` text can't be replaced: electron-builder includes its messages after this file and a
; second LangString is a warning (= error). Its two remaining callers are pre-empted by vaultPreflight instead.

; ---------------------------------------------------------------- log

!macro vaultLog TEXT
  !ifndef BUILD_UNINSTALLER
    Push `${TEXT}`
    Call vaultLogLine
  !endif
!macroend

!ifndef BUILD_UNINSTALLER
  Var vaultLog ; full path of the setup log
  Var vaultReason ; why the install cannot go on, in Ukrainian, shown to the user
  Var vaultScanRoot ; folder searched for files that can't be replaced
  Var vaultBusyPath
  Var vaultBusyCode
  Var vaultDrive
  Var vaultNeedKB
!endif

!macro customHeader
  !ifndef BUILD_UNINSTALLER
    Function vaultLogLine
      Exch $0
      Push $1
      Push $2
      Push $3
      Push $4
      Push $5
      Push $6
      Push $7
      Push $8
      ${GetTime} "" "L" $2 $3 $4 $5 $6 $7 $8
      ClearErrors
      FileOpen $1 "$vaultLog" a
      ${IfNot} ${Errors}
        FileSeek $1 0 END
        FileWriteUTF16LE $1 "$4-$3-$2 $6:$7:$8  $0$\r$\n"
        FileClose $1
      ${EndIf}
      Pop $8
      Pop $7
      Pop $6
      Pop $5
      Pop $4
      Pop $3
      Pop $2
      Pop $1
      Pop $0
    FunctionEnd

    ; Start of a run: one file per product in %TEMP%, appended (an update after a failed manual install keeps both),
    ; restarted when it grows past 256 KB. UTF-16 so Cyrillic paths survive.
    Function vaultLogStart
      Push $0
      Push $1
      StrCpy $vaultLog "$TEMP\${PRODUCT_NAME}-setup.log"
      ClearErrors
      FileOpen $0 "$vaultLog" r
      ${IfNot} ${Errors}
        FileSeek $0 0 END $1
        FileClose $0
        ${If} $1 > 262144
          Delete "$vaultLog"
        ${EndIf}
      ${EndIf}
      ${IfNot} ${FileExists} "$vaultLog"
        ClearErrors
        FileOpen $0 "$vaultLog" w
        ${IfNot} ${Errors}
          FileWriteWord $0 0xFEFF
          FileClose $0
        ${EndIf}
      ${EndIf}
      !insertmacro vaultLog "==== ${PRODUCT_NAME} ${VERSION} setup ===="
      !insertmacro vaultLog "command line: $CMDLINE"
      ${If} ${Silent}
        StrCpy $0 "silent"
      ${Else}
        StrCpy $0 "with windows"
      ${EndIf}
      ${If} ${isUpdated}
        StrCpy $0 "$0, update from the app (--updated)"
      ${EndIf}
      ${If} ${isForceRun}
        StrCpy $0 "$0, start the app after (--force-run)"
      ${EndIf}
      !insertmacro vaultLog "run: $0"
      System::Call 'shell32::IsUserAnAdmin() i.r0'
      ${If} $0 == 0
        StrCpy $0 "no (standard rights)"
      ${Else}
        StrCpy $0 "yes"
      ${EndIf}
      ReadEnvStr $1 USERNAME
      !insertmacro vaultLog "user: $1, administrator rights: $0"
      ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows NT\CurrentVersion" ProductName
      ReadRegStr $1 HKLM "SOFTWARE\Microsoft\Windows NT\CurrentVersion" CurrentBuild
      !insertmacro vaultLog "Windows: $0, build $1"
      ; Mark of the Web: a downloaded, unsigned setup is what SmartScreen and antiviruses look at.
      ClearErrors
      FileOpen $0 "$EXEPATH:Zone.Identifier" r
      ${If} ${Errors}
        !insertmacro vaultLog "installer: $EXEPATH (no download mark)"
      ${Else}
        FileRead $0 $1 ; [ZoneTransfer]
        FileRead $0 $1 ; ZoneId=3
        FileClose $0
        StrCpy $1 $1 8
        !insertmacro vaultLog "installer: $EXEPATH (downloaded from the internet: $1)"
      ${EndIf}
      StrCpy $vaultDrive $TEMP 3
      ${DriveSpace} "$vaultDrive" "/D=F /S=M" $0
      !insertmacro vaultLog "TEMP: $TEMP, free on $vaultDrive $0 MB"
      Pop $1
      Pop $0
    FunctionEnd

    ; A second setup used to exit silently (electron-builder's single-instance mutex): say why first.
    Function vaultCheckOtherInstaller
      Push $0
      System::Call 'kernel32::OpenMutexW(i 0x00100000, i 0, w "${APP_GUID}") i.r0'
      ${If} $0 != 0
        System::Call 'kernel32::CloseHandle(i r0)'
        !insertmacro vaultLog "another ${PRODUCT_NAME} setup is already running: this one exits"
        ${IfNot} ${Silent}
          MessageBox MB_OK|MB_ICONEXCLAMATION|MB_TOPMOST "Уже працює інший установник ${PRODUCT_NAME} — можливо, у фоні встановлюється оновлення.$\r$\n$\r$\nЗачекайте хвилину й запустіть установник знову. Якщо не допоможе — завершіть процес «${PRODUCT_NAME}-…-setup.exe» або «installer.exe» у Диспетчері завдань (вкладка «Подробиці») чи перезавантажте комп’ютер.$\r$\n$\r$\nЖурнал: $vaultLog"
        ${EndIf}
      ${EndIf}
      Pop $0
    FunctionEnd

    ; End of a failed run: the reason, the log (with «open it?»), exit code 2. A silent run shows it too — an update
    ; that failed after the app had closed must not leave the user with nothing. With --force-run (the app's
    ; «install now») the installed version is started again when its files are still in place.
    Function vaultFail
      !insertmacro vaultLog "RESULT: not installed. $vaultReason"
      StrCpy $0 ""
      ${If} ${isUpdated}
      ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
        StrCpy $0 "$\r$\n$\r$\nВстановлена версія лишилася без змін — коли усунете причину, повторіть оновлення в ${PRODUCT_NAME}."
      ${EndIf}
      MessageBox MB_YESNO|MB_ICONSTOP|MB_TOPMOST|MB_SETFOREGROUND "${PRODUCT_NAME} ${VERSION} не встановлено.$\r$\n$\r$\n$vaultReason$0$\r$\n$\r$\nЖурнал установки: $vaultLog$\r$\nВідкрити журнал?" IDNO vaultFailNoLog
      ExecShell "open" "$vaultLog"
      vaultFailNoLog:
      ${If} ${isForceRun}
      ${AndIf} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
        !insertmacro vaultLog "starting the installed version again"
        ${StdUtils.ExecShellAsUser} $0 "$INSTDIR\${APP_EXECUTABLE_FILENAME}" "open" ""
      ${EndIf}
      SetErrorLevel 2
      Quit
    FunctionEnd

    ; ------------------------------------------------------------ checks

    ; Win32 error code in $0 → why the folder $INSTDIR can't be used, in $vaultReason.
    Function vaultWriteReason
      ${If} $0 == 5
        StrCpy $vaultReason "Немає прав на запис у папку «$INSTDIR» (помилка 5, доступ заборонено).$\r$\nОберіть папку у своєму профілі — типова «$LOCALAPPDATA\Programs\${APP_FILENAME}» — або папку, яку ви створили самі. Якщо ${PRODUCT_NAME} уже стоїть у цій папці й колись установлювався «від імені адміністратора» або папку захищає антивірус (контрольований доступ до папок), запустіть установник від імені адміністратора або видаліть стару папку."
      ${ElseIf} $0 == 112
        StrCpy $vaultReason "На диску з папкою «$INSTDIR» немає місця (помилка 112). Звільніть місце й спробуйте знову."
      ${ElseIf} $0 == 3
      ${OrIf} $0 == 123
      ${OrIf} $0 == 161
      ${OrIf} $0 == 206
        StrCpy $vaultReason "Шлях «$INSTDIR» задовгий, неправильний або диска немає (помилка $0). Оберіть коротший шлях, наприклад «$LOCALAPPDATA\Programs\${APP_FILENAME}»."
      ${Else}
        StrCpy $vaultReason "Не вдалося записати файл у папку «$INSTDIR» (помилка Windows $0). Оберіть іншу папку або перевірте, чи не блокує її антивірус."
      ${EndIf}
    FunctionEnd

    ; Can a standard user create files in $INSTDIR? Creates the folder if needed (and removes what it created),
    ; writes a temporary file that deletes itself. Sets $vaultReason, empty when the folder is fine.
    Function vaultCheckWritable
      Push $0
      Push $1
      Push $2
      Push $3
      Push $4
      StrCpy $vaultReason ""
      ; the nearest folder that already exists: whatever is below it is ours to remove afterwards
      StrCpy $1 $INSTDIR
      ${Do}
        ${If} ${FileExists} "$1"
          ${Break}
        ${EndIf}
        ${GetParent} $1 $2
        ${If} $2 == ""
          ${Break}
        ${EndIf}
        StrCpy $1 $2
      ${Loop}
      System::Call 'shell32::SHCreateDirectoryExW(i 0, w "$INSTDIR", i 0) i.r0'
      ${If} $0 != 0
      ${AndIf} $0 != 183
      ${AndIf} $0 != 80
        !insertmacro vaultLog "folder $INSTDIR: cannot create it, error $0"
        Call vaultWriteReason
        Goto vaultWritableDone
      ${EndIf}
      ; GENERIC_WRITE, CREATE_ALWAYS, FILE_FLAG_DELETE_ON_CLOSE | FILE_ATTRIBUTE_NORMAL
      System::Call 'kernel32::CreateFileW(w "$INSTDIR\.${PRODUCT_NAME}-write-test.tmp", i 0x40000000, i 0, i 0, i 2, i 0x04000080, i 0) i.r3 ?e'
      Pop $4
      ${If} $3 == -1
        !insertmacro vaultLog "folder $INSTDIR: cannot create a file in it, error $4"
        StrCpy $0 $4
        Call vaultWriteReason
      ${Else}
        System::Call 'kernel32::CloseHandle(i r3)'
        !insertmacro vaultLog "folder $INSTDIR: writable"
      ${EndIf}
      StrCpy $2 $INSTDIR
      ${DoWhile} $2 != $1
        RMDir "$2"
        ${GetParent} $2 $2
        ${If} $2 == ""
          ${Break}
        ${EndIf}
      ${Loop}
      vaultWritableDone:
      Pop $4
      Pop $3
      Pop $2
      Pop $1
      Pop $0
    FunctionEnd

    ; Room for: the packed app in $PLUGINSDIR, the unpacked copy next to it, the unpacked app in $INSTDIR and the
    ; copy of the installer electron-builder keeps in %LOCALAPPDATA%. Same drive → added up.
    Function vaultCheckDrive
      Push $0
      Push $1
      ${If} $vaultNeedKB > 0
        StrCpy $0 $vaultDrive 1 1
        ${If} $0 == ":"
          ClearErrors
          ${DriveSpace} "$vaultDrive" "/D=F /S=M" $0
          IntOp $1 $vaultNeedKB / 1024
          IntOp $1 $1 + 64
          ${If} ${Errors}
            !insertmacro vaultLog "disk $vaultDrive: free space unknown, needs about $1 MB"
          ${Else}
            !insertmacro vaultLog "disk $vaultDrive: free $0 MB, needs about $1 MB"
            ${If} $0 < $1
              StrCpy $vaultReason "Недостатньо місця на диску $vaultDrive: потрібно приблизно $1 МБ, вільно $0 МБ. Під час установки тимчасові файли розпаковуються в «$TEMP», а програма — у «$INSTDIR».$\r$\nЗвільніть місце й спробуйте ще раз."
            ${EndIf}
          ${EndIf}
        ${EndIf}
      ${EndIf}
      Pop $1
      Pop $0
    FunctionEnd

    Function vaultCheckSpace
      Push $0
      Push $1
      Push $2
      Push $3
      Push $4
      Push $5
      Push $6
      Push $7
      Push $8
      StrCpy $vaultReason ""
      !ifdef APP_64_UNPACKED_SIZE
        StrCpy $1 ${APP_64_UNPACKED_SIZE}
      !else
        StrCpy $1 0
      !endif
      StrCpy $2 0
      ClearErrors
      FileOpen $0 "$EXEPATH" r
      ${IfNot} ${Errors}
        FileSeek $0 0 END $2
        FileClose $0
        IntOp $2 $2 / 1024
      ${EndIf}
      StrCpy $3 $INSTDIR 3
      StrCpy $4 $PLUGINSDIR 3
      StrCpy $5 $LOCALAPPDATA 3
      StrCpy $6 $1 ; on the install drive: the app
      IntOp $7 $1 + $2 ; on the TEMP drive: the packed and the unpacked app
      StrCpy $8 $2 ; in %LOCALAPPDATA%: the installer copy
      ${If} $4 == $3
        IntOp $6 $6 + $7
        StrCpy $7 0
      ${EndIf}
      ${If} $5 == $3
        IntOp $6 $6 + $8
        StrCpy $8 0
      ${ElseIf} $5 == $4
        IntOp $7 $7 + $8
        StrCpy $8 0
      ${EndIf}
      StrCpy $vaultDrive $3
      StrCpy $vaultNeedKB $6
      Call vaultCheckDrive
      ${If} $vaultReason == ""
        StrCpy $vaultDrive $4
        StrCpy $vaultNeedKB $7
        Call vaultCheckDrive
      ${EndIf}
      ${If} $vaultReason == ""
        StrCpy $vaultDrive $5
        StrCpy $vaultNeedKB $8
        Call vaultCheckDrive
      ${EndIf}
      Pop $8
      Pop $7
      Pop $6
      Pop $5
      Pop $4
      Pop $3
      Pop $2
      Pop $1
      Pop $0
    FunctionEnd

    ; The old version's uninstaller renames every file of $vaultScanRoot away and gives up on the first one it can't
    ; (an open handle without FILE_SHARE_DELETE, or no delete right). Opening each file for DELETE with full sharing
    ; fails in exactly those cases, without changing anything. Stack: the subfolder ("" for the root).
    Function vaultFindBusyFile
      Exch $R0
      Push $R1
      Push $R2
      Push $R3
      Push $R4
      FindFirst $R1 $R2 "$vaultScanRoot$R0\*.*"
      ${DoWhile} $R2 != ""
        ${If} $R2 != "."
        ${AndIf} $R2 != ".."
          ${If} ${FileExists} "$vaultScanRoot$R0\$R2\*.*"
            Push "$R0\$R2"
            Call vaultFindBusyFile
          ${Else}
            System::Call 'kernel32::CreateFileW(w "$vaultScanRoot$R0\$R2", i 0x00010000, i 7, i 0, i 3, i 0, i 0) i.R3 ?e'
            Pop $R4
            ${If} $R3 == -1
              StrCpy $vaultBusyPath "$vaultScanRoot$R0\$R2"
              StrCpy $vaultBusyCode $R4
            ${Else}
              System::Call 'kernel32::CloseHandle(i R3)'
            ${EndIf}
          ${EndIf}
        ${EndIf}
        ${If} $vaultBusyPath != ""
          ${Break}
        ${EndIf}
        FindNext $R1 $R2
      ${Loop}
      FindClose $R1
      Pop $R4
      Pop $R3
      Pop $R2
      Pop $R1
      Pop $R0
    FunctionEnd

    Function vaultCheckBusy
      StrCpy $vaultReason ""
      StrCpy $vaultBusyPath ""
      StrCpy $vaultBusyCode ""
      ${IfNot} ${FileExists} "$vaultScanRoot"
        Return
      ${EndIf}
      ${IfNot} ${FileExists} "$vaultScanRoot\*.*"
        ; exists, but its contents can't even be listed: no rights on the folder
        StrCpy $vaultBusyPath $vaultScanRoot
        StrCpy $vaultBusyCode 5
      ${Else}
        Push ""
        Call vaultFindBusyFile
      ${EndIf}
      ${If} $vaultBusyPath == ""
        !insertmacro vaultLog "files in $vaultScanRoot: all can be replaced"
        Return
      ${EndIf}
      !insertmacro vaultLog "cannot replace $vaultBusyPath: error $vaultBusyCode"
      ${If} $vaultBusyPath == $vaultScanRoot
        StrCpy $vaultReason "Немає доступу до папки «$vaultScanRoot» (помилка 5): її вміст не можна навіть прочитати.$\r$\nТак буває, якщо ${PRODUCT_NAME} колись установлювали в цю папку «від імені адміністратора» або папку захищає антивірус (контрольований доступ до папок). Запустіть цей установник один раз від імені адміністратора або видаліть цю папку й установіть ${PRODUCT_NAME} знову — ваші дані в %APPDATA%\${PRODUCT_NAME} це не зачепить."
      ${ElseIf} $vaultBusyCode == 32
        StrCpy $vaultReason "Файл «$vaultBusyPath» зайнятий іншою програмою (помилка 32), тому його не можна замінити.$\r$\nНайчастіше це антивірус, що саме перевіряє файл, Провідник чи термінал, відкриті в папці ${PRODUCT_NAME}, або програма резервного копіювання чи синхронізації. Зачекайте хвилину або закрийте таку програму й спробуйте ще раз."
      ${ElseIf} $vaultBusyCode == 5
        StrCpy $vaultReason "Немає прав змінювати файл «$vaultBusyPath» (помилка 5, доступ заборонено).$\r$\nТак буває, якщо ${PRODUCT_NAME} колись установлювали в цю папку «від імені адміністратора» або папку захищає антивірус (контрольований доступ до папок). Запустіть цей установник один раз від імені адміністратора або видаліть папку «$vaultScanRoot» і встановіть ${PRODUCT_NAME} знову — ваші дані в %APPDATA%\${PRODUCT_NAME} це не зачепить."
      ${Else}
        StrCpy $vaultReason "Файл «$vaultBusyPath» не можна замінити (помилка Windows $vaultBusyCode). Закрийте програми, що можуть його тримати, і спробуйте ще раз."
      ${EndIf}
    FunctionEnd

    ; Before anything is removed: disk space, a writable folder, no file the old uninstaller would stumble on.
    ; «Повторити» checks again; Cancel, or a silent run, ends with vaultFail.
    Function vaultPreflight
      vaultPreflightAgain:
      Call vaultCheckSpace
      ${If} $vaultReason == ""
        Call vaultCheckWritable
      ${EndIf}
      ${If} $vaultReason == ""
        StrCpy $vaultScanRoot $INSTDIR
        Call vaultCheckBusy
      ${EndIf}
      ${If} $vaultReason != ""
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$vaultReason" /SD IDCANCEL IDCANCEL vaultPreflightCancel
        !insertmacro vaultLog "the user pressed Retry"
        Goto vaultPreflightAgain
        vaultPreflightCancel:
        Call vaultFail
      ${EndIf}
      !insertmacro vaultLog "checks passed"
    FunctionEnd

    Function .onInstSuccess
      !insertmacro vaultLog "RESULT: installed ${VERSION} to $INSTDIR"
    FunctionEnd

    ; NSIS itself gave up (e.g. «Error opening file for writing» → Abort).
    Function .onInstFailed
      StrCpy $vaultReason "Установку перервано: Windows не дала записати файл у «$INSTDIR». Якщо було вікно з помилкою, у ньому названо файл."
      !insertmacro vaultLog "RESULT: aborted by NSIS (a file could not be written)"
      MessageBox MB_YESNO|MB_ICONSTOP|MB_TOPMOST "${PRODUCT_NAME} ${VERSION} не встановлено.$\r$\n$\r$\n$vaultReason$\r$\n$\r$\nЖурнал установки: $vaultLog$\r$\nВідкрити журнал?" IDNO +2
      ExecShell "open" "$vaultLog"
    FunctionEnd
  !endif
!macroend

; ---------------------------------------------------------------- start

!macro preInit
  !ifndef BUILD_UNINSTALLER
    Call vaultLogStart
    ${IfNot} ${UAC_IsInnerInstance}
      Call vaultCheckOtherInstaller
    ${EndIf}
  !endif
!macroend

!macro customInit
  ReadRegStr $0 HKCU "${INSTALL_REGISTRY_KEY}" InstallLocation
  ReadRegStr $1 HKCU "${UNINSTALL_REGISTRY_KEY}" DisplayVersion
  !insertmacro vaultLog "installed for this user: version '$1' in '$0'"
  ReadRegStr $0 HKLM "${INSTALL_REGISTRY_KEY}" InstallLocation
  ReadRegStr $1 HKLM "${UNINSTALL_REGISTRY_KEY}" DisplayVersion
  !insertmacro vaultLog "installed for all users: version '$1' in '$0'"
  !insertmacro vaultLog "mode: $installMode, folder: $INSTDIR"
!macroend

; Vault is installed per user: no «for all users / only me» page and never a UAC prompt. The only exception is a PC
; that already has an all-users install and no per-user one: the stock page stays, with «all users» preselected, so
; that install can be updated (with UAC) instead of a second copy appearing next to it.
!macro customInstallMode
  ${If} $hasPerMachineInstallation != "1"
  ${OrIf} $hasPerUserInstallation == "1"
    StrCpy $isForceCurrentInstall "1"
  ${Else}
    !insertmacro vaultLog "an all-users install exists: showing the install mode page"
  ${EndIf}
!macroend

; After the folder page: a folder the user can't write to used to end in «cannot be closed» and an aborted install.
; This page appears only when the chosen folder fails the check; «Назад» goes back to the folder page.
!macro customPageAfterChangeDir
  Page custom vaultDirCheckPage

  Function vaultDirCheckPage
    ${If} ${isUpdated}
      Abort
    ${EndIf}
    Call vaultCheckWritable
    ${If} $vaultReason == ""
      Abort
    ${EndIf}
    !insertmacro MUI_HEADER_TEXT "Цю папку не можна використати" "Оберіть іншу папку для ${PRODUCT_NAME}"
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 100% "$vaultReason$\r$\n$\r$\nНатисніть «Назад» і оберіть іншу папку."
    Pop $0
    GetDlgItem $0 $HWNDPARENT 1
    EnableWindow $0 0
    nsDialogs::Show
  FunctionEnd
!macroend

; ---------------------------------------------------------------- the running app

; «Не вдалося закрити Vault» with no Vault running. electron-builder's check looks for any process whose path
; STARTS WITH the install folder, without a trailing backslash: Vault installed in Downloads\Vault and the setup
; started from Downloads\Vault-0.1.0-beta.26-setup.exe matched the setup itself, which it could never close.
; This is the same flow (ask, close gently, then force, then «Повторити»), matching only $INSTDIR\Vault.exe —
; the app and its helper processes, never the installer or anything else that merely sits next to it.

!macro vaultFindApp _RETURN
  ${if} $IsPowerShellAvailable == 0
    nsExec::Exec `"$PowerShellPath" -NoProfile -NonInteractive -C "if (@(Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.Path -ieq '$INSTDIR\${APP_EXECUTABLE_FILENAME}'}).Count -gt 0) { exit 0 } else { exit 1 }"`
  ${else}
    ; No PowerShell: by image name for this user — the setup's own name is never Vault.exe.
    nsExec::Exec `"$CmdPath" /C tasklist /FI "USERNAME eq %USERNAME%" /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}" /FO CSV /NH | "$SYSDIR\findstr.exe" /B /I /C:"\"${APP_EXECUTABLE_FILENAME}\""`
  ${endIf}
  Pop ${_RETURN}
!macroend

!macro vaultKillApp _FORCE
  Push $0
  ${if} $IsPowerShellAvailable == 0
    ${if} ${_FORCE} == 1
      StrCpy $0 "-Force"
    ${else}
      StrCpy $0 ""
    ${endIf}
    nsExec::Exec `"$PowerShellPath" -NoProfile -NonInteractive -C "Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.Path -ieq '$INSTDIR\${APP_EXECUTABLE_FILENAME}'} | % { Stop-Process -Id $$_.ProcessId $0 }"`
  ${else}
    ${if} ${_FORCE} == 1
      StrCpy $0 "/F"
    ${else}
      StrCpy $0 ""
    ${endIf}
    nsExec::Exec `"$CmdPath" /C taskkill $0 /IM "${APP_EXECUTABLE_FILENAME}" /FI "USERNAME eq %USERNAME%"`
  ${endIf}
  Pop $0 ; nsExec's exit code
  Pop $0
!macroend

; A Vault started as administrator can't be closed by a normal setup: then the setup asks for UAC once and closes
; it with an elevated command, instead of «закрийте вручну» right away. Declined UAC — the usual «Повторити».
!macro vaultKillAppElevated
  ${if} $IsPowerShellAvailable == 0
    ExecShellWait "runas" "$PowerShellPath" `-NoProfile -NonInteractive -WindowStyle Hidden -C "Get-CimInstance -ClassName Win32_Process | ? {$$_.Path -and $$_.Path -ieq '$INSTDIR\${APP_EXECUTABLE_FILENAME}'} | % { Stop-Process -Id $$_.ProcessId -Force }"` SW_HIDE
  ${else}
    ExecShellWait "runas" "$CmdPath" `/C taskkill /F /IM "${APP_EXECUTABLE_FILENAME}"` SW_HIDE
  ${endIf}
  Sleep 1000
!macroend

!macro customCheckAppRunning
  !insertmacro IS_POWERSHELL_AVAILABLE
  Push $R2
  StrCpy $R2 0 ; 1 once the elevated close was tried
  !insertmacro vaultLog "folder: $INSTDIR, mode: $installMode; looking for a running ${APP_EXECUTABLE_FILENAME} (PowerShell: $IsPowerShellAvailable, 0 = yes)"

  ${if} ${isUpdated}
    ; an update: the app is quitting on its own, give it a moment
    Sleep 300
  ${endIf}

  !insertmacro vaultFindApp $R0
  ${if} $R0 == 0
    !insertmacro vaultLog "${PRODUCT_NAME} is running"
    ${if} ${isUpdated}
      Sleep 1000
      Goto vaultStopProcess
    ${endIf}
    MessageBox MB_OKCANCEL|MB_ICONEXCLAMATION "$(appRunning)" /SD IDOK IDOK vaultStopProcess
    !insertmacro vaultLog "RESULT: cancelled by the user (app running)"
    Quit

    vaultStopProcess:
    DetailPrint "$(appClosing)"
    !insertmacro vaultKillApp 0
    Sleep 300

    StrCpy $R1 0
    vaultLoop:
      IntOp $R1 $R1 + 1
      !insertmacro vaultFindApp $R0
      ${if} $R0 == 0
        Sleep 1000
        !insertmacro vaultKillApp 1
        !insertmacro vaultFindApp $R0
        ${if} $R0 == 0
          DetailPrint `Waiting for "${PRODUCT_NAME}" to close.`
          Sleep 2000
        ${else}
          Goto vaultNotRunning
        ${endIf}
      ${else}
        Goto vaultNotRunning
      ${endIf}

      ; Still there: most likely started as administrator. A visible setup asks for UAC once and tries again;
      ; a silent one (an update) never pops UAC on its own.
      ${if} $R1 > 1
      ${andIf} $R2 == 0
      ${andIfNot} ${Silent}
        StrCpy $R2 1
        !insertmacro vaultLog "${PRODUCT_NAME} does not close: trying with administrator rights (UAC)"
        DetailPrint `Closing "${PRODUCT_NAME}" with administrator rights.`
        !insertmacro vaultKillAppElevated
        Goto vaultLoop
      ${endIf}
      ${if} $R1 > 1
        !insertmacro vaultLog "${PRODUCT_NAME} does not close ($INSTDIR\${APP_EXECUTABLE_FILENAME})"
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "${PRODUCT_NAME} не закривається: процес «$INSTDIR\${APP_EXECUTABLE_FILENAME}» усе ще працює — імовірно, його запущено від імені адміністратора.$\r$\nЗакрийте його в Диспетчері завдань (вкладка «Подробиці») і натисніть «Повторити»." /SD IDCANCEL IDRETRY vaultLoop
        !ifdef BUILD_UNINSTALLER
          Quit
        !else
          StrCpy $vaultReason "${PRODUCT_NAME} не вдалося закрити: процес «$INSTDIR\${APP_EXECUTABLE_FILENAME}» усе ще працює. Закрийте його в Диспетчері завдань і запустіть установку знову."
          Call vaultFail
        !endif
      ${else}
        Goto vaultLoop
      ${endIf}
    vaultNotRunning:
    !insertmacro vaultLog "${PRODUCT_NAME} closed"
  ${endIf}
  Pop $R2

  ; The last hook before electron-builder removes the old version: check what would make it fail.
  !ifndef BUILD_UNINSTALLER
    Call vaultPreflight
  !endif
!macroend

; ---------------------------------------------------------------- after the old version's uninstaller

; Replaces electron-builder's check: same decision (go on / stop with exit code 2), plus the log and the real reason
; instead of «Не вдалось видалити старі файли…: 2».
; installUtil.nsh declares $uninstallString / $installationDir after this code, so the folder comes from the registry
; (still there: the uninstaller failed before deleting it).
!macro vaultUninstallResult ROOT
  ${If} ${Errors}
    !insertmacro vaultLog "the previous version's uninstaller could not be started: installing over it"
  ${ElseIf} $R0 == 0
    !insertmacro vaultLog "previous version: removed, or none registered"
  ${Else}
    ReadRegStr $vaultScanRoot ${ROOT} "${INSTALL_REGISTRY_KEY}" InstallLocation
    !insertmacro vaultLog "the previous version's uninstaller (folder $vaultScanRoot) failed with exit code $R0"
    Call vaultCheckBusy
    ${If} $vaultReason == ""
      StrCpy $vaultReason "Не вдалося видалити попередню версію ${PRODUCT_NAME} з «$vaultScanRoot»: її деінсталятор завершився з кодом $R0. Перезавантажте комп’ютер і запустіть установку знову."
    ${EndIf}
    Call vaultFail
  ${EndIf}
!macroend

!macro customUnInstallCheck
  !insertmacro vaultUninstallResult SHELL_CONTEXT
!macroend

!macro customUnInstallCheckCurrentUser
  !insertmacro vaultUninstallResult HKEY_CURRENT_USER
!macroend

; ---------------------------------------------------------------- after the files

; electron-builder's copy loop, when it can't copy, «retries» by unpacking in place and ignoring errors: a silent
; install then ended with exit code 0 and a registered app without files. Check the result.
!macro customInstall
  ${IfNot} ${FileExists} "$INSTDIR\${APP_EXECUTABLE_FILENAME}"
  ${OrIfNot} ${FileExists} "$INSTDIR\resources\app.asar"
    !insertmacro vaultLog "files missing after copying: $INSTDIR\${APP_EXECUTABLE_FILENAME} or resources\app.asar"
    DeleteRegKey SHELL_CONTEXT "${UNINSTALL_REGISTRY_KEY}"
    DeleteRegKey SHELL_CONTEXT "${INSTALL_REGISTRY_KEY}"
    StrCpy $vaultReason "Файли програми не скопійовано в «$INSTDIR» — найімовірніше, їх заблокував або видалив антивірус чи забракло місця. Перевірте карантин антивірусу (за потреби додайте папку у винятки), звільніть місце й запустіть установку знову."
    Call vaultFail
  ${EndIf}
!macroend
