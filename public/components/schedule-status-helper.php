<?php

if (!function_exists('compute_schedule_status')) {
    /**
     * Hitung status jadwal ('Not started', 'in progress', 'Done') berdasarkan start_date & end_date di sisi FE.
     */
    function compute_schedule_status(
        ?string $startValue,
        ?string $endValue,
        ?string $fallback = 'Not started',
        bool $endOfDayIfMidnight = false
    ): string {
        $parse = static function (?string $val, bool $isEnd) use ($endOfDayIfMidnight): ?int {
            if ($val === null || trim($val) === '') {
                return null;
            }
            if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})(?:[T\s](\d{2}):(\d{2})(?::(\d{2}))?)?/', trim($val), $m)) {
                return null;
            }
            $year = (int) $m[1];
            $mon  = (int) $m[2];
            $day  = (int) $m[3];
            $hasTime = isset($m[4], $m[5]) && $m[4] !== '' && $m[5] !== '';

            if ($hasTime) {
                $h = (int) $m[4];
                $i = (int) $m[5];
                $s = isset($m[6]) && $m[6] !== '' ? (int) $m[6] : 0;
                if ($isEnd && $endOfDayIfMidnight && $h === 0 && $i === 0 && $s === 0) {
                    return mktime(23, 59, 59, $mon, $day, $year);
                }
                return mktime($h, $i, $s, $mon, $day, $year);
            }

            return $isEnd
                ? mktime(23, 59, 59, $mon, $day, $year)
                : mktime(0, 0, 0, $mon, $day, $year);
        };

        $startTs = $parse($startValue, false);
        $endTs   = $parse($endValue ?: $startValue, true);

        if ($startTs === null && $endTs === null) {
            $raw = strtolower(trim((string) $fallback));
            if ($raw === 'done' || $raw === 'completed' || $raw === 'finished') {
                return 'Done';
            }
            if ($raw === 'in progress' || $raw === 'active') {
                return 'in progress';
            }
            return 'Not started';
        }

        $now = time();
        if ($startTs !== null && $now < $startTs) {
            return 'Not started';
        }
        if ($endTs !== null && $now > $endTs) {
            return 'Done';
        }
        return 'in progress';
    }
}

if (!function_exists('matches_fe_search')) {
    /**
     * Pencarian substring case-insensitive untuk memfilter data di sisi FE.
     */
    function matches_fe_search(string $query, ?string ...$fields): bool
    {
        $needle = trim($query);
        if ($needle === '') {
            return true;
        }
        foreach ($fields as $field) {
            if ($field !== null && $field !== '' && stripos($field, $needle) !== false) {
                return true;
            }
        }
        return false;
    }
}
