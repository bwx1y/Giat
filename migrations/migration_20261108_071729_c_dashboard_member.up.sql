SELECT cron.schedule('refresh_user_dashboard_stats_hourly', '0 * * * *','REFRESH MATERIALIZED VIEW CONCURRENTLY mv_user_dashboard_member;');
