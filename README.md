# Pocket Budget

Offline budgeting app for Android. Everything lives in a SQLite database on your phone. No accounts, no cloud, no internet permission.

Built with plain HTML/CSS/JS and Capacitor. GitHub compiles the APK for you, so you don't need Android Studio.

## Get the APK (about 10 minutes)

1. Create a new **private** repo on GitHub (e.g. `pocket-budget`). Don't add a README or .gitignore.
2. Unzip this project and push everything in the folder, including the hidden `.github` folder and `signing/debug.keystore`:
   ```
   cd pocket-budget
   git init
   git add .
   git commit -m "first commit"
   git branch -M main
   git remote add origin https://github.com/YOUR-USERNAME/pocket-budget.git
   git push -u origin main
   ```
   No git on your computer? On the repo page use **Add file > Upload files** and drag the whole folder in. The `.github` folder is hidden on some systems, so make sure it's included.
3. Open the repo's **Actions** tab. The **Build APK** workflow starts by itself on push (or click it, then **Run workflow**). It takes roughly 5 to 8 minutes.
4. When it shows a green check, open the run and scroll to **Artifacts** at the bottom. Download **pocket-budget-apk** (a zip with `app-debug.apk` inside).
5. Move `app-debug.apk` to your phone, tap it, and allow "Install unknown apps" for your file manager or browser when Android asks.

Updating later: push your changes, wait for the new build, install the new APK over the old one. Your data stays, because every build is signed with the same key in `signing/`.

## Backups (do this, there is no cloud)

- **Settings > Export backup (.json)** opens Android's share sheet. Save it to Downloads, Drive, or send it to yourself.
- **Settings > Import backup** takes that file. It asks if you want to overwrite or merge.
- **Export for spreadsheet (.csv)** is just for Excel/Sheets, it can't be imported back.
- Home shows a small banner after 7 days without a backup. The PIN is not part of the backup, it stays on the phone it was set on.
- Switching phones: install the APK, Import backup, done.
- If you clear the app's storage or uninstall, the data is gone. The backup file is your only copy.

## PIN lock

The PIN is stored as a salted hash (PBKDF2), never as plain text. Fingerprint unlock shows up in Settings once a PIN is set and your phone has a fingerprint enrolled.

**If you forget the PIN there is no recovery.** The only way back in is Android Settings > Apps > Pocket Budget > Storage > Clear data. That wipes everything, then you import your latest backup. So back up before setting a PIN.

## If something goes wrong

- **Build fails:** open the failed step in the Actions run and read the red lines. Most likely culprit is a Gradle download hiccup, so just click **Re-run all jobs**.
- **App opens to a blank screen:** the workflow removes the INTERNET permission. That should be fine for an offline app, but if you get a blank screen, delete the line `sed -i '/android.permission.INTERNET/d' "$MANIFEST"` in `.github/workflows/build-apk.yml`, push, and reinstall.
- **Import says "doesn't look like a Pocket Budget backup":** it only reads `.json` files exported from this app.

## Trying it in a desktop browser (optional)

```
npm install
python3 -m http.server 8080 -d www
```
Open http://localhost:8080. In a browser it uses localStorage instead of SQLite, and the fingerprint and share sheet aren't available (export downloads a file instead).

## Project layout

```
www/index.html, css/style.css
www/js/app.js         router and startup
www/js/db.js          SQLite (localStorage fallback in a browser)
www/js/store.js       data, balances, budgets, recurring entries
www/js/backup.js      JSON/CSV export, import with validation
www/js/lock.js        PIN (salted hash) and fingerprint
www/js/charts.js      SVG donut and gauges
www/js/ui.js, util.js, native.js
www/js/screens/       home, activity, stats, budgets, edit, settings, manage
signing/debug.keystore  fixed signing key so updates keep your data
.github/workflows/build-apk.yml
```
