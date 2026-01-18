function Welcome({ onStart }) {
  return (
    <div className="welcome">
      <img src="/header.webp" alt="Existential Questionnaire" className="welcome-header" />
      <h1>Existential Questionnaire</h1>
      <p>
        This questionnaire explores how you make meaning, navigate uncertainty,
        and relate to the big questions in life. Your answers will help generate
        a personalized reflection on your existential orientation.
      </p>
      <p>
        There are no right or wrong answers. Choose what resonates most with you
        in this moment.
      </p>
      <button onClick={onStart}>Begin</button>
    </div>
  );
}

export default Welcome;
