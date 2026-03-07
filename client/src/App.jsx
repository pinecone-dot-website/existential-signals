import { useState, useEffect } from "react";
import Welcome from "./pages/Welcome.jsx";
import Questionnaire from "./pages/Questionnaire.jsx";

import Results from "./pages/Results.jsx";
import "./App.css";

function App() {
    const [page, setPage] = useState("welcome");
    const [token, setToken] = useState(null);

    // Check URL on mount for /results/:token route
    useEffect(() => {
        const path = window.location.pathname;
        const resultsMatch = path.match(/^\/results\/([^/]+)$/);
        if (resultsMatch) {
            setToken(resultsMatch[1]);
            setPage("results");
        }
    }, []);

    const handleStart = () => {
        setPage("questionnaire");
    };

    const handleComplete = (resultToken) => {
        setToken(resultToken);
        window.history.pushState({}, "", `/results/${resultToken}`);
        setPage("results");
    };

    return (
        <div className="app">
            {page === "welcome" && <Welcome onStart={handleStart} />}
            {page === "questionnaire" && <Questionnaire onComplete={handleComplete} />}

            {page === "results" && <Results token={token} />}
            <footer className="app-footer">
                <span>
                    Powered by{" "}
                    <a href="https://pollinations.ai" target="_blank" rel="noopener noreferrer">
                        pollinations.ai
                    </a>
                </span>
            </footer>
        </div>
    );
}

export default App;
