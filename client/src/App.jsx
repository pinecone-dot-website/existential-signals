import { useState } from 'react';
import Welcome from './pages/Welcome.jsx';
import Questionnaire from './pages/Questionnaire.jsx';
import Submitted from './pages/Submitted.jsx';

function App() {
  const [page, setPage] = useState('welcome');
  const [token, setToken] = useState(null);

  const handleStart = () => {
    setPage('questionnaire');
  };

  const handleComplete = (resultToken) => {
    setToken(resultToken);
    setPage('submitted');
  };

  return (
    <div className="app">
      {page === 'welcome' && <Welcome onStart={handleStart} />}
      {page === 'questionnaire' && <Questionnaire onComplete={handleComplete} />}
      {page === 'submitted' && <Submitted token={token} />}
    </div>
  );
}

export default App;
