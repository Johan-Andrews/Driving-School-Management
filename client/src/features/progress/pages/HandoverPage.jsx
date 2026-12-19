import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardList, Lock, Star } from 'lucide-react';
import { formatDateIST } from '../../../shared/utils/format.js';
import { fetchHandover, fetchInstructorsList } from '../api.js';

export function HandoverPage() {
  const [instructorId, setInstructorId] = useState('');
  const instructorsQ = useQuery({ queryKey: ['instructors'], queryFn: fetchInstructorsList });
  const instructors = instructorsQ.data || [];
  const activeId = instructorId || (instructors[0] ? String(instructors[0].id) : '');

  const handoverQ = useQuery({
    queryKey: ['handover', activeId],
    queryFn: () => fetchHandover(activeId),
    enabled: Boolean(activeId),
  });

  const data = handoverQ.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Instructor Handover View</h1>
          <p className="text-sm text-slate-500">
            Staff-only briefing when an instructor goes on leave: learners, countdown, skills, and private handover notes.
          </p>
        </div>
        <select
          value={activeId}
          onChange={(e) => setInstructorId(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
        >
          {instructors.map((i) => (
            <option key={i.id} value={i.id}>{i.full_name}</option>
          ))}
        </select>
      </div>

      {handoverQ.isLoading ? (
        <div className="p-4 text-sm text-slate-500">Loading handover notes…</div>
      ) : handoverQ.isError ? (
        <div className="rounded-lg bg-red-50 p-4 text-sm text-red-700">{handoverQ.error.message}</div>
      ) : data ? (
        <div className="space-y-4">
          {data.activeTimeOff.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="font-semibold">Upcoming / Active Leave</div>
              {data.activeTimeOff.map((t) => (
                <div key={t.id} className="text-xs mt-1">
                  {t.kind.toUpperCase()}: {formatDateIST(t.start_at)} → {formatDateIST(t.end_at)} {t.reason ? `· ${t.reason}` : ''}
                </div>
              ))}
            </div>
          )}

          {data.learners.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No active learners assigned to {data.instructor.full_name}.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.learners.map((item) => (
                <div key={item.learner.id} className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <ClipboardList className="h-4 w-4 text-indigo-600" />
                        {item.learner.full_name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {item.learner.phone}
                        {item.learner.prefers_female_instructor === 1 && ' · Prefers woman instructor'}
                      </div>
                    </div>
                    {item.enrollments[0] && (
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {item.enrollments[0].lessons_used}/{item.enrollments[0].lessons_included ?? '∞'} used
                      </span>
                    )}
                  </div>

                  {item.nextLesson && (
                    <div className="text-xs text-slate-600">
                      <span className="font-semibold">Next lesson:</span> {formatDateIST(item.nextLesson.start_at)} ({item.nextLesson.fleet_no || 'TBD'})
                    </div>
                  )}

                  {item.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.skills.slice(0, 6).map((sk) => (
                        <span key={sk.skill_id} className="inline-flex items-center gap-0.5 rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                          {sk.skill_name}: <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> {sk.rating}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.lastNote ? (
                    <div className="space-y-1.5 border-t border-slate-100 pt-2 text-xs">
                      {item.lastNote.summary && <p className="text-slate-700">{item.lastNote.summary}</p>}
                      {item.lastNote.homework && (
                        <p className="text-indigo-700"><span className="font-semibold">Homework:</span> {item.lastNote.homework}</p>
                      )}
                      {item.lastNote.private_note && (
                        <p className="flex items-start gap-1.5 rounded bg-amber-50 px-2.5 py-1.5 text-amber-900">
                          <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{item.lastNote.private_note}</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No lesson notes yet.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

