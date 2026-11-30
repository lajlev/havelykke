/* Havelykke – Firebase web config for optional Google sign-in, cloud sync and highscores.
   The Firebase web config is public by design (it identifies the project; access is guarded by
   Authentication and the Firestore security rules in firestore.rules). It is not a secret.
   Set to null to turn login and highscores off completely; the game works the same without them.

   Template:
   window.HAVELYKKE_FIREBASE = {
     apiKey: "…", authDomain: "<project>.firebaseapp.com", projectId: "<project>",
     storageBucket: "<project>.firebasestorage.app", messagingSenderId: "…", appId: "…",
     databaseId: "(default)"   // or the id of a named Firestore database
   };
*/
window.HAVELYKKE_FIREBASE = {
  apiKey: "AIzaSyD533Wg1NcwTuUXNyQdCqC-hkoSDCR_-18",
  authDomain: "lillefar-com.firebaseapp.com",
  projectId: "lillefar-com",
  storageBucket: "lillefar-com.firebasestorage.app",
  messagingSenderId: "974280026454",
  appId: "1:974280026454:web:173c9f6d54abff425c8ef7",
  databaseId: "havelykke"
};
