import { useState, useEffect } from 'react';

function Submitted({ token }) {
  const [ready, setReady] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 120; // 10 minutes at 5s intervals

    const checkStatus = async () => {
      try {
        const res = await fetch(`/api/results/${token}/status`);
        if (!res.ok) throw new Error('Status check failed');
        const data = await res.json();

        if (!cancelled) {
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

  return (
    <div className="submitted">
      <h2>Thank You</h2>
      {checking && !ready && (
        <>
          <div className="spinner" />
          <p>
            Your responses are being analyzed. This typically takes a minute or two.
            We're generating a personalized reflection and illustration just for you.
          </p>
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
          Results are taking longer than expected. Please check back at{' '}
          <a href={resultsUrl} style={{ color: '#6a6aaa' }}>
            this link
          </a>{' '}
          later.
        </p>
      )}
    </div>
  );
}

export default Submitted;
