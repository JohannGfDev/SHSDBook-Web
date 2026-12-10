
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDt0G-IA3I_H2NGFXVa_Epug_3dN2JTTH0",
  authDomain: "shsd-bookap-android-studio.firebaseapp.com",
  projectId: "shsd-bookap-android-studio",
  storageBucket: "shsd-bookap-android-studio.firebasestorage.app",
  messagingSenderId: "487119698725",
  appId: "1:487119698725:web:55f8c1e4b0e6ec3da038cc",
  measurementId: "G-5Y9BVJF353"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
