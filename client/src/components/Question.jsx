import ChoiceButton from "./ChoiceButton.jsx";

function Question({ question, questionNumber, onAnswer }) {
    // Extract just the question text without the Q# prefix if present
    const title = question.title;

    return (
        <div className="question" key={question.id}>
            <h2 className="question-title">
                <span className="question-number">Question {questionNumber}</span>
                {title}
            </h2>
            <div className="choices">
                {question.choices.map((choice, index) => (
                    <ChoiceButton
                        key={index}
                        label={choice}
                        index={index}
                        onClick={() => onAnswer(question.id, index)}
                    />
                ))}
            </div>
        </div>
    );
}

export default Question;
