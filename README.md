# MoneyTrack – Personal Finance Tracker

Version 1.1 | ph.moneytrack.personal | Android 9 (API 28) or newer | Target API 35

## Install

1. Copy MoneyTrack.apk to your phone by USB or another trusted method. Use a current Android System WebView or Chrome provider.
2. In Files, tap the APK. If Android asks, allow installation from that file manager, then tap Install. Turn that permission off again afterward. Managed phones may block sideloading.
3. Open MoneyTrack. No account, subscription, server or network connection is needed. Allow notifications when setting a limit or bill if you want Android alerts.
4. In Wallets, tap Cash, GCash, Maya or Bank to set opening balances. Add other accounts as needed. Use the PHP button to choose another currency before entering data.
5. Go to Settings → App lock to set a 6–12 digit PIN and optionally enable device biometrics. Make a protected backup before changing phones or uninstalling.

For an update, install a newer APK signed with the same key over the installed app. Uninstalling or clearing app storage removes local records and your PIN. There is no cloud recovery.

## Use the app

- Home shows current wallet funds minus all amounts reserved for goals. Savings are earmarked amounts still held in your wallets. Changing the period changes income, expenses, net income and spending charts. Tap the date to return to the current period. Weeks start Monday.
- Record an expense, income or transfer from Home. Tap a row to edit or delete it. Use Settings → Categories to add or rename categories. Opening balances and transfers are excluded from income and spending. Overdrafts are allowed and displayed as negative balances.
- Each of the 21 currencies has an independent ledger. No exchange rates or cross-currency transfers are used. Money is stored as integer minor units. JPY, KRW and VND use whole units. Enter numbers without thousands separators.
- Budget limits repeat each calendar month. Set an overall cap and category caps. Alerts trigger when recorded spending crosses 80% or reaches 100%. Check notification permissions in Settings. Under Savings goals, update the total reserved amount for each goal. Removing a goal releases the reservation.
- Use Budget → Bills & reminders for payments you confirm manually. Mark paid records one expense and advances or removes the bill. A general reminder covers bills across all currencies due within three days or overdue. Android schedules it around 9 am local time and may delay delivery during power saving. Reopen after force-stopping the app.
- For automatic entries, set Repeat on a new transaction. Due occurrences post when the app opens or resumes. Manage future schedules in Transactions → Recurring entries. Month-end schedules retain their original day when possible. Avoid entering the same payment as both a recurring expense and a manually paid bill.
- Wallets → Debt & loans tracks principal and cumulative repayment separately. Record actual wallet movements as transactions.
- Tap Reports for the selected period and a six-month trend ending in the selected month. Tap a category in the legend to see matching entries or a bar to inspect its month. Transactions supports text search, dates, type, category and wallet. CSV and PDF export the selected records, including transfers. These reports are readable files, so choose a private destination.

## Privacy and recovery

The APK requests no Internet permission. The WebView serves packaged files through a local request handler. Android SQLite stores one JSON ledger snapshot in app-private money.db. The app caps the serialized snapshot at 12 million UTF-16 code units. Each save replaces it in a single SQLite statement. A failed save leaves the previous record intact.

App lock hides the app when stopped and requires the PIN or enrolled device biometrics to reopen. After five wrong PINs, wait 30 seconds before retrying. The PIN verifier is salted and derived using PBKDF2-HMAC-SHA256. The PIN gates app access. The database itself relies on Android storage protections and has no separate database encryption. Screenshots and automatic OS app backups are disabled.

Settings → Back up all ledgers creates a password-protected .mtbackup file using AES-256-GCM with a random salt and nonce and PBKDF2-HMAC-SHA256 (600,000 iterations). Keep a separate copy and save your password securely. A forgotten password cannot be reset. Settings → Restore backup accepts protected files and earlier MoneyTrack JSON backups. Validate the selected file and confirm replacement of all ledgers. Restore preserves the device's app lock. If app lock is enabled, unlock again after returning from the Android document picker.

## Logo

The launcher and dashboard use the wallet emblem from branding/original.jpg. Regenerate the bundled icon sizes with `java branding/Icons.java` from the project root.

## Build from source on Windows

Use JDK 21 on PATH, Windows PowerShell, Android SDK Platform 35 revision 2 and Windows Build Tools 35.0.0. Install the SDK components with Android SDK Manager. Place the platform folder containing android.jar and the build tools folder containing aapt2.exe under sdk in this project. The build searches sdk recursively. Keep just the intended SDK versions there.

Run from the project directory.

    powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\build.ps1

The script compiles Java, packages res and assets with AAPT2, creates DEX with D8, aligns and signs MoneyTrack.apk, verifies its signature and prints SHA-256. A fresh build without private/release.p12 generates a new signing identity. Preserve both private/release.p12 and private/password.txt securely for future updates. Neither is included in the source archive. Builds signed with a different key cannot update this installation.

- src/Main.java handles app lifecycle, WebView, PIN, biometrics, document operations and PDF generation.
- src/Reminder.java handles SQLite, alarms and notifications. src/Backup.java protects backups.
- assets/core.js contains ledger calculations and validation. assets/app.js contains screens and interaction logic. assets/index.html and assets/style.css provide layout and themes.
- AndroidManifest.xml and res contain Android metadata and launcher artwork.

## Tests

Use Node 24, jsdom 26.1.0, Python 3 and JDK 21. After building, run the following in PowerShell. Skip the npm install step if the test dependency is already available.

    npm install --prefix sdk/testdom jsdom@26.1.0
    $env:NODE_PATH="$pwd\sdk\testdom\node_modules"
    node tests/core.cjs
    node tests/ui.cjs
    javac -encoding UTF-8 -d out/test src/Backup.java tests/BackupTest.java
    java -cp out/test ph.moneytrack.personal.BackupTest
    python tests/package.py

The interface tests use a simulated Android bridge. The package test checks bundled files and exercises the application's SQL on desktop SQLite. The Java test checks backup round trips, damaged files and wrong passwords.

### Phone checks still needed

- Install and launch offline. Enter a test income and transfer. Confirm balances across a full restart.
- Enable PIN and biometrics, background and reopen, check both unlock methods and the PIN fallback.
- Grant notifications, cross both budget thresholds and verify scheduled bill delivery after reboot.
- Export PDF and CSV, open both and check amounts. Save a backup, add a test entry, then restore the backup and verify that only the earlier entries remain. Use a test ledger before storing real financial records.
- Check keyboard, rotation, dark mode and system bar spacing on your phone.
