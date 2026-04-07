// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getFirestore } from "firebase/firestore";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyCWk5ibIaGrk_L2-iyT2Prr14PGh-pKMwQ",
  authDomain: "taichinhdemo-f2e00.firebaseapp.com",
  projectId: "taichinhdemo-f2e00",
  storageBucket: "taichinhdemo-f2e00.firebasestorage.app",
  messagingSenderId: "703990004427",
  appId: "1:703990004427:web:49b32c32a0c1738b32394e",
  measurementId: "G-V143XHRFCQ"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const db = getFirestore(app);

export { app, analytics, db };
