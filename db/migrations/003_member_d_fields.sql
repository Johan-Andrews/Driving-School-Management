-- Member 4 (D) enhancements: timer support on practice tests & next-course offer on reviews
ALTER TABLE practice_test_attempts ADD COLUMN time_limit_seconds INTEGER NOT NULL DEFAULT 900;
ALTER TABLE reviews ADD COLUMN offered_course_id INTEGER REFERENCES courses(id);
ALTER TABLE reviews ADD COLUMN offer_accepted INTEGER NOT NULL DEFAULT 0 CHECK (offer_accepted IN (0,1));
