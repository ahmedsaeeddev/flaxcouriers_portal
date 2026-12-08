import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getAnalytics } from "firebase/analytics";
import { getFunctions } from "firebase/functions";

export const firebaseConfig = {
  apiKey: "AIzaSyDtG_9tMZRmkt-PoPpTEyTDTUSTSdT6wmo",
  authDomain: "flaxcouriers-f522d.firebaseapp.com",
  projectId: "flaxcouriers-f522d",
  storageBucket: "flaxcouriers-f522d.firebasestorage.app",
  messagingSenderId: "289896128195",
  appId: "1:289896128195:web:9ec49867ebb0711f3d0c76",
  measurementId: "G-5LNZ1JNLTC",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const functions = getFunctions(app);
export const analytics = getAnalytics(app);

// Secondary app: used to create shipper Firebase Auth accounts without
// signing the admin out of the primary session.
const secondaryApp = initializeApp(firebaseConfig, "secondary");
export const secondaryAuth = getAuth(secondaryApp);
