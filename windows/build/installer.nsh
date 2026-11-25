; Extra installer steps for Qalam, run by electron-builder after it registers the file types in package.json > fileAssociations.
; electron-builder makes Qalam the opener of those types, but only where the user hasn't picked an app for them yet, and it
; doesn't list Qalam under "Open with", so Windows never offers Qalam once Word or another app opens .docx files. These
; entries list it there (Windows then asks "How do you want to open this file?" the next time, with Qalam in the list) and
; in Settings > Apps > Default apps, where Qalam can be made the app for all its types at once. Windows lets only the user
; make that choice: no program may set itself as the default.

!macro qalamOpenWith EXT PROGID
  WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "${PROGID}" ""
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities\FileAssociations" ".${EXT}" "${PROGID}"
!macroend

!macro customInstall
  !insertmacro qalamOpenWith "docx" "Qalam.Document"
  !insertmacro qalamOpenWith "html" "Qalam.Html"
  !insertmacro qalamOpenWith "htm" "Qalam.Html"
  !insertmacro qalamOpenWith "txt" "Qalam.Text"
  !insertmacro qalamOpenWith "md" "Qalam.Text"
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities" "ApplicationName" "Qalam"
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities" "ApplicationDescription" "Qalam - Arabic-first word processor"
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities" "ApplicationIcon" "$appExe,0"
  WriteRegStr SHELL_CONTEXT "Software\RegisteredApplications" "Qalam" "Software\Qalam\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'   ; Explorer picks up the new file types at once
!macroend

!macro customUnInstall
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.docx\OpenWithProgids" "Qalam.Document"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.html\OpenWithProgids" "Qalam.Html"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.htm\OpenWithProgids" "Qalam.Html"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.txt\OpenWithProgids" "Qalam.Text"
  DeleteRegValue SHELL_CONTEXT "Software\Classes\.md\OpenWithProgids" "Qalam.Text"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "Qalam"
  DeleteRegKey SHELL_CONTEXT "Software\Qalam\Capabilities"
  DeleteRegKey /ifempty SHELL_CONTEXT "Software\Qalam"
!macroend
