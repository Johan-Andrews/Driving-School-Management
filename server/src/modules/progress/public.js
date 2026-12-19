import * as repo from './repo.js';

export function getLearnerProgress(learnerId) {
  const data = repo.getLearnerProgressOverview(learnerId, false);
  if (!data) return { enrollments: [], skills: [] };
  return { enrollments: data.enrollments, skills: data.skills };
}

export function getLearnerSkills(learnerId) {
  const data = repo.getLearnerProgressOverview(learnerId, false);
  return data ? data.skills : [];
}

