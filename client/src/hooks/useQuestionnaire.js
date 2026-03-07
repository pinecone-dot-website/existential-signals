import { useReducer, useMemo } from "react";

// Build the question flow based on answers
// If a question has variants, show variants[answerIndex] after the parent is answered
function buildQuestionFlow(fields, answers) {
    const flow = [];

    for (const field of fields) {
        // Add the main question
        flow.push(field);

        // If this question has variants and has been answered, add the appropriate variant
        if (field.variants && answers[field.id] !== undefined) {
            const variantIndex = answers[field.id];
            const variant = field.variants[variantIndex];
            if (variant) {
                flow.push(variant);
            }
        } else if (field.variants && answers[field.id] === undefined) {
            // Question has variants but not answered yet - add placeholder for the variant
            flow.push(null);
        }
    }

    return flow;
}

// Count total questions the user will see (main questions + one variant per branching question)
function getTotalQuestions(fields) {
    let count = 0;
    for (const field of fields) {
        count++; // Count the main question
        if (field.variants) {
            count++; // Count one variant (user sees exactly one)
        }
    }
    return count;
}

const initialState = {
    currentIndex: 0,
    answers: {},
    isComplete: false,
};

function reducer(state, action) {
    switch (action.type) {
        case "ANSWER": {
            const newAnswers = {
                ...state.answers,
                [action.questionId]: action.choiceIndex,
            };
            return {
                ...state,
                answers: newAnswers,
                currentIndex: state.currentIndex + 1,
            };
        }
        case "COMPLETE":
            return {
                ...state,
                isComplete: true,
            };
        default:
            return state;
    }
}

export function useQuestionnaire(fields) {
    const [state, dispatch] = useReducer(reducer, initialState);

    const questionFlow = useMemo(() => {
        if (!fields || fields.length === 0) return [];
        return buildQuestionFlow(fields, state.answers);
    }, [fields, state.answers]);

    const currentQuestion = questionFlow[state.currentIndex] || null;
    const totalQuestions = useMemo(() => {
        if (!fields || fields.length === 0) return 0;
        return getTotalQuestions(fields);
    }, [fields]);
    const progress = Math.min((state.currentIndex / totalQuestions) * 100, 100);

    const answer = (questionId, choiceIndex) => {
        dispatch({ type: "ANSWER", questionId, choiceIndex });

        // Check if this was the last question
        if (state.currentIndex + 1 >= questionFlow.length) {
            // Need to rebuild flow with new answer to check
            const newAnswers = { ...state.answers, [questionId]: choiceIndex };
            const newFlow = buildQuestionFlow(fields, newAnswers);
            if (state.currentIndex + 1 >= newFlow.length) {
                dispatch({ type: "COMPLETE" });
            }
        }
    };

    return {
        currentQuestion,
        currentIndex: state.currentIndex,
        totalQuestions,
        progress,
        answers: state.answers,
        isComplete: state.isComplete,
        answer,
    };
}
