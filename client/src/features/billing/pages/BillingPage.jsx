import { useEffect, useMemo, useState } from 'react';
import { Plus, Printer, ReceiptIndianRupee, Search } from 'lucide-react';
import {
  addInvoiceFee,
  createEnrollmentInvoice,
  getInvoice,
  listInvoices,
  listOverdueInvoices,
  recordPayment as recordInvoicePayment,
} from '../api.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  LoadingSpinner,
  PageHeader,
  inputClass,
} from '../../../shared/ui/index.jsx';
import { formatRupees, formatShortDate } from '../../../shared/utils/format.js';

const STATUS_COLOR = {
  draft: 'slate',
  issued: 'indigo',
  partially_paid: 'amber',
  paid: 'emerald',
  void: 'red',
};

function rupeesToPaise(value) {
  const rupees = Number(value);
  return Number.isFinite(rupees) ? Math.round(rupees * 100) : 0;
}

export default function BillingPage() {
  const [invoices, setInvoices] = useState([]);
  const [overdue, setOverdue] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [invoice, setInvoice] = useState(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [enrollmentId, setEnrollmentId] = useState('');
  const [paymentRupees, setPaymentRupees] = useState('');
  const [feeRupees, setFeeRupees] = useState('');
  const [feeType, setFeeType] = useState('government_fee');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [paymentAlert, setPaymentAlert] = useState('');

  async function loadData(selectedInvoiceId) {
    setLoading(true);
    setError('');
    try {
      const [invoiceRows, overdueRows] = await Promise.all([listInvoices(), listOverdueInvoices()]);
      setInvoices(invoiceRows);
      setOverdue(overdueRows);
      const nextId = selectedInvoiceId || invoiceRows[0]?.id || null;
      if (nextId) {
        setSelectedId(nextId);
        setInvoice(await getInvoice(nextId));
      } else {
        setSelectedId(null);
        setInvoice(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const visibleInvoices = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return invoices.filter((row) => {
      const matchesStatus = !statusFilter || row.status === statusFilter;
      const matchesQuery =
        !normalized ||
        row.invoice_no?.toLowerCase().includes(normalized) ||
        row.learner_name?.toLowerCase().includes(normalized) ||
        row.learner_phone?.includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [invoices, query, statusFilter]);

  const totalBilled = invoices.reduce((sum, row) => sum + Number(row.total_paise || 0), 0);
  const totalOutstanding = invoices.reduce((sum, row) => sum + Number(row.balance_paise || 0), 0);

  async function selectInvoice(id) {
    setSelectedId(id);
    setError('');
    try {
      setInvoice(await getInvoice(id));
    } catch (err) {
      setError(err.message);
    }
  }

  async function createInvoice(event) {
    event.preventDefault();
    if (!enrollmentId) return;
    setSaving(true);
    setError('');
    try {
      const created = await createEnrollmentInvoice(enrollmentId);
      await loadData(created.id);
      setEnrollmentId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function addFee(event) {
    event.preventDefault();
    if (!invoice) return;
    setSaving(true);
    setError('');
    try {
      await addInvoiceFee(invoice.id, {
        itemType: feeType,
        description: feeType === 'government_fee' ? 'Government licence fee' : 'Licence documentation service',
        amountPaise: rupeesToPaise(feeRupees),
      });
      await loadData(invoice.id);
      setFeeRupees('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function recordPayment(event) {
    event.preventDefault();
    if (!invoice) return;
    const balance = Number(invoice.balance?.balance_paise ?? invoice.total_paise);
    if (balance <= 0) {
      const message = 'This invoice is already paid. No additional payment is required.';
      setError(message);
      setPaymentAlert(message);
      return;
    }
    const payingPaise = rupeesToPaise(paymentRupees);
    if (payingPaise > balance) {
      const message = 'PAYING AMOUNT IS GREATER THAN BALANCE';
      setError(message);
      setPaymentAlert(message);
      return;
    }
    setSaving(true);
    setError('');
    setPaymentAlert('');
    try {
      await recordInvoicePayment(invoice.id, { amountPaise: payingPaise, method: 'upi' });
      await loadData(invoice.id);
      setPaymentRupees('');
    } catch (err) {
      setError(err.message);
      setPaymentAlert(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="Billing"
        subtitle="Invoices, government fees, payments and outstanding balances."
        actions={(
          <Button variant="outline" onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> Print selected
          </Button>
        )}
      />

      <ErrorBanner error={error} />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Card>
          <p className="text-xs font-semibold uppercase text-[#666666]">Invoices</p>
          <p className="mt-1 text-2xl font-extrabold text-[#171717]">{invoices.length}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-[#666666]">Total billed</p>
          <p className="mt-1 text-2xl font-extrabold text-[#171717]">{formatRupees(totalBilled)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold uppercase text-[#666666]">Outstanding</p>
          <p className="mt-1 text-2xl font-extrabold text-[#C81035]">{formatRupees(totalOutstanding)}</p>
        </Card>
      </div>

      <Card className="mb-5">
        <form onSubmit={createInvoice} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="sm:w-72">
            <Field label="Create from enrollment" required>
              <input
                type="number"
                min="1"
                required
                value={enrollmentId}
                onChange={(event) => setEnrollmentId(event.target.value)}
                placeholder="Enrollment ID"
                className={inputClass}
              />
            </Field>
          </div>
          <Button type="submit" disabled={saving || !enrollmentId}>
            <Plus className="h-4 w-4" /> Create invoice
          </Button>
        </form>
      </Card>

      {loading ? (
        <LoadingSpinner label="Loading billing records..." />
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.75fr)]">
          <Card className="overflow-x-auto p-0 sm:p-0">
            <div className="grid gap-3 border-b border-[#F2E9E5] p-4 sm:grid-cols-[minmax(180px,1fr)_180px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#999999]" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search invoice or learner"
                  className={`${inputClass} pl-9`}
                />
              </div>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={inputClass}>
                <option value="">All statuses</option>
                <option value="issued">Issued</option>
                <option value="partially_paid">Partially paid</option>
                <option value="paid">Paid</option>
                <option value="void">Void</option>
              </select>
            </div>

            {visibleInvoices.length === 0 ? (
              <EmptyState title="No invoices found" description="Create an invoice from an enrollment ID above." />
            ) : (
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase text-[#666666]">
                  <tr>
                    <th className="px-4 py-3">Invoice</th>
                    <th className="px-4 py-3">Learner</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3">Balance</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5ECE8]">
                  {visibleInvoices.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => selectInvoice(row.id)}
                      className={`cursor-pointer transition ${selectedId === row.id ? 'bg-[#FDE8EC]/60' : 'hover:bg-[#FFFDFC]'}`}
                    >
                      <td className="px-4 py-3 font-semibold text-[#171717]">{row.invoice_no}</td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-[#171717]">{row.learner_name}</div>
                        <div className="text-xs text-[#666666]">{row.learner_phone}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-[#666666]">{formatShortDate(row.issued_on)}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium">{formatRupees(row.total_paise)}</td>
                      <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#C81035]">{formatRupees(row.balance_paise)}</td>
                      <td className="px-4 py-3">
                        <Badge color={STATUS_COLOR[row.status] || 'slate'} className="capitalize">
                          {row.status.replace('_', ' ')}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          <aside className="space-y-4">
            {invoice ? (
              <>
                <Card>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <ReceiptIndianRupee className="h-5 w-5 text-[#C81035]" />
                        <h2 className="font-extrabold text-[#171717]">{invoice.invoice_no}</h2>
                      </div>
                      <p className="mt-1 text-sm text-[#666666]">Issued {formatShortDate(invoice.issued_on)}</p>
                    </div>
                    <Badge color={STATUS_COLOR[invoice.status] || 'slate'} className="capitalize">
                      {invoice.status.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="mt-5 grid grid-cols-2 gap-3 border-y border-[#F2E9E5] py-4">
                    <div>
                      <p className="text-xs text-[#666666]">Total</p>
                      <p className="mt-1 font-extrabold">{formatRupees(invoice.total_paise)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#666666]">Balance</p>
                      <p className="mt-1 font-extrabold text-[#C81035]">{formatRupees(invoice.balance?.balance_paise ?? invoice.total_paise)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#666666]">GST</p>
                      <p className="mt-1 font-semibold">{formatRupees(invoice.gst_total_paise)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-[#666666]">Government fees</p>
                      <p className="mt-1 font-semibold">{formatRupees(invoice.government_fees_total_paise)}</p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2">
                    {invoice.items?.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="text-[#666666]">{item.description}</span>
                        <span className="font-semibold">{formatRupees(item.line_total_paise)}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card>
                  <h3 className="text-sm font-bold text-[#171717]">Record UPI payment</h3>
                  <form onSubmit={recordPayment} className="mt-3 flex gap-2">
                    <Field label="Amount (₹)"><input type="number" min="1" step="0.01" required disabled={Number(invoice.balance?.balance_paise ?? invoice.total_paise) <= 0} value={paymentRupees} onChange={(event) => { setPaymentRupees(event.target.value); setPaymentAlert(''); }} className={inputClass} /></Field>
                    <div className="flex items-end"><Button type="submit" disabled={saving || Number(invoice.balance?.balance_paise ?? invoice.total_paise) <= 0}>Record</Button></div>
                  </form>
                  {(paymentAlert || (rupeesToPaise(paymentRupees) > Number(invoice.balance?.balance_paise ?? invoice.total_paise))) && (
                    <div role="alert" className="mt-3 rounded-xl border border-[#F3C5CE] bg-[#FDE8EC] px-3 py-2.5 text-sm font-semibold text-[#A30C2A]">
                      {paymentAlert || 'PAYING AMOUNT IS GREATER THAN BALANCE'}
                    </div>
                  )}
                </Card>

                <Card>
                  <h3 className="text-sm font-bold text-[#171717]">Add invoice fee</h3>
                  <form onSubmit={addFee} className="mt-3 space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <Button type="button" size="sm" variant={feeType === 'government_fee' ? 'primary' : 'secondary'} onClick={() => setFeeType('government_fee')}>Government</Button>
                      <Button type="button" size="sm" variant={feeType === 'licence_service_fee' ? 'primary' : 'secondary'} onClick={() => setFeeType('licence_service_fee')}>Licence service</Button>
                    </div>
                    <Field label="Amount (₹)"><input type="number" min="1" step="0.01" required value={feeRupees} onChange={(event) => setFeeRupees(event.target.value)} className={inputClass} /></Field>
                    <Button type="submit" variant="secondary" disabled={saving}>Add fee</Button>
                  </form>
                </Card>

                {overdue.length > 0 && (
                  <Card>
                    <p className="text-xs font-semibold uppercase text-[#666666]">Overdue invoices</p>
                    <p className="mt-2 text-sm font-bold text-[#C81035]">{overdue.length} invoice(s) need follow-up</p>
                  </Card>
                )}
              </>
            ) : (
              <EmptyState title="Select an invoice" description="Choose an invoice from the list to view its balance and actions." />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
