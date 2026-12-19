import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Car,
  ClipboardCheck,
  Clock,
  FileCheck2,
  IdCard,
  IndianRupee,
  PhoneIncoming,
  Settings,
  UserCog,
  Users,
} from 'lucide-react';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import { fetchDashboard } from './api.js';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  PageHeader,
} from '../../shared/ui/index.jsx';
import { formatDateIST, formatRupees, formatShortDate } from '../../shared/utils/format.js';

const WEEKDAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function StatCard({ label, value, hint, icon: Icon, accent = 'crimson', to }) {
  const iconBg = {
    crimson: 'bg-[#FDE8EC] text-[#C81035]',
    peach: 'bg-[#FCE6DC] text-[#A30C2A]',
    emerald: 'bg-[#E9F7EF] text-[#1D6F42]',
    neutral: 'bg-[#F3EFED] text-[#171717]',
  };

  const content = (
    <Card className="h-full border-l-4 border-l-[#C81035] transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#666666]">{label}</div>
          <div className="mt-1.5 text-2xl font-extrabold text-[#171717]">{value}</div>
          {hint && <div className="mt-1 text-xs text-[#666666]">{hint}</div>}
        </div>
        {Icon && (
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${iconBg[accent] || iconBg.crimson}`}>
            <Icon className="h-5 w-5" />
          </span>
        )}
      </div>
    </Card>
  );

  return to ? <Link to={to} className="block h-full">{content}</Link> : content;
}

function QuickLink({ to, icon: Icon, label, description }) {
  return (
    <Link
      to={to}
      className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3.5 edrive-card-shadow transition hover:-translate-y-0.5 hover:ring-1 hover:ring-[#C81035]/30"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#FCE6DC] text-[#C81035]">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <div className="text-sm font-bold text-[#171717]">{label}</div>
          {description && <div className="text-xs text-[#666666]">{description}</div>}
        </div>
      </div>
      <ArrowRight className="h-4 w-4 shrink-0 text-[#C81035]" />
    </Link>
  );
}

function OwnerDashboard({ user, data }) {
  const { counts, usersByRole = [], upcomingDlTests = [], licenceAlerts = [], recentAudit = [] } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user.fullName}`}
        subtitle="Owner overview across learners, enquiries, licences, collections, and school settings."
        actions={
          <Link to="/settings">
            <Button variant="secondary" size="sm">
              <Settings className="h-4 w-4" /> School Settings
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Collections (Month)"
          value={formatRupees(counts.collections_month_paise)}
          hint={`Outstanding: ${formatRupees(counts.outstanding_paise)}`}
          icon={IndianRupee}
          accent="emerald"
          to="/reports"
        />
        <StatCard
          label="Active Learners"
          value={counts.active_learners}
          hint={`${counts.prospects} prospects • ${counts.active_enrollments} active enrollments`}
          icon={Users}
          accent="crimson"
          to="/learners"
        />
        <StatCard
          label="Open Enquiries"
          value={counts.open_enquiries}
          hint={`${counts.follow_ups_due} follow-ups due`}
          icon={PhoneIncoming}
          accent="peach"
          to="/enquiries"
        />
        <StatCard
          label="Licence Alerts"
          value={counts.licence_alerts}
          hint={`${counts.pending_docs} unverified docs`}
          icon={AlertTriangle}
          accent={counts.licence_alerts > 0 ? 'peach' : 'emerald'}
          to="/licence"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <QuickLink to="/users" icon={UserCog} label="Manage Users" description={`${counts.active_users} active accounts`} />
        <QuickLink to="/instructors" icon={Car} label="Instructors" description="Details & add instructor" />
        <QuickLink to="/learners" icon={Users} label="Learners" description="Profiles, docs & history" />
        <QuickLink to="/licence" icon={IdCard} label="Licence & RTO" description="Pipeline board & alerts" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Licence Alerts</h2>
            <Link to="/licence" className="text-xs font-semibold text-[#C81035] hover:underline">
              Open board
            </Link>
          </div>
          {licenceAlerts.length === 0 ? (
            <p className="text-sm text-[#666666]">No urgent licence alerts.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {licenceAlerts.map((al) => (
                <li key={al.application_id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <Link to={`/learners/${al.learner_id}`} className="font-semibold text-[#171717] hover:text-[#C81035]">
                      {al.learner_name}
                    </Link>
                    <div className="text-xs text-[#666666]">
                      Expires {formatShortDate(al.ll_expires_on)} ({al.days_to_expiry}d left)
                    </div>
                  </div>
                  <Badge color={al.alert === 'expired' ? 'crimson' : 'peach'} className="capitalize">
                    {(al.alert || '').replace(/_/g, ' ')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Upcoming RTO Tests</h2>
            <Badge color="crimson">{upcomingDlTests.length}</Badge>
          </div>
          {upcomingDlTests.length === 0 ? (
            <p className="text-sm text-[#666666]">No booked RTO test slots yet.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {upcomingDlTests.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <div className="font-semibold text-[#171717]">{t.learner_name}</div>
                    <div className="text-xs text-[#666666]">{formatDateIST(t.scheduled_at)}</div>
                  </div>
                  <Badge color="peach" className="uppercase">
                    {t.appt_type.replace('_', ' ')} #{t.attempt_no}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Active Accounts by Role</h2>
          <ul className="space-y-2 text-sm">
            {usersByRole.map((r) => (
              <li key={r.role} className="flex items-center justify-between rounded-xl bg-[#FCE6DC]/45 px-3.5 py-2.5">
                <span className="capitalize text-[#171717]">{r.role.replace('_', ' ')}</span>
                <span className="font-extrabold text-[#C81035]">{r.count}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Recent Audit Activity</h2>
            <Link to="/audit" className="text-xs font-semibold text-[#C81035] hover:underline">
              View all
            </Link>
          </div>
          {recentAudit.length === 0 ? (
            <p className="text-sm text-[#666666]">No activity logged yet.</p>
          ) : (
            <ul className="divide-y divide-[#F2E9E5] text-sm">
              {recentAudit.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div className="flex items-center gap-2">
                    <Badge color="neutral">{a.action}</Badge>
                    <span className="font-medium text-[#171717]">{a.actor_name || 'System'}</span>
                    <span className="text-xs text-[#666666]">
                      ({a.entity_type}
                      {a.entity_id ? ` #${a.entity_id}` : ''})
                    </span>
                  </div>
                  <span className="text-xs text-[#666666]">{formatDateIST(a.at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function OfficeDashboard({ user, data }) {
  const { counts, followUps = [], unverifiedDocs = [], upcomingTests = [], licenceAlerts = [] } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Hello, ${user.fullName}`}
        subtitle="Office desk: enquiries, follow-ups, enrollments, document verification, and RTO bookings."
        actions={
          <Link to="/enquiries">
            <Button size="sm">
              <PhoneIncoming className="h-4 w-4" /> Quick Add Enquiry
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Open Enquiries"
          value={counts.open_enquiries}
          hint={`${counts.follow_ups_due} follow-ups due`}
          icon={PhoneIncoming}
          accent="crimson"
          to="/enquiries"
        />
        <StatCard
          label="Prospects"
          value={counts.prospects}
          hint={`${counts.active_enrollments} active enrollments`}
          icon={Users}
          accent="peach"
          to="/learners"
        />
        <StatCard
          label="Docs to Verify"
          value={counts.pending_docs}
          hint="Pending staff check"
          icon={FileCheck2}
          accent={counts.pending_docs > 0 ? 'peach' : 'emerald'}
          to="/learners"
        />
        <StatCard
          label="Licence Alerts"
          value={counts.licence_alerts}
          hint="Expiring or test-eligible"
          icon={AlertTriangle}
          accent={counts.licence_alerts > 0 ? 'crimson' : 'emerald'}
          to="/licence"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <QuickLink to="/learners" icon={Users} label="Learners" description="Search, add & verify docs" />
        <QuickLink to="/instructors" icon={Car} label="Instructors" description="View details & add login" />
        <QuickLink to="/enquiries" icon={PhoneIncoming} label="Enquiries" description="Track calls & walk-ins" />
        <QuickLink to="/licence" icon={IdCard} label="Licence & RTO" description="Book tests & track stages" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Enquiry Follow-up Queue</h2>
            <Link to="/enquiries" className="text-xs font-semibold text-[#C81035] hover:underline">
              Manage all
            </Link>
          </div>
          {followUps.length === 0 ? (
            <p className="text-sm text-[#666666]">All enquiries are converted or closed.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {followUps.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <Link to={`/learners/${f.learner_id}`} className="font-semibold text-[#171717] hover:text-[#C81035]">
                      {f.full_name}
                    </Link>
                    <div className="text-xs text-[#666666]">
                      {f.phone} • {f.course_name || 'Undecided'} • {f.source.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <Badge color="crimson" className="capitalize">
                      {f.status.replace('_', ' ')}
                    </Badge>
                    <div className="mt-0.5 text-[11px] text-[#666666]">
                      {f.next_follow_up_at ? formatDateIST(f.next_follow_up_at) : 'No date set'}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Pending Document Checks</h2>
          {unverifiedDocs.length === 0 ? (
            <p className="text-sm text-[#666666]">Every uploaded document is verified.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {unverifiedDocs.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <div className="font-semibold text-[#171717]">{d.learner_name}</div>
                    <div className="text-xs capitalize text-[#666666]">
                      {d.doc_type.replace(/_/g, ' ')} • {formatShortDate(d.uploaded_at)}
                    </div>
                  </div>
                  <Link to={`/learners/${d.learner_id}`}>
                    <Button size="sm" variant="secondary">
                      Review
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Upcoming RTO Tests</h2>
          {upcomingTests.length === 0 ? (
            <p className="text-sm text-[#666666]">No tests currently booked.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {upcomingTests.map((t) => (
                <li key={t.id} className="flex items-center justify-between rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <div className="font-semibold text-[#171717]">{t.learner_name}</div>
                    <div className="text-xs text-[#666666]">{formatDateIST(t.scheduled_at)}</div>
                  </div>
                  <Badge color="peach" className="uppercase">
                    {t.appt_type.replace('_', ' ')} #{t.attempt_no}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Licence Alerts</h2>
          {licenceAlerts.length === 0 ? (
            <p className="text-sm text-[#666666]">No active alerts.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {licenceAlerts.map((al) => (
                <li key={al.application_id} className="flex items-center justify-between rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <div className="font-semibold text-[#171717]">{al.learner_name}</div>
                    <div className="text-xs text-[#666666]">
                      Expires {formatShortDate(al.ll_expires_on)} ({al.days_to_expiry}d)
                    </div>
                  </div>
                  <Badge color={al.alert === 'expired' ? 'crimson' : 'peach'} className="capitalize">
                    {(al.alert || '').replace(/_/g, ' ')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function InstructorDashboard({ user, data }) {
  const { instructor, counts, todayLessons = [], upcomingLessons = [], shifts = [], recentLearners = [] } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user.fullName}`}
        subtitle={
          instructor
            ? `${instructor.employee_code || 'Instructor'} • Certified: ${instructor.vehicle_types || '—'} • Licence exp: ${formatShortDate(instructor.licence_expires_on)}`
            : 'Instructor schedule, assigned learners, and lesson overview.'
        }
      />

      {!instructor && (
        <div className="rounded-2xl bg-[#FCE6DC] px-4 py-3 text-sm text-[#171717]">
          Your instructor profile has not been linked yet. Please ask the owner or office staff to complete your profile.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Today's Lessons" value={counts.today_lessons} icon={Calendar} accent="crimson" />
        <StatCard label="Upcoming Lessons" value={counts.upcoming_lessons} icon={Car} accent="peach" />
        <StatCard label="Lessons (This Month)" value={counts.month_lessons} icon={ClipboardCheck} accent="emerald" />
        <StatCard label="Hours Taught (Month)" value={`${counts.month_hours} hrs`} icon={Clock} accent="neutral" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Today&apos;s Schedule</h2>
          {todayLessons.length === 0 ? (
            <p className="text-sm text-[#666666]">No lessons scheduled for today.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {todayLessons.map((l) => (
                <li key={l.id} className="rounded-xl bg-[#FFFDFC] p-3.5 ring-1 ring-[#F2E9E5]">
                  <div className="flex items-center justify-between gap-2">
                    <Link to={`/learners/${l.learner_id}`} className="font-semibold text-[#C81035] hover:underline">
                      {l.learner_name}
                    </Link>
                    <Badge color="crimson" className="capitalize">
                      {l.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="mt-1 text-xs text-[#666666]">
                    {formatDateIST(l.start_at)} • {l.vehicle_fleet_no || l.kind}
                  </div>
                  {l.pickup_address && <div className="mt-0.5 text-xs text-[#666666]">Pick-up: {l.pickup_address}</div>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Upcoming Lessons</h2>
          {upcomingLessons.length === 0 ? (
            <p className="text-sm text-[#666666]">No upcoming lessons booked.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {upcomingLessons.map((l) => (
                <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                  <div>
                    <Link to={`/learners/${l.learner_id}`} className="font-semibold text-[#171717] hover:text-[#C81035]">
                      {l.learner_name}
                    </Link>
                    <div className="text-xs text-[#666666]">
                      {formatDateIST(l.start_at)} • {l.vehicle_fleet_no || l.kind}
                    </div>
                  </div>
                  <Badge color="peach" className="capitalize">
                    {l.kind.replace('_', ' ')}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-base font-bold text-[#171717]">Weekly Shifts (IST)</h2>
          {shifts.length === 0 ? (
            <p className="text-sm text-[#666666]">No shifts configured yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
              {shifts.map((s, idx) => (
                <div key={`${s.weekday}-${idx}`} className="rounded-xl bg-[#FCE6DC]/55 px-3 py-2.5">
                  <div className="font-bold text-[#171717]">{WEEKDAYS[s.weekday] || `Day ${s.weekday}`}</div>
                  <div className="text-[#666666]">
                    {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-[#171717]">Recent Learners</h2>
            <Link to="/learners" className="text-xs font-semibold text-[#C81035] hover:underline">
              Directory
            </Link>
          </div>
          {recentLearners.length === 0 ? (
            <p className="text-sm text-[#666666]">No assigned learners yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recentLearners.map((le) => (
                <li key={le.id} className="flex items-center justify-between rounded-xl bg-[#FFFDFC] px-3.5 py-2.5 ring-1 ring-[#F2E9E5]">
                  <Link to={`/learners/${le.id}`} className="font-semibold text-[#C81035] hover:underline">
                    {le.full_name}
                  </Link>
                  <span className="text-xs text-[#666666]">{le.phone || le.learner_code}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function LearnerParentDashboard({ user, data }) {
  const isGuardian = user.role === 'guardian';
  const learners = data.learners || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${user.fullName}`}
        subtitle={
          isGuardian
            ? 'Parent / Guardian view: track progress, lessons, licence dates, and fee balance.'
            : 'Track your driving course countdown, upcoming lessons, practice readiness, and licence status.'
        }
        actions={
          !isGuardian && (
            <Link to="/theory/practice">
              <Button size="sm">Take Practice Test</Button>
            </Link>
          )
        }
      />

      {learners.length === 0 ? (
        <EmptyState
          title="No learner profile linked"
          description="Please contact the E-Drive office to link your learner profile."
        />
      ) : (
        learners.map(({ learner, enrollments, upcomingLessons, recentNotes, licence, balance, readiness }) => (
          <div key={learner.id} className="space-y-4 rounded-3xl bg-[#FCE6DC]/40 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#171717]">
                  {learner.full_name}
                  {learner.relationship && (
                    <span className="ml-2 text-xs font-medium text-[#666666]">({learner.relationship})</span>
                  )}
                </h2>
                <p className="text-xs text-[#666666]">
                  {learner.learner_code} • {learner.area || 'Pune'}
                </p>
              </div>
              <Link to={`/learners/${learner.id}`}>
                <Button size="sm" variant="primary">
                  View Full History <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                label="Course Progress"
                value={
                  enrollments[0]?.lessons_included != null
                    ? `${enrollments[0].lessons_used} / ${enrollments[0].lessons_included}`
                    : enrollments[0]
                    ? 'Per lesson'
                    : '—'
                }
                hint={
                  enrollments[0]?.lessons_remaining != null
                    ? `${enrollments[0].lessons_remaining} lessons remaining`
                    : enrollments[0]?.course_name || 'No active course'
                }
                icon={Car}
                accent="crimson"
              />
              <StatCard
                label="Fee Balance"
                value={formatRupees(balance?.outstanding_paise || 0)}
                hint={balance?.oldest_due_on ? `Due ${formatShortDate(balance.oldest_due_on)}` : 'All settled'}
                icon={IndianRupee}
                accent={(balance?.outstanding_paise || 0) > 0 ? 'peach' : 'emerald'}
              />
              <StatCard
                label="Licence Stage"
                value={licence?.stage ? licence.stage.replace(/_/g, ' ') : 'Not started'}
                hint={
                  licence?.earliest_test_on
                    ? `Test from ${formatShortDate(licence.earliest_test_on)}`
                    : licence?.ll_expires_on
                    ? `LL exp ${formatShortDate(licence.ll_expires_on)}`
                    : 'Pending LL details'
                }
                icon={IdCard}
                accent="peach"
              />
              <StatCard
                label="Theory Readiness"
                value={readiness ? `${readiness.avg_score_pct ?? 0}%` : 'No attempts'}
                hint={
                  readiness
                    ? readiness.is_ready
                      ? 'Ready for LL test'
                      : `${readiness.attempts_considered}/3 attempts`
                    : 'Start a mock test'
                }
                icon={ClipboardCheck}
                accent={readiness?.is_ready ? 'emerald' : 'crimson'}
                to={!isGuardian ? '/theory/practice' : undefined}
              />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card>
                <h3 className="mb-3 text-sm font-bold text-[#171717]">Upcoming Lessons</h3>
                {upcomingLessons.length === 0 ? (
                  <p className="text-xs text-[#666666]">No upcoming lessons scheduled yet.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {upcomingLessons.map((l) => (
                      <li key={l.id} className="rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                        <div className="flex items-center justify-between font-semibold text-[#171717]">
                          <span>{formatDateIST(l.start_at)}</span>
                          <Badge color="crimson" className="capitalize">
                            {l.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="mt-0.5 text-[#666666]">
                          {l.instructor_name || 'Instructor TBA'} • {l.vehicle_fleet_no || l.kind}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <h3 className="mb-3 text-sm font-bold text-[#171717]">Latest Instructor Feedback</h3>
                {recentNotes.length === 0 ? (
                  <p className="text-xs text-[#666666]">No lesson feedback yet.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {recentNotes.map((n) => (
                      <li key={n.id} className="rounded-xl bg-[#FFFDFC] p-3 ring-1 ring-[#F2E9E5]">
                        <div className="flex items-center justify-between font-semibold text-[#171717]">
                          <span>{formatShortDate(n.start_at)}</span>
                          {n.overall_rating && <Badge color="emerald">Rating {n.overall_rating}/5</Badge>}
                        </div>
                        {n.summary && <p className="mt-1 text-[#171717]">{n.summary}</p>}
                        {n.homework && <p className="mt-1 font-medium text-[#C81035]">Practice: {n.homework}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        ))
      )}
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['role-dashboard', user?.id, user?.role],
    queryFn: fetchDashboard,
    enabled: Boolean(user),
  });

  if (isLoading) return <LoadingSpinner label="Loading dashboard..." />;
  if (error) return <ErrorBanner error={error} />;
  if (!data || !user) return null;

  if (user.role === 'owner') return <OwnerDashboard user={user} data={data} />;
  if (user.role === 'office_staff') return <OfficeDashboard user={user} data={data} />;
  if (user.role === 'instructor') return <InstructorDashboard user={user} data={data} />;
  return <LearnerParentDashboard user={user} data={data} />;
}
