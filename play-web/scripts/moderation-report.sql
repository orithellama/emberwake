-- Private operator query for migration 004. No stored view or grants.
-- One validation event already represents repeated invalid actions.
-- Show distinct reporting pilots as a count only.
begin transaction read only;
with recent as (
  select subject as pilot_id,
         max(at) as last_incident,
         count(*) filter (where kind='report') as reports,
         count(distinct actor) filter (where kind='report') as reporters,
         array_agg(distinct reason order by reason) filter (where kind='report') as reasons,
         count(*) filter (where kind='validation') as validation_incidents,
         count(*) filter (where not reviewed) as awaiting_review
    from emberwake.safety_events
   where at >= now() - interval '7 days'
   group by subject
), active_mutes as (
  select pilot_id, until_at from emberwake.chat_mutes where until_at > now()
)
select pilot_id, last_incident,
       coalesce(reports,0) as reports, coalesce(reporters,0) as reporters, reasons,
       coalesce(validation_incidents,0) as validation_incidents,
       coalesce(awaiting_review,0) as awaiting_review,
       until_at is not null as muted, until_at as muted_until
  from recent full join active_mutes using (pilot_id)
 order by awaiting_review desc, validation_incidents desc, last_incident desc nulls last, pilot_id;
commit;
