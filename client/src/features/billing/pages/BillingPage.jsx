import { useState } from 'react';
import { createEnrollmentInvoice, recordPayment } from '../api.js';

export default function BillingPage() {
  const [enrollmentId, setEnrollmentId] = useState('');
  const [invoice, setInvoice] = useState(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');

  async function createInvoice(event) {
    event.preventDefault();
    try {
      setInvoice(await createEnrollmentInvoice(enrollmentId));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function pay(event) {
    event.preventDefault();
    try {
      await recordPayment(invoice.id, { amountPaise: Number(amount), method: 'upi' });
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main>
      <h1>Billing</h1>
      {error && <p role="alert">{error}</p>}
      <form onSubmit={createInvoice}>
        <label>Enrollment ID<input value={enrollmentId} onChange={(event) => setEnrollmentId(event.target.value)} /></label>
        <button type="submit">Create invoice</button>
      </form>
      {invoice && (
        <section>
          <p>{invoice.invoice_no}: Rs {(invoice.total_paise / 100).toFixed(2)}</p>
          <form onSubmit={pay}>
            <label>Amount in paise<input value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
            <button type="submit">Record UPI payment</button>
          </form>
        </section>
      )}
    </main>
  );
}
