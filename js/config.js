// ============================================================
//  GOATCUP – Konfiguration
// ============================================================
// Solange firebaseConfig = null ist, läuft die Seite im DEMO-MODUS:
// Alle Daten liegen nur im Browser dieses Geräts (zum Ausprobieren).
//
// Für den echten Betrieb (alle Spieler, alle Handys) hier die Werte
// aus der Firebase-Konsole einfügen – siehe ANLEITUNG.md, Schritt 2.
//
// Beispiel:
// export const firebaseConfig = {
//   apiKey: "AIza...",
//   authDomain: "goatcup-xxxx.firebaseapp.com",
//   projectId: "goatcup-xxxx",
//   storageBucket: "goatcup-xxxx.appspot.com",
//   messagingSenderId: "123456789",
//   appId: "1:123456789:web:abc123"
// };
export const firebaseConfig = {
  apiKey: "AIzaSyAofSQr5AiAiGeSLZgECE-aQ_sCeoYKjw0",
  authDomain: "goatcup.firebaseapp.com",
  projectId: "goatcup",
  storageBucket: "goatcup.firebasestorage.app",
  messagingSenderId: "759615055894",
  appId: "1:759615055894:web:6aa3fc152669d710412d37"
};

// Benutzername des Administrators (Groß-/Kleinschreibung egal).
// Muss mit dem Wert in firestore.rules übereinstimmen!
export const ADMIN_USERNAME = 'ean';

// Intern wird aus dem Benutzernamen eine Fake-E-Mail gebaut (Firebase braucht E-Mails).
// Es werden niemals E-Mails verschickt.
export const EMAIL_DOMAIN = 'goatcup.example.com';

// Firebase verlangt mind. 6 Zeichen Passwort – dieser Zusatz wird intern angehängt,
// damit auch kurze Passwörter (ab 4 Zeichen) funktionieren. NICHT mehr ändern, wenn schon Konten existieren!
export const PW_SUFFIX = '#goatcup';
