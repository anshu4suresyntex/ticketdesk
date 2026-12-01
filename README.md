# Ticket Desk v2 — Android app

## Login IDs (built-in)
| Page | User ID | Password |
|---|---|---|
| User | USER01 | user123 |
| Technician | TECH01 | tech123 |
| Admin | ADMIN01 | admin123 |

(Google Sheet mode me ye teeno login Apps Script ka `setup` function run karne par Users tab me ban jate hain.)

Login par sirf User ID + Password aata hai; ID se hi pata chalta hai ki User / Technician / Admin ka page kholna hai. IDs/passwords badalne ke liye `web/src/store.js` (seed) aur `app/src/main/assets/www/app.js` dekhein.

Native Android app (WebView shell) with the full UI **bundled inside the APK** (`app/src/main/assets/www`).
Data is stored in a **Google Sheet** (via Apps Script) so all phones share the same tickets; Firebase is an optional alternative.

Three separate logins/interfaces:
| Role | What they see |
|---|---|
| **Employee** | Create Account (bottom of login), 3-count summary, minimal ticket cards (subject, ID, date, status, assigned person), raise ticket **with photos** (camera/gallery) |
| **Technician** | Own login tab + green theme. Only jobs assigned to them, update status / action taken / hours / work photo |
| **Admin** | Own login tab + navy theme. Dashboard (to-approve, critical, unassigned, insights), approve & assign, reject, reassign, close, Team (add technicians/admins, activate/deactivate), Reports + CSV export (same columns as your Ticket Details sheet) |

## Step 1 — Try it without Firebase (Demo mode)
Leave `assets/www/config.js` as is. App runs with local demo data:
Employee `2000784`, Technician `T001`, Admin `A001`, password `1234`. (Data stays on that phone only.)

## Step 2 — Store data in a Google Sheet (Excel-style database)
All tickets, users and update history are saved as rows in your own Google Sheet (download any time: File → Download → Microsoft Excel .xlsx).
1. Google Drive → **New → Google Sheets → Blank**. Name it `Ticket Desk Database`.
2. In that sheet: **Extensions → Apps Script**. Delete the sample code, paste everything from `apps-script/Code.gs`, **Save**.
3. Top bar: choose function **`setup`** → **Run** → **Review permissions** → allow (Sheets + Drive access). Tabs `Users`, `Tickets`, `Updates`, `Sessions` get created.
4. **Deploy → New deployment → ⚙ Web app** → *Execute as*: **Me**, *Who has access*: **Anyone** → **Deploy** → copy the **Web app URL**.
5. Paste that URL in `app/src/main/assets/www/config.js` → `window.SHEET_URL = "https://script.google.com/macros/s/.../exec"`.
6. Build the APK (Step 3). In the app: **Admin tab → First-time admin setup** (works once), then **Team → Add Technician**. Employees use *Create Account*.

Good to know:
- The `Tickets` tab keeps the same first 21 columns as your *Ticket Details* register, so it can be used directly for reports/pivots.
- Passwords are stored only as salted hashes. Photos are saved in Drive folder `TicketDesk Photos` (anyone-with-link view).
- Each action takes ~1–3 s and screens refresh every ~8 s (no live push, no offline mode). Fine for a small team; if you outgrow it, switch to Firebase (below).
- If you edit `Code.gs` later: **Deploy → Manage deployments → Edit → New version → Deploy** (URL stays the same).
- Don't delete the header row of any tab. Don't sort the `Tickets` tab manually while people are using the app.

### Optional: Firebase instead
Leave `SHEET_URL` empty and fill the Firebase config in `config.js` (Auth Email/Password + Firestore, rules in `firestore.rules`). With neither set, the app runs in Demo mode (local data only; Employee `2000784`, Technician `T001`, Admin `A001`, password `1234`).

## Step 3 — Get the APK (pick one)
**A. No Android Studio (GitHub Actions):** create a GitHub repo, upload this folder's contents (keep `.github/`), open **Actions → Build APK → Run workflow**. Download `TicketDesk-apk` → `app-debug.apk` → install on phone.

**B. Android Studio:** open this folder, let Gradle sync, then **Build → Build Bundle(s)/APK(s) → Build APK(s)**. File: `app/build/outputs/apk/debug/app-debug.apk`.

Phone must allow "Install unknown apps" for the APK.

## Notes
- Needs internet for everything (Sheet mode has no offline cache).
- Forgot password: delete that user's row in the `Users` tab and let them (or admin) create the account again.
- Package: `com.ticketdesk.app`. App icon: `res/mipmap-*`.
- To edit the web UI: source is in `web/src`; run `cd web && npm install && npm run build` (rebuilds `assets/www/app.js`).
