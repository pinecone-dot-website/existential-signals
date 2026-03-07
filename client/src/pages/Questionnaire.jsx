import { useState, useEffect } from "react";
import { useQuestionnaire } from "../hooks/useQuestionnaire.js";
import ProgressBar from "../components/ProgressBar.jsx";
import Question from "../components/Question.jsx";

function Questionnaire({ onComplete }) {
    const [fields, setFields] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);

    const { currentQuestion, currentIndex, totalQuestions, progress, answers, isComplete, answer } =
        useQuestionnaire(fields);

    // Fetch questions on mount
    useEffect(() => {
        fetch("/api/questions")
            .then((res) => {
                if (!res.ok) throw new Error("Failed to load questions");
                return res.json();
            })
            .then((data) => {
                setFields(data.fields);
                setLoading(false);
            })
            .catch((err) => {
                setError(err.message);
                setLoading(false);
            });
    }, []);

    // Submit when complete
    useEffect(() => {
        if (isComplete && !submitting) {
            setSubmitting(true);
            fetch("/api/submit", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ answers }),
            })
                .then((res) => {
                    if (!res.ok) throw new Error("Submission failed");
                    return res.json();
                })
                .then((data) => {
                    if (data.token) {
                        onComplete(data.token);
                    }
                })
                .catch((err) => {
                    setError(err.message);
                });
        }
    }, [isComplete, submitting, answers, onComplete]);

    if (loading) {
        return (
            <div className="questionnaire">
                <p style={{ color: "#aaa" }}>Loading questions...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="questionnaire">
                <p style={{ color: "#f66" }}>Error: {error}</p>
            </div>
        );
    }

    if (submitting) {
        return (
            <div className="questionnaire">
                <p style={{ color: "#aaa" }}>Submitting your answers...</p>
            </div>
        );
    }

    if (!currentQuestion) {
        return (
            <div className="questionnaire">
                <p style={{ color: "#aaa" }}>Loading question...</p>
            </div>
        );
    }

    return (
        <div className="questionnaire">
            <ProgressBar progress={progress} />
            <Question
                question={currentQuestion}
                questionNumber={currentIndex + 1}
                onAnswer={answer}
            />
        </div>
    );
}

export default Questionnaire;
