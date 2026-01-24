import { auth } from "../firebase";
import { GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth"; // Se non l'hai, installala con: npm install react-firebase-hooks

export default function Navbar() {
  const [user] = useAuthState(auth);

  const login = () => {
    const provider = new GoogleAuthProvider();
    signInWithPopup(auth, provider);
  };

  return (
    <nav className="bg-white shadow-md p-4 flex justify-between items-center sticky top-0 z-50">
      <h1 className="text-xl font-black text-gray-800 text-center my-8 uppercase tracking-widest">🪷Gruppo FUKYO - Settore SHIN'ICHI - Capitolo DHARANI🪷</h1>
      
      <div>
        {user ? (
          <div className="flex items-center gap-4">
            <span className="text-sm text-green-600 font-medium">Ciao, Foffo</span>
            <button onClick={() => signOut(auth)} className="text-xs bg-gray-200 px-3 py-1 rounded">Logout</button>
          </div>
        ) : (
          <button onClick={login} className="text-gray-400 hover:text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  );
}