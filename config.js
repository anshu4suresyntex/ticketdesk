// STORAGE OPTION 1 (current plan): Google Sheet via Apps Script.
// Paste the Web app URL from Apps Script (Deploy -> Web app), looks like https://script.google.com/macros/s/AKfy.../exec
window.SHEET_URL = "https://script.google.com/macros/s/AKfycbydYvH2eblvq5crVPSkH9ye1QcZP1o5CM0RK7HiRaa5Z-tsLgvaQ6zbNSG-5K7XIUZ4/exec";

// STORAGE OPTION 2 (used only when SHEET_URL is empty): Firebase. Paste your Firebase web-app config here (Firebase console -> Project settings -> Your apps -> Web app).
// While apiKey starts with "PASTE", the app runs in DEMO mode (data stays on the phone only).
window.FIREBASE_CONFIG = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  storageBucket: "PASTE_PROJECT_ID.appspot.com",
  messagingSenderId: "PASTE_SENDER_ID",
  appId: "PASTE_APP_ID"
};
