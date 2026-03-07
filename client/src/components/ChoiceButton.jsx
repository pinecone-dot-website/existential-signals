const KEYS = ["A", "B", "C", "D", "E"];

function ChoiceButton({ label, index, onClick }) {
    return (
        <button className="choice-button" onClick={onClick}>
            <span className="choice-key">{KEYS[index]}</span>
            {label}
        </button>
    );
}

export default ChoiceButton;
