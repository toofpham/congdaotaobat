
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAPXwpL4ycDh5-Mz_sP5MU5H2z9wS9-5fk",
  authDomain: "congdaotaobat.firebaseapp.com",
  projectId: "congdaotaobat",
  storageBucket: "congdaotaobat.firebasestorage.app",
  messagingSenderId: "942192115961",
  appId: "1:942192115961:web:0497031ba09ae214b82228",
  measurementId: "G-3FY61LKYRD"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);