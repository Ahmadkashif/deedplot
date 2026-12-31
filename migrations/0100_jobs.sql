-- One job: our deed, the neighbors' deeds, how they were lined up and what the surveyor decided. `doc` holds it all as JSON.
create table job (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  name text not null,
  closed integer not null default 0,
  version integer not null default 1,
  doc text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_workspace on job (workspace_id, closed, created_at);

-- How a job looked before each change, so that any change can be undone.
create table job_before (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  job_id text not null references job(id) on delete cascade,
  number integer not null,
  doc text not null,
  what text not null,
  user_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_before_job on job_before (job_id, number);

-- What someone wrote back through a private link to the report.
create table job_message (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  job_id text not null references job(id) on delete cascade,
  text text not null,
  read_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index job_message_job on job_message (job_id, created_at);
