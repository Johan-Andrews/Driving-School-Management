import { useEffect, useState } from 'react';
import { addInvoiceFee, createEnrollmentInvoice, getInvoice, listOverdueInvoices, recordPayment } from '../api.js';

export default function BillingPage() {
  const [enrollmentId, setEnrollmentId] = useState('');
  const [invoice, setInvoice] = useState(null);
  const [amount, setAmount] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [overdue, setOverdue] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    listOverdueInvoices().then(setOverdue).catch((err) => setError(err.message));
  }, []);

  async function createInvoice(event) {
    event.preventDefault();
    try {
      const created = await createEnrollmentInvoice(enrollmentId);
      setInvoice(await getInvoice(created.id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function addGovernmentFee(event) {
    event.preventDefault();
    try {
      await addInvoiceFee(invoice.id, { itemType: 'government_fee', description: 'Government licence fee', amountPaise: Number(feeAmount) });
      setInvoice(await getInvoice(invoice.id));
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  async function pay(event) {
    event.preventDefault();
    try {
      await recordPayment(invoice.id, { amountPaise: Number(amount), method: 'upi' });
      setInvoice(await getInvoice(invoice.id));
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
          <p>Government fees: Rs {(invoice.government_fees_total_paise / 100).toFixed(2)}</p>
          <form onSubmit={addGovernmentFee}>
            <label>Government fee in paise<input value={feeAmount} onChange={(event) => setFeeAmount(event.target.value)} /></label>
            <button type="submit">Add government fee</button>
          </form>
          <form onSubmit={pay}>
            <label>Amount in paise<input value={amount} onChange={(event) => setAmount(event.target.value)} /></label>
            <button type="submit">Record UPI payment</button>
          </form>
          <button type="button" onClick={() => window.print()}>Print invoice</button>
        </section>
      )}
      {overdue.length > 0 && (
        <section>
          <h2>Overdue invoices</h2>
          {overdue.map((item) => (
            <p key={item.invoice_id}>#{item.invoice_no}: Rs {(item.balance_paise / 100).toFixed(2)}</p>
          ))}
        </section>
      )}
    </main>
  );
}
