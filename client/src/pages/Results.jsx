import { useState, useEffect } from "react";

function Results({ token }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [steps, setSteps] = useState({ analysis: false, html: false, image: false });
    const [completed, setCompleted] = useState(0);

    useEffect(() => {
        if (!token) return;

        let cancelled = false;
        let attempts = 0;
        const maxAttempts = 120;

        const poll = async () => {
            try {
                const statusRes = await fetch(`/api/results/${token}/status`);
                if (!statusRes.ok) throw new Error("Status check failed");
                const status = await statusRes.json();

                if (cancelled) return;

                setSteps(status.steps || { analysis: false, html: false, image: false });
                setCompleted(status.completed || 0);

                if (status.ready) {
                    const res = await fetch(`/api/results/${token}`);
                    if (!res.ok) throw new Error("Failed to load results");
                    const json = await res.json();
                    if (!cancelled) {
                        setData(json);
                        setLoading(false);
                    }
                } else {
                    attempts++;
                    if (attempts < maxAttempts) {
                        setTimeout(poll, 5000);
                    } else if (!cancelled) {
                        setError(
                            "Results are taking longer than expected. You can bookmark this page and check back later.",
                        );
                        setLoading(false);
                    }
                }
            } catch (err) {
                if (cancelled) return;
                attempts++;
                if (attempts < maxAttempts) {
                    setTimeout(poll, 5000);
                } else {
                    setError(
                        "Failed to load results. You can bookmark this page and try again later.",
                    );
                    setLoading(false);
                }
            }
        };

        poll();

        return () => {
            cancelled = true;
        };
    }, [token]);

    const stepLabels = [
        { key: "analysis", label: "Analyzing responses" },
        { key: "html", label: "Crafting reflection" },
        { key: "image", label: "Generating illustration" },
    ];

    if (loading) {
        return (
            <div className="results-page">
                <div className="results-loading">
                    <h2>Thank You</h2>
                    <p>Your responses are being analyzed. This typically takes a few minutes.</p>
                    <p className="bookmark-hint">
                        Feel free to bookmark this page and come back later.
                    </p>
                    <div className="progress-steps">
                        {stepLabels.map(({ key, label }) => (
                            <div
                                key={key}
                                className={`progress-step ${steps[key] ? "complete" : ""}`}
                            >
                                <span className="step-indicator">
                                    {steps[key] ? "✓" : <span className="step-spinner" />}
                                </span>
                                <span className="step-label">{label}</span>
                            </div>
                        ))}
                    </div>
                    <p className="progress-count">{completed} of 3 steps complete</p>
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
