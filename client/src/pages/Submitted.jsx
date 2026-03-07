import { useState, useEffect } from "react";

function Submitted({ token }) {
    const [ready, setReady] = useState(false);
    const [checking, setChecking] = useState(true);
    const [steps, setSteps] = useState({ analysis: false, html: false, image: false });
    const [completed, setCompleted] = useState(0);

    useEffect(() => {
        if (!token) return;

        let cancelled = false;
        let attempts = 0;
        const maxAttempts = 120; // 10 minutes at 5s intervals

        const checkStatus = async () => {
            try {
                const res = await fetch(`/api/results/${token}/status`);
                if (!res.ok) throw new Error("Status check failed");
                const data = await res.json();

                if (!cancelled) {
                    setSteps(data.steps || { analysis: false, html: false, image: false });
                    setCompleted(data.completed || 0);

                    if (data.ready) {
                        setReady(true);
                        setChecking(false);
                    } else {
                        attempts++;
                        if (attempts < maxAttempts) {
                            setTimeout(checkStatus, 5000);
                        } else {
                            setChecking(false);
                        }
                    }
                }
            } catch (err) {
                if (!cancelled) {
                    attempts++;
                    if (attempts < maxAttempts) {
                        setTimeout(checkStatus, 5000);
                    } else {
                        setChecking(false);
                    }
                }
            }
        };

        checkStatus();

        return () => {
            cancelled = true;
        };
    }, [token]);

    const resultsUrl = `/results/${token}`;

    const stepLabels = [
        { key: "analysis", label: "Analyzing responses" },
        { key: "html", label: "Crafting reflection" },
        { key: "image", label: "Generating illustration" },
    ];

    return (
        <div className="submitted">
            <h2>Thank You</h2>
            {checking && !ready && (
                <>
                    <p>Your responses are being analyzed. This typically takes a few minutes.</p>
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
                </>
            )}
            {ready && (
                <>
                    <p>Your results are ready.</p>
                    <a href={resultsUrl} className="view-results">
                        View Your Results
                    </a>
                </>
            )}
            {!checking && !ready && (
                <p>
                    Results are taking longer than expected. Please check back at{" "}
                    <a href={resultsUrl} style={{ color: "#a78bfa" }}>
                        this link
                    </a>{" "}
                    later.
                </p>
            )}
        </div>
    );
}

export default Submitted;
