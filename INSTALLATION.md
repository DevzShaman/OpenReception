# Windows evaluation build

Use a test account on x64 Windows with Microsoft Edge WebView2 Runtime installed. Both installers include the offline x64 runtime installer. The portable ZIP and standalone EXE require the runtime on the computer. No signing certificate is configured. Windows may show an unknown publisher or SmartScreen warning. Verify the source, version and SHA-256 before opening files. Do not bypass organizational restrictions.

Choose either the setup EXE or MSI. Close OpenReception before updating or uninstalling through Windows Installed Apps. The installed database lives under %LOCALAPPDATA%\org.openreception.desktop. Keep that directory and the original Windows profile intact. Back up before upgrades.

For portable evaluation extract the entire ZIP into a new writable folder and run openreception.exe with portable.ini beside it. Workspace data lives in Workspace beside the executable. WebView caches and preferences may still use the Windows profile. Portability is limited to the same Windows account and computer. Moving encrypted files to another PC will not transfer DPAPI access.

Do not use real personal or financial information in this build. See USER_GUIDE.md and VERIFICATION.md.


For migration to another account, create a transfer backup in the original workspace. Keep its code separately. Restore into an empty workspace and verify access before retiring the original. Never extract a portable update over your only copy.
