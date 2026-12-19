import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, IndianRupee, Users } from 'lucide-react';
import {
  calculatePayout,
  listPayRates,
  setPayoutStatus,
  upsertPayRate,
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

function monthBounds() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  const toDate = (date) => date.toISOString().slice(0, 10);
  return { start: toDate(start), end: toDate(end) };
}

const STATUS_COLOR = {
  draft: 'slate',
  approved: 'amber',
  paid: 'emerald',
};

export default function PayoutsPage() {
  const bounds = useMemo(monthBounds, []);
  const [instructorId, setInstructorId] = useState('');
  const [periodStart, setPeriodStart] = useState(bounds.start);
  const [periodEnd, setPeriodEnd] = useState(bounds.end);
  const [payout, setPayout] = useState(null);
  const [rates, setRates] = useState([]);
  const [rateRupees, setRateRupees] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(bounds.start);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    listPayRates()
      .then(setRates)
      .catch((err) => setError(err.message));
  }, []);

  async function loadRates(id) {
    if (!id) {
      setRates(await listPayRates());
      return;
    }
    setRates(await listPayRates(id));
  }

  async function submit(event) {
    event.preventDefault();
    if (!instructorId) return;
    setLoading(true);
    setError('');
    try {
      const calculated = await calculatePayout({
        instructorId: Number(instructorId),
        periodStart,
        periodEnd,
      });
      setPayout(calculated);
      await loadRates(instructorId);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function saveRate(event) {
    event.preventDefault();
    if (!instructorId) return;
    setSaving(true);
    setError('');
    try {
      await upsertPayRate({
        instructorId: Number(instructorId),
        ratePerHourPaise: Math.round(Number(rateRupees) * 100),
        effectiveFrom,
      });
      setRateRupees('');
      await loadRates(instructorId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus(status) {
    if (!payout) return;
    setSaving(true);
    setError('');
    try {
      setPayout(await setPayoutStatus(payout.id, status));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const lessonLines = payout?.lines || [];
  const hours = (Number(payout?.total_minutes || 0) / 60).toFixed(1);

  return (
    <div>
      <PageHeader
        title="Instructor payouts"
        subtitle="Calculate completed lesson earnings, approve payouts and mark them paid."
      />

      <ErrorBanner error={error} />

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card>
            <div className="mb-4 flex items-center gap-2">
              <div className="rounded-full bg-[#FCE6DC] p-2 text-[#C81035]"><CalendarDays className="h-4 w-4" /></div>
              <h2 className="font-extrabold text-[#171717]">Payout period</h2>
            </div>

            <form onSubmit={submit} className="space-y-3.5">
              <Field label="Instructor ID" required>
                <input
                  type="number"
                  min="1"
                  required
                  value={instructorId}
                  onChange={(event) => {
                    setInstructorId(event.target.value);
                    setPayout(null);
                  }}
                  placeholder="e.g. 2"
                  className={inputClass}
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="From" required>
                  <input type="date" required value={periodStart} onChange={(event) => setPeriodStart(event.target.value)} className={inputClass} />
                </Field>
                <Field label="To" required>
                  <input type="date" required value={periodEnd} onChange={(event) => setPeriodEnd(event.target.value)} className={inputClass} />
                </Field>
              </div>
              <Button type="submit" className="w-full" disabled={loading || !instructorId}>
                {loading ? 'Calculating...' : 'Calculate payout'}
              </Button>
            </form>
          </Card>

          <Card>
            <div className="mb-4 flex items-center gap-2">
              <div className="rounded-full bg-[#E9F7EF] p-2 text-[#1D6F42]"><IndianRupee className="h-4 w-4" /></div>
              <h2 className="font-extrabold text-[#171717]">Effective pay rate</h2>
            </div>

            <form onSubmit={saveRate} className="space-y-3.5">
              <Field label="Hourly rate (₹)">
                <input type="number" min="0" step="0.01" required value={rateRupees} onChange={(event) => setRateRupees(event.target.value)} placeholder="500.00" className={inputClass} />
              </Field>
              <Field label="Effective from">
                <input type="date" required value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} className={inputClass} />
              </Field>
              <Button type="submit" variant="secondary" className="w-full" disabled={saving || !instructorId}>Save pay rate</Button>
            </form>

            {rates.length > 0 && (
              <div className="mt-4 border-t border-[#F2E9E5] pt-3">
                <p className="mb-2 text-xs font-semibold uppercase text-[#666666]">Pay-rate history</p>
                <div className="space-y-2">
                  {rates.slice(0, 4).map((rate) => (
                    <div key={rate.id} className="flex items-center justify-between rounded-xl bg-[#FFFDFC] px-3 py-2 text-sm">
                      <span className="text-[#666666]">From {formatShortDate(rate.effective_from)}</span>
                      <span className="font-bold">{formatRupees(rate.rate_per_hour_paise)} / hr</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>

        <div className="min-w-0">
          {!payout ? (
            <EmptyState
              title="Calculate an instructor payout"
              description="Choose an instructor and a date range to include completed lessons not paid before."
            />
          ) : (
            <div className="space-y-5">
              <Card>
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-extrabold text-[#171717]">Payout #{payout.id}</h2>
                      <Badge color={STATUS_COLOR[payout.status] || 'slate'} className="capitalize">{payout.status}</Badge>
                    </div>
                    <p className="mt-1 text-sm text-[#666666]">
                      {formatShortDate(payout.period_start)} – {formatShortDate(payout.period_end)}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    {payout.status === 'draft' && (
                      <Button disabled={saving} onClick={() => changeStatus('approved')}>
                        <CheckCircle2 className="h-4 w-4" /> Approve payout
                      </Button>
                    )}
                    {payout.status === 'approved' && (
                      <Button disabled={saving} onClick={() => changeStatus('paid')}>
                        <IndianRupee className="h-4 w-4" /> Mark paid
                      </Button>
                    )}
                    {payout.status === 'paid' && (
                      <Badge color="emerald">Paid on {formatShortDate(payout.paid_on)}</Badge>
                    )}
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 border-t border-[#F2E9E5] pt-5 sm:grid-cols-4">
                  <div className="rounded-2xl border border-[#F2E9E5] p-4">
                    <div className="flex items-center gap-2 text-[#666666]"><Clock3 className="h-4 w-4" /><span className="text-xs font-semibold uppercase">Hours</span></div>
                    <p className="mt-2 text-xl font-extrabold">{hours}</p>
                  </div>
                  <div className="rounded-2xl border border-[#F2E9E5] p-4">
                    <div className="flex items-center gap-2 text-[#666666]"><Users className="h-4 w-4" /><span className="text-xs font-semibold uppercase">Lessons</span></div>
                    <p className="mt-2 text-xl font-extrabold">{lessonLines.length}</p>
                  </div>
                  <div className="rounded-2xl border border-[#F2E9E5] p-4">
                    <p className="text-xs font-semibold uppercase text-[#666666]">Gross</p>
                    <p className="mt-2 text-xl font-extrabold">{formatRupees(payout.gross_paise)}</p>
                  </div>
                  <div className="rounded-2xl bg-[#171717] p-4 text-white">
                    <p className="text-xs font-semibold uppercase text-white/70">Net payout</p>
                    <p className="mt-2 text-xl font-extrabold">{formatRupees(payout.net_paise)}</p>
                  </div>
                </div>
              </Card>

              <Card className="overflow-x-auto p-0 sm:p-0">
                <div className="border-b border-[#F2E9E5] px-4 py-3">
                  <h3 className="font-bold text-[#171717]">Paid lesson lines</h3>
                  <p className="mt-0.5 text-xs text-[#666666]">Each completed lesson appears once in a payout.</p>
                </div>

                {lessonLines.length === 0 ? (
                  <EmptyState title="No newly payable lessons" description="This period may already be included or has no completed lessons." />
                ) : (
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead className="border-b border-[#F2E9E5] bg-[#FFFDFC] text-xs font-semibold uppercase text-[#666666]">
                      <tr>
                        <th className="px-4 py-3">Lesson</th>
                        <th className="px-4 py-3">Duration</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5ECE8]">
                      {lessonLines.map((line) => (
                        <tr key={line.lessonId} className="hover:bg-[#FFFDFC]">
                          <td className="px-4 py-3 font-semibold text-[#171717]">Lesson #{line.lessonId}</td>
                          <td className="px-4 py-3 text-[#666666]">{line.minutes} minutes</td>
                          <td className="px-4 py-3 text-right font-bold">{formatRupees(line.amountPaise)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
