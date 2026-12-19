import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { fetchInstructorDetail, updateUser } from './api.js';
import { useAuth } from '../../app/auth/AuthContext.jsx';
import {
  Badge,
  Button,
  Card,
  ErrorBanner,
  LoadingSpinner,
  PageHeader,
} from '../../shared/ui/index.jsx';
import { formatDateIST, formatShortDate } from '../../shared/utils/format.js';

const WEEKDAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function InstructorDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const qc = useQueryClient();

  const { data, isLoading, error } = useQuery({
    queryKey: ['instructor-detail', id],
    queryFn: () => fetchInstructorDetail(id),
  });

  const toggleActiveMut = useMutation({
    mutationFn: (isActive) => updateUser(id, { isActive }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['instructor-detail', id] });
      qc.invalidateQueries({ queryKey: ['instructors'] });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });

  if (isLoading) return <LoadingSpinner />;
  if (error) return <ErrorBanner error={error} />;
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div>
        <Link to="/instructors" className="inline-flex items-center gap-1 text-sm text-[#C81035] hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to Instructors
        </Link>
      </div>

      <PageHeader
        title={data.full_name}
        subtitle={`${data.employee_code || 'Unlinked profile'} • ${data.phone || 'No phone'} • ${data.email || 'No email'}`}
        actions={
          <>
            <Badge color={data.is_active ? 'emerald' : 'red'}>
              {data.is_active ? 'Active' : 'Disabled'}
            </Badge>
            {isOwner && (
              <Button
                size="sm"
                variant="secondary"
                disabled={toggleActiveMut.isPending}
                onClick={() => toggleActiveMut.mutate(!data.is_active)}
              >
                {data.is_active ? 'Disable Account' : 'Enable Account'}
              </Button>
            )}
          </>
        }
      />

      {!data.instructor_id && (
        <div className="rounded-lg border border-[#F5CBB8] bg-[#FCE6DC] px-4 py-3 text-sm text-[#171717]">
          This instructor login is active, but the instructor profile (vehicle certifications &amp; shifts) has not been set up yet in the scheduling/instructors module (Member B).
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Gender</div>
          <div className="mt-1 text-base font-semibold capitalize text-[#171717]">
            {data.gender || '—'}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Driving Licence</div>
          <div className="mt-1 text-sm font-semibold text-[#171717]">
            {data.licence_number || '—'}
          </div>
          <div className="text-xs text-[#666666]">Exp: {formatShortDate(data.licence_expires_on)}</div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">Certified Vehicles</div>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {data.vehicle_types.length > 0 ? (
              data.vehicle_types.map((v) => (
                <Badge key={v} color="indigo" className="capitalize">
                  {v}
                </Badge>
              ))
            ) : (
              <span className="text-sm text-[#888888]">None</span>
            )}
          </div>
        </Card>
        <Card>
          <div className="text-xs font-medium uppercase text-[#666666]">This Month</div>
          <div className="mt-1 text-base font-semibold text-[#171717]">
            {data.month_stats?.lessons || 0} lessons
          </div>
          <div className="text-xs text-[#666666]">{data.month_stats?.hours || 0} hrs taught</div>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Weekly Shifts (IST)</h2>
          {data.shifts.length === 0 ? (
            <p className="text-sm text-[#666666]">No shifts configured yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
              {data.shifts.map((s) => (
                <div key={s.id} className="rounded-lg bg-[#FFFDFC] px-3 py-2">
                  <div className="font-semibold text-[#171717]">{WEEKDAYS[s.weekday] || `Day ${s.weekday}`}</div>
                  <div className="text-[#666666]">
                    {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Leave &amp; Time Off</h2>
          {data.time_off.length === 0 ? (
            <p className="text-sm text-[#666666]">No time-off entries.</p>
          ) : (
            <ul className="space-y-2 text-xs">
              {data.time_off.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#F2E9E5] p-2.5">
                  <div>
                    <div className="font-medium capitalize text-[#171717]">{t.kind}</div>
                    <div className="text-[#666666]">
                      {formatDateIST(t.start_at)} → {formatDateIST(t.end_at)}
                    </div>
                    {t.reason && <div className="text-[#666666]">{t.reason}</div>}
                  </div>
                  <Badge color={t.status === 'approved' ? 'emerald' : 'amber'} className="capitalize">
                    {t.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Assigned Learners ({data.learners.length})</h2>
          {data.learners.length === 0 ? (
            <p className="text-sm text-[#666666]">No learners assigned yet.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {data.learners.map((le) => (
                <li key={le.id} className="flex items-center justify-between rounded-lg bg-[#FFFDFC] px-3 py-2">
                  <div>
                    <Link to={`/learners/${le.id}`} className="font-medium text-[#C81035] hover:underline">
                      {le.full_name}
                    </Link>
                    <div className="text-xs text-[#666666]">{le.learner_code} • {le.area || 'Pune'}</div>
                  </div>
                  <Badge color="slate" className="capitalize">{le.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-base font-semibold text-[#171717]">Recent &amp; Upcoming Lessons ({data.lessons.length})</h2>
          {data.lessons.length === 0 ? (
            <p className="text-sm text-[#666666]">No lessons found.</p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto text-xs">
              {data.lessons.map((l) => (
                <li key={l.id} className="rounded-lg border border-[#F2E9E5] p-2.5">
                  <div className="flex items-center justify-between font-medium text-[#171717]">
                    <Link to={`/learners/${l.learner_id}`} className="text-[#C81035] hover:underline">
                      {l.learner_name}
                    </Link>
                    <Badge color={l.status === 'completed' ? 'emerald' : 'indigo'} className="capitalize">
                      {l.status.replace('_', ' ')}
                    </Badge>
                  </div>
                  <div className="mt-0.5 text-[#666666]">
                    {formatDateIST(l.start_at)} • {l.vehicle_fleet_no || l.kind}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
