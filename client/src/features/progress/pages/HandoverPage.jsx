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
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">Instructor Handover View</h1>
          <p className="text-sm text-[#666666]">
            Staff-only briefing when an instructor goes on leave: learners, countdown, skills, and private handover notes.
          </p>
        </div>
        <select
          value={activeId}
          onChange={(e) => setInstructorId(e.target.value)}
          className="rounded-lg border border-[#E6DCD7] bg-white px-3 py-2 text-sm font-medium text-[#171717]"
        >
          {instructors.map((i) => (
            <option key={i.id} value={i.id}>{i.full_name}</option>
          ))}
        </select>
      </div>

      {handoverQ.isLoading ? (
        <div className="p-4 text-sm text-[#666666]">Loading handover notes…</div>
      ) : handoverQ.isError ? (
        <div className="rounded-lg bg-[#FDE8EC] p-4 text-sm text-[#A30C2A]">{handoverQ.error.message}</div>
      ) : data ? (
        <div className="space-y-4">
          {data.activeTimeOff.length > 0 && (
            <div className="rounded-xl border border-[#F5CBB8] bg-[#FCE6DC]/65 p-4 text-sm text-[#9A3412]">
              <div className="font-semibold">Upcoming / Active Leave</div>
              {data.activeTimeOff.map((t) => (
                <div key={t.id} className="text-xs mt-1">
                  {t.kind.toUpperCase()}: {formatDateIST(t.start_at)} → {formatDateIST(t.end_at)} {t.reason ? `· ${t.reason}` : ''}
                </div>
              ))}
            </div>
          )}

          {data.learners.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#E6DCD7] bg-white p-8 text-center text-sm text-[#666666]">
              No active learners assigned to {data.instructor.full_name}.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.learners.map((item) => (
                <div key={item.learner.id} className="rounded-2xl bg-white p-5 edrive-card-shadow space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-bold text-[#171717]">
                        <ClipboardList className="h-4 w-4 text-[#C81035]" />
                        {item.learner.full_name}
                      </div>
                      <div className="text-xs text-[#666666]">
                        {item.learner.phone}
                        {item.learner.prefers_female_instructor === 1 && ' · Prefers woman instructor'}
                      </div>
                    </div>
                    {item.enrollments[0] && (
                      <span className="rounded-full bg-[#FDE8EC] px-2.5 py-0.5 text-xs font-medium text-[#C81035]">
                        {item.enrollments[0].lessons_used}/{item.enrollments[0].lessons_included ?? '∞'} used
                      </span>
                    )}
                  </div>

                  {item.nextLesson && (
                    <div className="text-xs text-[#666666]">
                      <span className="font-semibold">Next lesson:</span> {formatDateIST(item.nextLesson.start_at)} ({item.nextLesson.fleet_no || 'TBD'})
                    </div>
                  )}

                  {item.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.skills.slice(0, 6).map((sk) => (
                        <span key={sk.skill_id} className="inline-flex items-center gap-0.5 rounded bg-[#F3EFED] px-2 py-0.5 text-xs text-[#555555]">
                          {sk.skill_name}: <Star className="h-3 w-3 fill-[#C81035] text-[#C81035]" /> {sk.rating}
                        </span>
                      ))}
                    </div>
                  )}

                  {item.lastNote ? (
                    <div className="space-y-1.5 border-t border-[#F5ECE8] pt-2 text-xs">
                      {item.lastNote.summary && <p className="text-[#555555]">{item.lastNote.summary}</p>}
                      {item.lastNote.homework && (
                        <p className="text-[#C81035]"><span className="font-semibold">Homework:</span> {item.lastNote.homework}</p>
                      )}
                      {item.lastNote.private_note && (
                        <p className="flex items-start gap-1.5 rounded bg-[#FCE6DC]/65 px-2.5 py-1.5 text-[#9A3412]">
                          <Lock className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{item.lastNote.private_note}</span>
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-[#888888]">No lesson notes yet.</p>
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

