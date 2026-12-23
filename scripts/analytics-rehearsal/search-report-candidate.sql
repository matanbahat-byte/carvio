-- Disposable rehearsal only. Not in supabase/migrations; do not install in a hosted project.
-- Extend the existing carvio_telemetry boundary. No new client endpoint, external grant or activation.
create table carvio_telemetry.advanced_coverage (
  report_day date not null,
  stream text not null check (stream in ('entry','search','funnel','active_time','email','signup','search_job_open','search_job_save','search_employer_click','search_revision','search_signup_complete','search_alert_join')),
  is_test boolean not null,
  recorded_at timestamptz not null default now(),
  primary key (report_day,stream,is_test)
);

-- IDs are permanent. Add only; do not reassign IDs or infer this mapping from row order.
create table carvio_telemetry.advanced_search_roles (
  role_key smallint primary key,
  canonical_role text not null unique,
  family text not null,
  unique(role_key,family)
);
insert into carvio_telemetry.advanced_search_roles (role_key,canonical_role,family) values
 (1,'software engineer','software_development'),
 (2,'backend developer','software_development'),
 (3,'frontend developer','software_development'),
 (4,'full stack developer','software_development'),
 (5,'qa engineer','software_development'),
 (6,'product manager','product_management'),
 (7,'product owner','product_management'),
 (8,'data analyst','data_ai'),
 (9,'data scientist','data_ai'),
 (10,'machine learning engineer','data_ai'),
 (11,'data engineer','data_ai'),
 (12,'financial analyst','finance'),
 (13,'accountant','finance'),
 (14,'bookkeeper','finance'),
 (15,'hr business partner','hr_recruitment'),
 (16,'recruiter','hr_recruitment'),
 (17,'hr director','hr_recruitment'),
 (18,'supply chain manager','supply_chain_logistics'),
 (19,'procurement specialist','supply_chain_logistics'),
 (20,'operations manager','operations'),
 (21,'project manager','operations'),
 (22,'marketing manager','marketing'),
 (23,'digital marketer','marketing'),
 (24,'account executive','sales'),
 (25,'sales manager','sales'),
 (26,'customer success manager','customer_success'),
 (27,'customer support specialist','customer_success'),
 (28,'security engineer','cybersecurity'),
 (29,'security analyst','cybersecurity'),
 (30,'hardware engineer','engineering_hardware'),
 (31,'mechanical engineer','engineering_hardware'),
 (32,'electrical engineer','engineering_hardware'),
 (33,'office manager','administration'),
 (34,'administrative assistant','administration'),
 (35,'legal counsel','legal'),
 (36,'student role','students_entry_level'),
 (37,'internship','students_entry_level'),
 (38,'entry level role','students_entry_level'),
 (39,'chief executive officer','executive_management'),
 (40,'chief operating officer','executive_management'),
 (41,'general manager','executive_management');
alter table carvio_telemetry.advanced_search_roles enable row level security;
revoke all on carvio_telemetry.advanced_search_roles from public, anon, authenticated, service_role;

-- One metadata row per search attempt, written only by a future approved extension of the
-- existing collector in the same transaction as its canonical submission. Retry uses the
-- same two IDs. No role/location free text, external referrer, IP, email, or auth ID.
create table carvio_telemetry.advanced_search_facts (
  search_id uuid primary key,
  event_id uuid not null unique,
  proof_nonce uuid unique,
  actor_key bytea not null check (length(actor_key)=32),
  actor_type text check(actor_type in ('guest','account')),
  reported_at timestamptz not null default now(),
  report_day date generated always as ((reported_at at time zone 'Asia/Jerusalem')::date) stored,
  is_test boolean not null,
  visitor_country text check (visitor_country ~ '^[A-Z]{2}$' and visitor_country not in ('XX','ZZ')),
  search_country text check (search_country ~ '^[A-Z]{2}$' and search_country not in ('XX','ZZ')),
  region text check (region is null or (search_country is not distinct from 'IL' and region in ('tel_aviv','jerusalem','haifa','herzliya','ramat_gan','netanya','beer_sheva','rishon_lezion','rehovot','kfar_saba'))),
  country_selection text check (country_selection in ('explicit','default','restored')),
  role_key smallint,
  family text not null check (family in ('software_development','product_management','data_ai','finance','hr_recruitment','supply_chain_logistics','operations','marketing','sales','customer_success','cybersecurity','engineering_hardware','administration','legal','students_entry_level','executive_management','other')),
  seniority text check (seniority in ('student','intern','entry','junior','mid','senior','lead','manager','director','executive')),
  work_model text check (work_model in ('remote','hybrid','on_site')),
  employment_type text check (employment_type in ('full_time','part_time','contract','temporary','internship')),
  industry text check (industry in ('software','healthcare','retail','education','finance','manufacturing','cybersecurity')),
  seniority_filter text check (seniority_filter in ('entry','associate','mid_senior','director','executive')),
  date_filter text check (date_filter in ('24h','7d','30d','any')),
  radius_km int check (radius_km in (5,10,25,50,100)),
  has_skill_requirements boolean,
  has_exclusions boolean,
  query_language text not null check (query_language in ('he','en','mixed','unknown')),
  result_state text not null check (result_state in ('indexed','failed','external_unknown','unobserved')),
  total_count int,
  shown_count int,
  direct_count int,
  related_count int generated always as (total_count - direct_count) stored,
  company_count int,
  elapsed_ms int check (elapsed_ms between 0 and 600000),
  unique(search_id,actor_key,is_test),
  foreign key (role_key,family) references carvio_telemetry.advanced_search_roles(role_key,family),
  check ((role_key is null and family='other' and seniority is null) or (role_key is not null and family<>'other')),
  check (country_selection is null or search_country is not null),
  check ((result_state='indexed' and total_count is not null and direct_count is not null and company_count is not null
      and total_count between 0 and 1000000 and (shown_count is null or shown_count between 0 and total_count) and direct_count between 0 and total_count
      and company_count between (case when total_count>0 then 1 else 0 end) and total_count)
      or (result_state<>'indexed' and total_count is null and shown_count is null and direct_count is null and company_count is null))
);

