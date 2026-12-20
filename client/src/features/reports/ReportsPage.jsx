import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, IndianRupee, Share2, TrendingUp, Wallet } from 'lucide-react';
import { createReportShare, fetchReportShares, fetchReportSummary } from './api.js';
import { formatDateIST, formatRupees } from '../../shared/utils/format.js';
import {
  CountUpNumber,
  JitterSearchBar,
  JitterVerticalToolbar,
  MemberDMotionStyles,
  ScrollProgressBar,
  ScrollReveal,
  Tilt3DCard,
} from './motion.jsx';

export function ReportContent({ data, searchQuery = '' }) {
  const {
    kpis,
    incomeByCourse,
    collectionsDaily = [],
    outstanding,
    vehicleCosts = [],
    vehicleReliability,
    passRate,
    enquiryFunnel,
    instructorHours,
  } = data;
  const q = searchQuery.trim().toLowerCase();
  const matches = (...fields) =>
    !q || fields.some((f) => String(f ?? '').toLowerCase().includes(q));

  const filteredIncome = incomeByCourse.filter((r) => matches(r.course_name, r.item_type, r.month));
  const filteredOutstanding = outstanding.filter((o) => matches(o.full_name, o.phone));
  const filteredDaily = collectionsDaily.filter((d) => matches(d.day));
  const filteredReliability = vehicleReliability.filter((v) => matches(v.fleet_no));
  const filteredVehicleCosts = vehicleCosts.filter((vc) => matches(vc.fleet_no, vc.category));
  const filteredInstructorHours = instructorHours.filter((ih) => matches(ih.instructor_name, ih.month));
  const filteredFunnel = enquiryFunnel.filter((f) => matches(f.source, f.month));

  const maxIncome = Math.max(1, ...filteredIncome.map((r) => r.income_ex_gst_paise || 0));
  const maxDaily = Math.max(1, ...filteredDaily.map((r) => r.collected_paise || 0));

  return (
    <div className="space-y-6">
      {/* KPI Cards (3D Tilt + CountUp) */}
      <div className="grid gap-4 sm:grid-cols-3">
        <ScrollReveal delay={0}>
          <Tilt3DCard className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Total Billed</div>
                <div className="mt-1 text-2xl font-extrabold text-slate-900">
                  <CountUpNumber value={kpis.totalBilledPaise} format={formatRupees} />
                </div>
                <div className="mt-1 text-xs text-slate-500">{kpis.invoiceCount} active invoices</div>
              </div>
              <span className="md-float-slow flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <IndianRupee className="h-5 w-5" />
              </span>
            </div>
          </Tilt3DCard>
        </ScrollReveal>

        <ScrollReveal delay={90}>
          <Tilt3DCard className="rounded-2xl border border-emerald-100 bg-gradient-to-br from-white to-emerald-50/40 p-5 shadow-sm hover:shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Cash Collected</div>
                <div className="mt-1 text-2xl font-extrabold text-emerald-600">
                  <CountUpNumber value={kpis.totalCollectedPaise} format={formatRupees} />
                </div>
                <div className="mt-1 text-xs text-slate-500">Completed payments</div>
              </div>
              <span className="md-float-slow flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
                <TrendingUp className="h-5 w-5" />
              </span>
            </div>
          </Tilt3DCard>
        </ScrollReveal>

        <ScrollReveal delay={180}>
          <Tilt3DCard className="rounded-2xl border border-amber-100 bg-gradient-to-br from-white to-amber-50/40 p-5 shadow-sm hover:shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-400">Outstanding Dues</div>
                <div className="mt-1 text-2xl font-extrabold text-amber-600">
                  <CountUpNumber value={kpis.totalOutstandingPaise} format={formatRupees} />
                </div>
                <div className="mt-1 text-xs text-slate-500">{outstanding.length} learners with balance</div>
              </div>
              <span className="md-float-slow flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
                <Wallet className="h-5 w-5" />
              </span>
            </div>
          </Tilt3DCard>
        </ScrollReveal>
      </div>

      {/* Income by Course + Who Owes Money */}
      <div id="reports-financials" className="grid gap-6 lg:grid-cols-2">
        <ScrollReveal delay={80}>
          <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-lg">
            <h3 className="text-base font-bold text-slate-900">Income by Course (Ex-GST + GST)</h3>
            <div className="mt-3 space-y-3">
              {filteredIncome.length === 0 ? (
                <p className="text-xs text-slate-400">No matching courses.</p>
              ) : (
                filteredIncome.map((r, i) => {
                  const pct = Math.round(((r.income_ex_gst_paise || 0) / maxIncome) * 100);
                  return (
                    <div key={i} className="group rounded-lg p-1.5 text-xs transition hover:bg-indigo-50/50">
                      <div className="flex justify-between font-medium text-slate-700 transition group-hover:text-indigo-700">
                        <span>
                          {r.course_name || r.item_type} ({r.month})
                        </span>
                        <span>
                          {formatRupees(r.income_ex_gst_paise)} + {formatRupees(r.gst_collected_paise)} GST
                        </span>
                      </div>
                      <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="md-bar-grow md-shimmer-bar h-full rounded-full bg-gradient-to-r from-[#C81035] to-indigo-600 transition-all group-hover:brightness-110"
                          style={{ width: `${pct}%`, animationDelay: `${i * 70}ms` }}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal delay={160}>
          <div className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-amber-200 hover:shadow-lg">
            <h3 className="text-base font-bold text-slate-900">Who Owes Money</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b text-xs uppercase text-slate-400">
                  <tr>
                    <th className="py-2">Learner</th>
                    <th className="py-2">Phone</th>
                    <th className="py-2">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOutstanding.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-3 text-slate-400">
                        {q ? 'No matching learners with dues.' : 'All dues cleared!'}
                      </td>
                    </tr>
                  ) : (
                    filteredOutstanding.map((o) => (
                      <tr key={o.learner_id} className="transition hover:translate-x-0.5 hover:bg-amber-50/70">
                        <td className="py-2 font-medium">{o.full_name}</td>
                        <td className="py-2">{o.phone}</td>
                        <td className="py-2 font-semibold text-amber-700">
                          {formatRupees(o.outstanding_paise)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </ScrollReveal>
      </div>

      {/* Daily Collections Chart */}
      <ScrollReveal delay={100}>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-lg">
          <h3 className="text-base font-bold text-slate-900">Daily Cash Collections</h3>
          {filteredDaily.length === 0 ? (
            <p className="mt-2 text-sm text-slate-400">No payments recorded in this period.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {filteredDaily.slice(0, 14).map((d, idx) => {
                const pct = Math.round(((d.collected_paise || 0) / maxDaily) * 100);
                return (
                  <div
                    key={d.day}
                    className="group grid grid-cols-[90px_1fr_90px] items-center gap-3 rounded-lg px-2 py-1 text-xs transition hover:translate-x-1 hover:bg-emerald-50/60"
                  >
                    <span className="font-mono text-slate-600">{d.day}</span>
                    <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="md-bar-grow md-shimmer-bar h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300 group-hover:brightness-110"
                        style={{ width: `${pct}%`, animationDelay: `${idx * 45}ms` }}
                      />
                    </div>
                    <span className="text-right font-semibold text-slate-800">
                      {formatRupees(d.collected_paise)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* Fleet Running Costs & Reliability + Instructor Hours + Funnel */}
      <div id="reports-fleet" className="grid gap-6 lg:grid-cols-3">
        <ScrollReveal delay={0}>
          <Tilt3DCard maxTilt={5} className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Fleet Costs &amp; Reliability</h3>
            <div className="mt-3 space-y-2 text-sm">
              {filteredReliability.map((v) => (
                <div key={v.vehicle_id} className="flex items-center justify-between rounded-lg border-b border-slate-100 px-1 pb-2 transition hover:translate-x-1 hover:bg-slate-50">
                  <span className="font-medium">{v.fleet_no}</span>
                  <span className="text-xs text-slate-500">
                    {v.breakdowns_total} breakdowns • {formatRupees(v.repair_cost_total_paise)}
                  </span>
                </div>
              ))}
              {filteredVehicleCosts.slice(0, 5).map((vc, i) => (
                <div key={i} className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {vc.fleet_no} ({vc.category})
                  </span>
                  <span className="font-semibold">{formatRupees(vc.amount_paise)}</span>
                </div>
              ))}
            </div>
          </Tilt3DCard>
        </ScrollReveal>

        <ScrollReveal delay={90}>
          <Tilt3DCard maxTilt={5} className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Instructor Hours</h3>
            <div className="mt-3 space-y-2 text-sm">
              {filteredInstructorHours.length === 0 ? (
                <p className="text-slate-400">No matching instructor lessons.</p>
              ) : (
                filteredInstructorHours.map((ih, idx) => (
                  <div key={idx} className="flex items-center justify-between rounded-lg border-b border-slate-100 px-1 pb-2 transition hover:translate-x-1 hover:bg-indigo-50/40">
                    <span className="font-medium">{ih.instructor_name}</span>
                    <span className="text-xs font-semibold text-indigo-700">
                      {ih.hours} hrs ({ih.lessons} lessons)
                    </span>
                  </div>
                ))
              )}
            </div>
          </Tilt3DCard>
        </ScrollReveal>

        <ScrollReveal delay={180}>
          <Tilt3DCard maxTilt={5} className="h-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Enquiry Funnel &amp; Pass Rate</h3>
            <div className="mt-3 space-y-2 text-sm">
              {filteredFunnel.map((f, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border-b border-slate-100 px-1 pb-2 transition hover:translate-x-1 hover:bg-emerald-50/40">
                  <span className="capitalize">{f.source}</span>
                  <span className="font-semibold">
                    {f.converted}/{f.enquiries} ({f.conversion_pct}%)
                  </span>
                </div>
              ))}
              {passRate.map((p, i) => (
                <div key={i} className="flex items-center justify-between pt-1 text-emerald-700">
                  <span>DL 1st-Attempt Pass ({p.month})</span>
                  <span className="font-bold">{p.pass_rate_pct}%</span>
                </div>
              ))}
            </div>
          </Tilt3DCard>
        </ScrollReveal>
      </div>
    </div>
  );
}

export function ReportsPage() {
  const qc = useQueryClient();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [exportCode, setExportCode] = useState('income_by_course');
  const [copiedToken, setCopiedToken] = useState('');
  const searchRef = useRef(null);

  const { data, isLoading } = useQuery({
    queryKey: ['reports', 'summary', from, to],
    queryFn: () => fetchReportSummary({ from, to }),
  });

  const { data: shares = [] } = useQuery({
    queryKey: ['reports', 'shares'],
    queryFn: fetchReportShares,
  });

  const shareMut = useMutation({
    mutationFn: () => createReportShare({ reportCode: 'owner_summary', expiresInHours: 72, params: { from, to } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reports', 'shares'] }),
  });

  function copyLink(token) {
    const url = `${window.location.origin}/reports/shared/${token}`;
    navigator.clipboard?.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(''), 2000);
  }

  return (
    <div id="reports-top" className="md-animate-in space-y-6">
      <MemberDMotionStyles />
      <ScrollProgressBar />
      <JitterVerticalToolbar
        onTopClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onFinancialsClick={() => document.getElementById('reports-financials')?.scrollIntoView({ behavior: 'smooth' })}
        onSearchClick={() => searchRef.current?.focus()}
        onFleetClick={() => document.getElementById('reports-fleet')?.scrollIntoView({ behavior: 'smooth' })}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#F2E9E5] bg-gradient-to-r from-white via-[#FFFDFC] to-[#FCE6DC]/50 p-5 shadow-sm transition hover:shadow-md">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Owner Dashboard &amp; Reports</h1>
          <p className="text-sm text-slate-500">Live financial, fleet, instructor, and conversion metrics.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <JitterSearchBar
            inputRef={searchRef}
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search learners, courses, fleet..."
          />
          <select
            aria-label="CSV report type"
            value={exportCode}
            onChange={(e) => setExportCode(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition focus:border-[#C81035]"
          >
            <option value="income_by_course">Income by Course</option>
            <option value="outstanding">Outstanding Dues</option>
            <option value="collections_daily">Daily Collections</option>
            <option value="vehicle_costs">Vehicle Costs</option>
            <option value="pass_rate">First-Attempt Pass Rate</option>
            <option value="enquiry_funnel">Enquiry Funnel</option>
            <option value="instructor_hours">Instructor Hours</option>
          </select>
          <a
            href={`/api/v1/reports/export/${exportCode}`}
            className="md-btn-spring inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
          <button
            type="button"
            onClick={() => shareMut.mutate()}
            className="md-btn-spring inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#C81035] to-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:shadow-md"
          >
            <Share2 className="h-3.5 w-3.5" />
            Create 72h Share Link
          </button>
        </div>
      </div>

      {/* Date Filter & Presets */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'All Time', days: null },
            { label: 'Today', days: 0 },
            { label: 'This Week', days: 7 },
            { label: 'This Month', days: 30 },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                if (preset.days === null) {
                  setFrom('');
                  setTo('');
                } else {
                  const end = new Date().toISOString().slice(0, 10);
                  const start = new Date(Date.now() - preset.days * 86400 * 1000).toISOString().slice(0, 10);
                  setFrom(start);
                  setTo(end);
                }
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">From</label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600">To</label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        {(from || to) && (
          <button
            type="button"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Clear filter
          </button>
        )}
      </div>

      {isLoading || !data ? (
        <div className="text-sm text-slate-500">Loading reports...</div>
      ) : (
        <ReportContent data={data} searchQuery={searchQuery} />
      )}

      {/* Share Links */}
      {shares.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-slate-900">Active Shareable Report Links</h3>
          <div className="mt-3 space-y-2">
            {shares.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs">
                <span className="font-mono text-slate-700">/reports/shared/{s.token}</span>
                <div className="flex items-center gap-3">
                  <span className="text-slate-500">Expires {formatDateIST(s.expires_at)}</span>
                  <button
                    type="button"
                    onClick={() => copyLink(s.token)}
                    className="inline-flex items-center gap-1 rounded bg-white px-2 py-1 font-semibold text-indigo-600 shadow-sm hover:bg-indigo-50"
                  >
                    <Copy className="h-3 w-3" />
                    {copiedToken === s.token ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
