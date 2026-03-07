import { useState, useEffect } from "react";

function Results({ token }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!token) return;

        const fetchResults = async () => {
            try {
                const res = await fetch(`/api/results/${token}`);
                if (!res.ok) {
                    if (res.status === 404) {
                        setError("Results not found. They may still be processing.");
                    } else {
                        setError("Failed to load results.");
                    }
                    return;
                }
                const json = await res.json();
                setData(json);
            } catch (err) {
                setError("Failed to load results.");
            } finally {
                setLoading(false);
            }
        };

        fetchResults();
    }, [token]);

    if (loading) {
        return (
            <div className="results-page">
                <div className="results-loading">
                    <div className="spinner" />
                    <p>Loading your results...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="results-page">
                <div className="results-error">
                    <h2>Oops</h2>
                    <p>{error}</p>
                    <a href="/" className="back-home">
                        Start Over
                    </a>
                </div>
            </div>
        );
    }

    return (
        <div className="results-page">
            <div className="results-container">
                {data.image && (
                    <img
                        src={data.image}
                        alt="Your existential archetype illustration"
                        className="results-image"
                    />
                )}
                <div className="results-content" dangerouslySetInnerHTML={{ __html: data.html }} />
            </div>
        </div>
    );
}

export default Results;
