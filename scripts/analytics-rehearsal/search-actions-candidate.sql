-- Disposable rehearsal only. Per-search interactions never derive from provider search
-- links. The canonical server-side success source is responsible for attaching the same
-- event ID; this extension cannot be written by an app or connector role.
create table carvio_telemetry.advanced_search_actions (
 event_id uuid primary key,
 search_id uuid not null,
 actor_key bytea not null,
 is_test boolean not null,
 action text not null check(action in ('job_open','job_save','employer_click','revision','signup_complete','alert_join')),
 occurred_at timestamptz not null,
 -- A job label is needed only for distinct job opens/saves. It is not a URL or listing ID.
 target_key bytea check((action in ('job_open','job_save') and target_key is not null and length(target_key)=32)
   or (action not in ('job_open','job_save') and target_key is null)),
 foreign key(search_id,actor_key,is_test) references carvio_telemetry.advanced_search_facts(search_id,actor_key,is_test) on delete cascade
);
create index advanced_search_actions_search on carvio_telemetry.advanced_search_actions(search_id,occurred_at);
alter table carvio_telemetry.advanced_search_actions enable row level security;
revoke all on carvio_telemetry.advanced_search_actions from public,anon,authenticated,service_role;

-- Owner-only rehearsal. Do not expose this per-attempt result to agents, users or the ChatGPT connector.
-- Seven-day follow-through: a count is available only if every day for that action was verified.
create view carvio_telemetry.advanced_search_performance as
with action_types(action,stream) as (values
 ('job_open','search_job_open'),('job_save','search_job_save'),('employer_click','search_employer_click'),
 ('revision','search_revision'),('signup_complete','search_signup_complete'),('alert_join','search_alert_join')
), observed as (
 select f.search_id,t.action,
  case when (
   select count(*) from carvio_telemetry.advanced_coverage c
   where c.stream=t.stream and not c.is_test and c.report_day between f.report_day and f.report_day+7
  )=8 then (case when t.action in ('job_open','job_save') then count(distinct a.target_key) else count(a.event_id) end) end as actions
 from carvio_telemetry.advanced_search_facts f
 join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
 cross join action_types t
 left join carvio_telemetry.advanced_search_actions a on a.search_id=f.search_id and a.action=t.action
   and a.occurred_at>=f.reported_at and (a.occurred_at at time zone 'Asia/Jerusalem')::date<=f.report_day+7
 where not f.is_test
 group by f.search_id,f.report_day,t.action,t.stream
)
select f.search_id,f.report_day,f.result_state,f.total_count,f.shown_count,f.direct_count,f.related_count,f.company_count,f.elapsed_ms,
  max(o.actions) filter(where o.action='job_open') as jobs_opened,
  max(o.actions) filter(where o.action='job_save') as jobs_saved,
  max(o.actions) filter(where o.action='employer_click') as employer_clicks,
  max(o.actions) filter(where o.action='revision')>0 as revised_search,
  max(o.actions) filter(where o.action='signup_complete')>0 as completed_signup,
  max(o.actions) filter(where o.action='alert_join')>0 as joined_alerts
from carvio_telemetry.advanced_search_facts f join observed o using(search_id)
group by f.search_id;

revoke all on carvio_telemetry.advanced_search_performance from public,anon,authenticated,service_role;
