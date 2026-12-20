-- Optional Supabase Row-Level Security Policies
-- Note: When using the Express backend with SERVICE_ROLE / direct connection,
-- authorization is enforced in Express middleware. Enable these policies when
-- exposing tables via Supabase PostgREST directly.

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE worker_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE employer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Users can only view/edit their own user row
CREATE POLICY users_self_select ON users
  FOR SELECT USING (auth.uid()::text = id::text);
CREATE POLICY users_self_update ON users
  FOR UPDATE USING (auth.uid()::text = id::text);

-- Worker profiles: owner full access; precise coordinates protected at API layer
CREATE POLICY worker_profiles_self ON worker_profiles
  FOR ALL USING (auth.uid()::text = user_id::text);

-- Employer profiles: public basic info, owner can update (excluding verification_status)
CREATE POLICY employer_profiles_public_read ON employer_profiles
  FOR SELECT USING (TRUE);
CREATE POLICY employer_profiles_self_update ON employer_profiles
  FOR UPDATE USING (auth.uid()::text = user_id::text);

-- Jobs: open jobs readable publicly, owners manage their own jobs
CREATE POLICY jobs_read_open ON jobs
  FOR SELECT USING (status = 'open' OR auth.uid()::text = employer_id::text);
CREATE POLICY jobs_owner_write ON jobs
  FOR ALL USING (auth.uid()::text = employer_id::text);

-- Applications: visible only to the applying worker or the owning employer
CREATE POLICY applications_participant_select ON applications
  FOR SELECT USING (
    auth.uid()::text = worker_id::text OR
    EXISTS (SELECT 1 FROM jobs WHERE jobs.id = applications.job_id AND jobs.employer_id::text = auth.uid()::text)
  );

-- Notifications: strictly private to user
CREATE POLICY notifications_self ON notifications
  FOR ALL USING (auth.uid()::text = user_id::text);
