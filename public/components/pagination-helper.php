<?php

/**
 * Membangun metadata pagination standar untuk halaman FE.
 *
 * @return array{page: int, size: int, total: int, totalPages: int}
 */
function build_pagination_meta(int $page, int $size, int $totalItems): array
{
    $safeSize   = max(1, $size);
    $safeTotal  = max(0, $totalItems);
    $totalPages = max(1, (int) ceil($safeTotal / $safeSize));
    $safePage   = min(max(1, $page), $totalPages);

    return [
        'page'       => $safePage,
        'size'       => $safeSize,
        'total'      => $safeTotal,
        'totalPages' => $totalPages,
    ];
}
