import { useReducer, useMemo } from 'react';

// Question IDs for branching
const Q1_ID = 'P64u05X9jhYR';
const Q2_VARIANTS = ['aAu6Fu6IgauY', 'DG35wN5mdU3O', 'p58cZgTPTE04', 'LLhR6F60NnGQ', 'NTiTlujckqGt'];
const Q7_ID = 'ht7n0Ajq7PUj';
const Q7_FOLLOWUPS = ['rRNcemwRGuLh', '1jrXqjjXomFt', 'P81yRw7xP3Rh', '9jgrinGqq3Z2', '99ESQucrc0vQ'];

// Build the question flow based on answers
function buildQuestionFlow(fields, answers) {
  const fieldMap = new Map(fields.map(f => [f.id, f]));
  const flow = [];

  // Get field by ID helper
  const getField = (id) => fieldMap.get(id);

  // Q1 - always first
  const q1 = getField(Q1_ID);
  if (q1) flow.push(q1);

  // Q2 variant - based on Q1 answer
  const q1Answer = answers[Q1_ID];
  if (q1Answer !== undefined) {
    const q2Id = Q2_VARIANTS[q1Answer];
    const q2 = getField(q2Id);
    if (q2) flow.push(q2);
  } else {
    // Q1 not answered yet, show placeholder
    flow.push(null);
  }

  // Q3-Q6 (IDs from the data)
  const linearQuestions1 = ['sKnd5cIsBCm9', 'xXmCUTpSva2x', 'npQOhJjeqpGY', 'zMMfIymHL9Ef'];
  for (const id of linearQuestions1) {
    const q = getField(id);
    if (q) flow.push(q);
  }

  // Q7 - always
  const q7 = getField(Q7_ID);
  if (q7) flow.push(q7);

  // Q7 follow-up - based on Q7 answer
  const q7Answer = answers[Q7_ID];
  if (q7Answer !== undefined) {
    const q7FollowupId = Q7_FOLLOWUPS[q7Answer];
    const q7Followup = getField(q7FollowupId);
    if (q7Followup) flow.push(q7Followup);
  } else {
    // Q7 not answered yet, show placeholder
    flow.push(null);
  }

  // Q8-Q20 (IDs from the data)
  const linearQuestions2 = [
    'nbfyyzLkcbLN', 'Jy0nb7vu8E62', 'TbUMhFUVNcFx', 'oNnpyqSKvSkF',
    '7OEKnEVm15yz', 'Kx9mRt4wLp2Q', 'Yw3nHj8vBc5F', 'Qm7pZk2xNs9D',
    'Vt6rWe1yMa4G', 'Uf5sXd0zLb3H', 'Jn4qYc9wKe2I', 'Rh8tVb7uPf1J', 'Og2wAm6nSd0K'
  ];
  for (const id of linearQuestions2) {
    const q = getField(id);
    if (q) flow.push(q);
  }

  return flow.filter(Boolean);
}

// Count total questions (excluding branch variants the user won't see)
function getTotalQuestions() {
  // Q1 + one Q2 variant + Q3-Q6 (4) + Q7 + one Q7 followup + Q8-Q20 (13) = 21
  return 21;
}

const initialState = {
  currentIndex: 0,
  answers: {},
  isComplete: false,
};

function reducer(state, action) {
  switch (action.type) {
    case 'ANSWER': {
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
    case 'COMPLETE':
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
  const totalQuestions = getTotalQuestions();
  const progress = Math.min((state.currentIndex / totalQuestions) * 100, 100);

  const answer = (questionId, choiceIndex) => {
    dispatch({ type: 'ANSWER', questionId, choiceIndex });

    // Check if this was the last question
    if (state.currentIndex + 1 >= questionFlow.length) {
      // Need to rebuild flow with new answer to check
      const newAnswers = { ...state.answers, [questionId]: choiceIndex };
      const newFlow = buildQuestionFlow(fields, newAnswers);
      if (state.currentIndex + 1 >= newFlow.length) {
        dispatch({ type: 'COMPLETE' });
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
