# Pocket Budget

An offline budgeting app for Android. I get money mostly day by day, so I wanted something that shows what I can actually spend, not just what I have.

## Features

- **Safe to spend.** Your total money minus the bills still due this month.
- **One calendar.** Daily income and due dates together, with reminders.
- **Wallets.** Cash, GCash, Maya, Bank or your own, with transfers.
- **Planning.** Category budgets, savings goals, recurring payments and charts.
- **Privacy.** PIN and fingerprint lock.
- **Backups.** Export to `.json` or `.csv`.

## Your data

Everything stays on your phone. There's no account and no cloud. The only thing fetched online is an optional dollar to peso rate.

Back up now and then from Settings. If you forget your PIN, clearing the app's data is the only way back in, and that wipes everything.

## Install

1. Open **Actions** and pick the latest green run.
2. Download `pocket-budget-apk` and unzip it.
3. Install the APK. When updating, install over the old one and don't uninstall.

## Under the hood

Plain HTML, CSS and JavaScript, wrapped with Capacitor 6. Screens live in `www/js/screens/`. Every push to `main` builds a new APK through GitHub Actions.

## License

Use it, change it, share it. Just credit @zoidabyte and don't pass it off as yours. Details in [LICENSE](LICENSE).

Made by me, @zoidabyte.
