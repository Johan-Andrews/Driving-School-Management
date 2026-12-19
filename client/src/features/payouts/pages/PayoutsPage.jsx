import { useState } from 'react';
import { calculatePayout, setPayoutStatus } from '../api.js';

export default function PayoutsPage() {
  const [instructorId, setInstructorId] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [payout, setPayout] = useState(null);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    try {
      setPayout(await calculatePayout({ instructorId: Number(instructorId), periodStart, periodEnd }));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>Instructor payouts</h1>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={submit}>
        <label>Instructor ID<input value={instructorId} onChange={(event) => setInstructorId(event.target.value)} /></label>
        <label>Period start<input type="date" value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} /></label>
        <label>Period end<input type="date" value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} /></label>
        <button type="submit">Calculate</button>
      </form>
      {payout && (
        <section>
          <p>{payout.total_minutes} minutes, Rs {(payout.net_paise / 100).toFixed(2)}, {payout.status}</p>
          {payout.status === 'draft' && <button type="button" onClick={async () => setPayout(await setPayoutStatus(payout.id, 'approved'))}>Approve</button>}
          {payout.status === 'approved' && <button type="button" onClick={async () => setPayout(await setPayoutStatus(payout.id, 'paid'))}>Mark paid</button>}
        </section>
      )}
    </main>
  );
}
