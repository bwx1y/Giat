SELECT cron.schedule('refresh_attendance_trend_hourly', '0 * * * *','REFRESH MATERIALIZED VIEW CONCURRENTLY mv_attendance_trend_6_months;');
