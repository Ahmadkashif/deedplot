-- When a job was first closed. It stays when the job is opened again, so only an owner can delete the job and its scans.
alter table job add column finished_at text;
update job set finished_at = updated_at where closed = 1;
create trigger job_finished after update of closed on job when new.closed = 1 and new.finished_at is null
begin update job set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
create trigger job_added_finished after insert on job when new.closed = 1 and new.finished_at is null
begin update job set finished_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where id = new.id; end;
