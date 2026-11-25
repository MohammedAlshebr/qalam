; Extra installer steps for Qalam, run by electron-builder after it registers .docx (package.json > fileAssociations).
; electron-builder makes Qalam the opener of .docx files, but only where the user hasn't picked an app for them yet, and it
; doesn't list Qalam under "Open with", so Windows never offers Qalam once Word or another app opens them. These entries
; list it there (Windows then asks "How do you want to open this file?" the next time, with Qalam in the list) and in
; Settings > Apps > Default apps, where Qalam can be made the app for all its types at once. Windows lets only the user
; make that choice: no program may set itself as the default.
; Web pages and text files (.html, .htm, .txt, .md) get Qalam under "Open with" and in Default apps only, and their opener
; stays as it was, as on the Mac, where Qalam is an alternative app for them. So their file types are made here rather
; than in fileAssociations, which would make Qalam their opener wherever none was picked (.txt files on a new PC, say).
; Updating from a Qalam that still had them in fileAssociations gives them back their old opener: the installer runs the
; old uninstaller first, and electron-builder's part of it restores what each type pointed to before Qalam.

; The file type names Explorer shows (Type), in the installer's language: Arabic, German, otherwise English (as in
; mac/*.lproj/InfoPlist.strings). Every language in package.json > nsis > installerLanguages needs a line here.
!ifndef BUILD_UNINSTALLER
  LangString qalamDocx 1033 "Word Document"
  LangString qalamDocx 1025 "مستند Word"
  LangString qalamDocx 1031 "Word-Dokument"
  LangString qalamHtml 1033 "Web Page"
  LangString qalamHtml 1025 "صفحة ويب"
  LangString qalamHtml 1031 "Webseite"
  LangString qalamText 1033 "Text"
  LangString qalamText 1025 "نص"
  LangString qalamText 1031 "Text"
  LangString qalamAbout 1033 "Qalam - Arabic-first word processor"
  LangString qalamAbout 1025 "قلم - معالج نصوص عربي أولاً"
  LangString qalamAbout 1031 "Qalam - Textverarbeitung mit Fokus auf Arabisch"
!endif

; Qalam under "Open with" for .EXT, and in Default apps.
!macro qalamOpenWith EXT PROGID
  WriteRegStr SHELL_CONTEXT "Software\Classes\.${EXT}\OpenWithProgids" "${PROGID}" ""
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities\FileAssociations" ".${EXT}" "${PROGID}"
!macroend

; A file type of Qalam's own that no extension points to: what "Open with" uses (name, icon, how to open a file).
!macro qalamFileType PROGID NAME
  WriteRegStr SHELL_CONTEXT "Software\Classes\${PROGID}" "" "${NAME}"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${PROGID}\DefaultIcon" "" "$appExe,0"
  WriteRegStr SHELL_CONTEXT "Software\Classes\${PROGID}\shell\open\command" "" '"$appExe" "%1"'
!macroend

!macro customInstall
  WriteRegStr SHELL_CONTEXT "Software\Classes\Qalam.Document" "" "$(qalamDocx)"   ; electron-builder named it in English
  ; and labelled its Open "Open with Qalam" in English: without a label Explorer says "Open" in the language of Windows
  DeleteRegValue SHELL_CONTEXT "Software\Classes\Qalam.Document\shell\open" ""
  !insertmacro qalamOpenWith "docx" "Qalam.Document"
  !insertmacro qalamFileType "Qalam.Html" "$(qalamHtml)"
  !insertmacro qalamOpenWith "html" "Qalam.Html"
  !insertmacro qalamOpenWith "htm" "Qalam.Html"
  !insertmacro qalamFileType "Qalam.Text" "$(qalamText)"
  !insertmacro qalamOpenWith "txt" "Qalam.Text"
  !insertmacro qalamOpenWith "md" "Qalam.Text"
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities" "ApplicationName" "Qalam"
  WriteRegStr SHELL_CONTEXT "Software\Qalam\Capabilities" "ApplicationDescription" "$(qalamAbout)"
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
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Qalam.Html"
  DeleteRegKey SHELL_CONTEXT "Software\Classes\Qalam.Text"
  DeleteRegValue SHELL_CONTEXT "Software\RegisteredApplications" "Qalam"
  DeleteRegKey SHELL_CONTEXT "Software\Qalam\Capabilities"
  DeleteRegKey /ifempty SHELL_CONTEXT "Software\Qalam"
!macroend