create index advanced_search_facts_report on carvio_telemetry.advanced_search_facts (report_day,search_country,role_key) where not is_test;
alter table carvio_telemetry.advanced_coverage enable row level security;
alter table carvio_telemetry.advanced_search_facts enable row level security;
revoke all on carvio_telemetry.advanced_coverage, carvio_telemetry.advanced_search_facts from public, anon, authenticated, service_role;

create view carvio_telemetry.search_country_analytics as
select f.report_day,f.visitor_country,f.search_country,f.country_selection,
 count(*) as searches,count(distinct f.actor_key) as unique_searchers,
 count(*) filter(where f.result_state='indexed') as index_observations,
 count(*) filter(where f.result_state='indexed' and f.total_count=0) as indexed_zero_matches,
 count(*) filter(where f.result_state='external_unknown') as external_count_unknown,
 count(*) filter(where f.result_state='failed') as technical_failures,
 count(*) filter(where f.result_state='unobserved') as unresolved_outcomes
from carvio_telemetry.advanced_search_facts f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
where not f.is_test
group by f.report_day,f.visitor_country,f.search_country,f.country_selection;

create view carvio_telemetry.search_role_analytics as
select f.report_day,r.canonical_role,f.family,f.seniority,f.query_language,
 count(*) as searches,count(distinct f.actor_key) as unique_searchers,
 count(*) filter(where f.result_state='indexed') as index_observations,
 avg(f.total_count) as avg_index_total,avg(f.shown_count) as avg_index_shown,
 avg(f.direct_count) as avg_index_direct,avg(f.related_count) as avg_index_related,
 avg(f.company_count) as avg_index_companies,
 percentile_cont(0.5) within group(order by f.elapsed_ms) as median_result_processing_ms
from carvio_telemetry.advanced_search_facts f
join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
left join carvio_telemetry.advanced_search_roles r using (role_key)
where not f.is_test
group by f.report_day,r.canonical_role,f.family,f.seniority,f.query_language;

create view carvio_telemetry.search_demand_gaps as
with actor_group as (
 select f.report_day,r.canonical_role,f.family,f.seniority,f.search_country,f.region, f.actor_key,
 count(*) as observed_searches,
 count(*) filter(where f.direct_count=0) as critical_searches,
 count(*) filter(where f.direct_count between 1 and 3) as low_searches,
 count(*) filter(where f.direct_count between 4 and 10) as medium_searches,
 count(*) filter(where f.direct_count between 11 and 30) as good_searches,
 count(*) filter(where f.direct_count>=31) as high_searches,
 max(case when f.direct_count=0 then 2 when f.direct_count between 1 and 3 then 1 else 0 end) as severity
 from carvio_telemetry.advanced_search_facts f
 join carvio_telemetry.advanced_coverage c on c.report_day=f.report_day and c.stream='search' and not c.is_test
 join carvio_telemetry.advanced_search_roles r using (role_key)
 where not f.is_test and f.result_state='indexed' and f.role_key is not null and f.search_country is not null
 group by f.report_day,r.canonical_role,f.family,f.seniority,f.search_country,f.region,f.actor_key
)
select report_day,canonical_role,family,seniority,search_country,region,
 sum(observed_searches)::bigint as observed_searches,count(*) as unique_searchers,
 count(*) filter(where severity>0) as unmet_searchers,
 sum(critical_searches)::bigint as critical_searches,sum(low_searches)::bigint as low_searches,
 sum(medium_searches)::bigint as medium_searches,sum(good_searches)::bigint as good_searches,sum(high_searches)::bigint as high_searches,
 sum(severity) as priority_score
from actor_group
group by report_day,canonical_role,family,seniority,search_country,region
having max(severity)>0;

revoke all on carvio_telemetry.search_country_analytics,carvio_telemetry.search_role_analytics,carvio_telemetry.search_demand_gaps from public, anon, authenticated, service_role;
