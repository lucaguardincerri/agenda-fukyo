import Navbar from "./components/Navbar";
import Home from "./pages/Home";

function App() {
  console.log("App sta caricando...");
  return (
    <div className="min-h-screen bg-gray-100">
      <Navbar />
      <main>
        <Home />
      </main>
    </div>
  );
}

export default App;