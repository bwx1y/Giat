<?php

global $applicationDb;
require_once dirname(__DIR__, 6) . '/config/mail.php';

$eventId   = (int) ($_GET['id'] ?? 0);
$meetingId = (int) ($_GET['meeting_id'] ?? 0);

if (!function_exists('qr_data_dir')) {
    function qr_data_dir(): string
    {
        $dir = dirname(__DIR__, 6) . '/data';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }
        return $dir;
    }

    function qr_code_path(int $meetingId): string
    {
        return qr_data_dir() . '/qr_' . $meetingId . '.txt';
    }

    function qr_used_path(): string
    {
        return qr_data_dir() . '/used_codes.txt';
    }

    function qr_used_codes(): array
    {
        $fh = @fopen(qr_used_path(), 'r');
        if ($fh === false) {
            return [];
        }
        flock($fh, LOCK_SH);
        $contents = (string) stream_get_contents($fh);
        flock($fh, LOCK_UN);
        fclose($fh);

        $codes = [];
        foreach (explode("\n", $contents) as $line) {
            $line = trim($line);
            if ($line !== '') {
                $codes[$line] = true;
            }
        }
        return $codes;
    }

    function qr_current_code(int $meetingId): string
    {
        $fh = @fopen(qr_code_path($meetingId), 'r');
        if ($fh === false) {
            return '';
        }
        flock($fh, LOCK_SH);
        $code = trim((string) stream_get_contents($fh));
        flock($fh, LOCK_UN);
        fclose($fh);
        return $code;
    }

    function qr_token_ttl(): int
    {
        $ttl = (int) (getenv('QR_TOKEN_TTL') ?: 0);
        return $ttl > 0 ? $ttl : 300;
    }

    /**
     * Toleransi setelah exp agar pemindaian tepat di detik terakhir tidak gagal.
     */
    function qr_token_grace(): int
    {
        return 30;
    }

    /**
     * Verifikasi token QR (tanda tangan HS256 + exp + kepemilikan event/meeting).
     *
     * @param int $leeway Toleransi detik setelah exp. Penyajian token (GET) memakai 0
     *                    agar QR berganti tepat saat kedaluwarsa; penerimaan scan (POST)
     *                    memakai qr_token_grace() untuk menoleransi jeda pindai→kirim.
     */
    function qr_token_claims(string $token, int $eventId, int $meetingId, int $leeway = 0): ?array
    {
        $claims = jwt_decode($token, null, $leeway);
        if (!is_array($claims)) {
            return null;
        }
        if ((int) ($claims['ev'] ?? 0) !== $eventId || (int) ($claims['mt'] ?? 0) !== $meetingId) {
            return null;
        }
        return $claims;
    }

    /**
     * Token aktif untuk meeting: kosong bila belum ada, sudah terpakai, atau kedaluwarsa.
     */
    function qr_valid_code(int $meetingId, int $eventId): string
    {
        $code = qr_current_code($meetingId);
        if ($code === '' || isset(qr_used_codes()[$code])) {
            return '';
        }
        return qr_token_claims($code, $eventId, $meetingId) === null ? '' : $code;
    }

    function qr_generate_code(int $meetingId, int $eventId): string
    {
        $path   = qr_code_path($meetingId);
        $handle = fopen($path, 'c+');
        if ($handle === false) {
            throw new RuntimeException('Gagal membuka file kode QR');
        }

        flock($handle, LOCK_EX);
        try {
            $used    = qr_used_codes();
            $current = trim((string) stream_get_contents($handle));

            // Loop lain (tab PIC kedua) mungkin sudah membuat kode baru.
            if (
                $current !== ''
                && !isset($used[$current])
                && qr_token_claims($current, $eventId, $meetingId) !== null
            ) {
                return $current;
            }

            $token = jwt_encode([
                'ev' => $eventId,
                'mt' => $meetingId,
            ], null, qr_token_ttl());

            ftruncate($handle, 0);
            rewind($handle);
            fwrite($handle, $token);
            fflush($handle);
            return $token;
        } finally {
            flock($handle, LOCK_UN);
            fclose($handle);
        }
    }

    function qr_mark_used(string $code): void
    {
        file_put_contents(qr_used_path(), $code . "\n", FILE_APPEND | LOCK_EX);
    }
        function qr_otp_path(int $meetingId, int $userId): string
    {
        return qr_data_dir() . '/qr_otp_' . $meetingId . '_' . $userId . '.json';
    }

    function qr_json(array $payload, int $status = 200): void
    {
        http_response_code($status);
        header('Content-Type: application/json');
        echo json_encode($payload);
        exit;
    }
}

if (!is_logged_in()) {
    qr_json(['status' => 'error', 'message' => 'Login diperlukan'], 401);
}

if ($eventId <= 0 || $meetingId <= 0) {
    qr_json(['status' => 'error', 'message' => 'Event atau meeting tidak valid'], 400);
}

$meetingStmt = $applicationDb->prepare("
    SELECT meeting_id FROM meetings WHERE meeting_id = :meeting_id AND event_id = :event_id
");
$meetingStmt->execute(['meeting_id' => $meetingId, 'event_id' => $eventId]);
if (!$meetingStmt->fetchColumn()) {
    qr_json(['status' => 'error', 'message' => 'Meeting tidak ditemukan pada event ini'], 404);
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (!has_role('Admin') && (user_role_event($eventId)['role'] ?? null) !== 'Admin') {
        qr_json(['status' => 'error', 'message' => 'Forbidden'], 403);
    }

    header('Cache-Control: no-store');

    try {
        $code = qr_valid_code($meetingId, $eventId);
        if ($code === '') {
            $code = qr_generate_code($meetingId, $eventId);
        }
    } catch (Throwable $e) {
        qr_json(['status' => 'error', 'message' => $e->getMessage()], 500);
    }

    qr_json([
        'status' => 'success',
        'data'   => [
            'code'       => $code,
            'meeting_id' => $meetingId,
            'event_id'   => $eventId,
        ],
    ]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $rawBody = trim((string) file_get_contents('php://input'));
    if ($rawBody !== '' && empty($_POST)) {
        $data = json_decode($rawBody, true);
        if (json_last_error() !== JSON_ERROR_NONE || !is_array($data)) {
            qr_json(['status' => 'error', 'message' => 'Format JSON tidak valid'], 400);
        }
    } else {
        $data = $_POST;
    }

    $userId = (int) ($_SESSION['user_id'] ?? 0);
    if ($userId <= 0) {
        qr_json(['status' => 'error', 'message' => 'Login diperlukan'], 401);
    }

    $enrollStmt = $applicationDb->prepare(
        'SELECT user_event_id FROM user_events WHERE user_id = :user_id AND event_id = :event_id AND deleted_at IS NULL LIMIT 1'
    );
    $enrollStmt->execute(['user_id' => $userId, 'event_id' => $eventId]);
    $userEventId = (int) $enrollStmt->fetchColumn();
    if ($userEventId <= 0) {
        qr_json(['status' => 'error', 'message' => 'Anda tidak terdaftar pada event ini'], 403);
    }

    if (!has_role('Member')) {
        qr_json(['status' => 'error', 'message' => 'Hanya anggota yang dapat melakukan presensi'], 403);
    }

    $action   = strtolower(trim((string) ($data['action'] ?? '')));
    $otpInput = trim((string) ($data['otp'] ?? $data['verification_code'] ?? $data['pin'] ?? ''));
    $rawCode  = trim((string) ($data['code'] ?? ''));

    // Deteksi Tahap 2 (Verifikasi 5 Angka dari Email)
    $isVerifyStep = ($action === 'verify')
        || ($otpInput !== '')
        || ($action === '' && preg_match('/^\d{5}$/', $rawCode) === 1);

    if ($isVerifyStep) {
        $pin = $otpInput !== '' ? $otpInput : $rawCode;
        if (preg_match('/^\d{5}$/', $pin) !== 1) {
            qr_json(['status' => 'error', 'message' => 'Kode verifikasi harus terdiri dari 5 angka'], 400);
        }

        $existingStmt = $applicationDb->prepare("
            SELECT user_meeting_id FROM user_meetings
            WHERE user_event_id = :user_event_id AND meeting_id = :meeting_id AND deleted_at IS NULL
            LIMIT 1
        ");
        $existingStmt->execute(['user_event_id' => $userEventId, 'meeting_id' => $meetingId]);
        if ($existingStmt->fetchColumn()) {
            @unlink(qr_otp_path($meetingId, $userId));
            qr_json(['status' => 'error', 'message' => 'Anda sudah tercatat presensi pada meeting ini'], 409);
        }

        $otpPath = qr_otp_path($meetingId, $userId);
        if (!is_file($otpPath)) {
            qr_json(['status' => 'error', 'message' => 'Belum ada sesi scan QR aktif. Silakan scan QR terlebih dahulu'], 404);
        }

        $otpHandle = @fopen($otpPath, 'r');
        if ($otpHandle === false) {
            qr_json(['status' => 'error', 'message' => 'Gagal membaca data kode verifikasi'], 500);
        }

        flock($otpHandle, LOCK_SH);
        $otpRaw = (string) stream_get_contents($otpHandle);
        flock($otpHandle, LOCK_UN);
        fclose($otpHandle);

        $otpState = json_decode($otpRaw, true);
        if (!is_array($otpState) || empty($otpState['otp'])) {
            @unlink($otpPath);
            qr_json(['status' => 'error', 'message' => 'Sesi verifikasi tidak valid. Silakan scan QR ulang'], 400);
        }

        if (time() > (int) ($otpState['expires_at'] ?? 0)) {
            @unlink($otpPath);
            qr_json(['status' => 'error', 'message' => 'Kode verifikasi sudah kedaluwarsa. Silakan scan QR ulang'], 410);
        }

        if (!hash_equals((string) $otpState['otp'], $pin)) {
            qr_json(['status' => 'error', 'message' => 'Kode verifikasi 5 angka tidak sesuai. Silakan cek kembali email Anda'], 422);
        }

        try {
            $insertStmt = $applicationDb->prepare("
                INSERT INTO user_meetings (user_event_id, meeting_id, attendance_method, code)
                VALUES (:user_event_id, :meeting_id, 'Qr', :code)
                RETURNING user_meeting_id
            ");
            $insertStmt->execute([
                'user_event_id' => $userEventId,
                'meeting_id'    => $meetingId,
                'code'          => $pin,
            ]);
            $attendanceId = (int) $insertStmt->fetchColumn();
        } catch (PDOException $e) {
            if ($e->getCode() === '23505') {
                @unlink($otpPath);
                qr_json(['status' => 'error', 'message' => 'Anda sudah tercatat presensi pada meeting ini'], 409);
            }

            write_log('Gagal menyimpan presensi QR: ' . $e->getMessage(), 'ERROR', [
                'user_id'       => $userId,
                'user_event_id' => $userEventId,
                'meeting_id'    => $meetingId,
            ]);
            qr_json(['status' => 'error', 'message' => 'Gagal menyimpan presensi'], 500);
        }

        @unlink($otpPath);

        // Konsumsi kode QR HANYA setelah presensi terverifikasi: layar PIC berganti QR.
        $verifiedQr = (string) ($otpState['qr_code'] ?? '');
        if ($verifiedQr !== '') {
            if (!isset(qr_used_codes()[$verifiedQr])) {
                qr_mark_used($verifiedQr);
            }
            $qrHandle = @fopen(qr_code_path($meetingId), 'c+');
            if ($qrHandle !== false) {
                flock($qrHandle, LOCK_EX);
                if (trim((string) stream_get_contents($qrHandle)) === $verifiedQr) {
                    ftruncate($qrHandle, 0);
                    fflush($qrHandle);
                }
                flock($qrHandle, LOCK_UN);
                fclose($qrHandle);
            }
        }

        qr_json([
            'status'  => 'success',
            'message' => 'Presensi berhasil diverifikasi',
            'data'    => [
                'attendance_id'     => $attendanceId,
                'user_id'           => $userId,
                'meeting_id'        => $meetingId,
                'attendance_method' => 'Qr',
            ],
        ], 201);
    }

    // Tahap 1: Scan QR & Kirim Kode 5 Angka ke Email Member
    if ($rawCode === '') {
        qr_json(['status' => 'error', 'message' => 'Field code wajib diisi'], 400);
    }

    // Token harus bertanda tangan sah dan belum lewat masa berlaku (toleransi singkat).
    if (qr_token_claims($rawCode, $eventId, $meetingId, qr_token_grace()) === null) {
        qr_json(['status' => 'error', 'message' => 'Kode QR tidak valid atau sudah kedaluwarsa'], 409);
    }

    $handle = fopen(qr_code_path($meetingId), 'c+');
    if ($handle === false) {
        qr_json(['status' => 'error', 'message' => 'Gagal membaca kode QR'], 500);
    }

    flock($handle, LOCK_EX);
    $current = trim((string) stream_get_contents($handle));

    $release = static function () use (&$handle): void {
        if ($handle) {
            flock($handle, LOCK_UN);
            fclose($handle);
            $handle = null;
        }
    };

    $reject = static function () use (&$handle, &$release): void {
        $release();
    };

    if ($current === '' || !hash_equals($current, $rawCode)) {
        $reject();
        qr_json(['status' => 'error', 'message' => 'Kode QR tidak valid atau sudah digunakan'], 409);
    }

    if (isset(qr_used_codes()[$rawCode])) {
        $reject();
        qr_json(['status' => 'error', 'message' => 'Kode QR tidak valid atau sudah digunakan'], 409);
    }

    // Jangan tahan lock file selama query DB + kirim email.
    $release();

    $existingStmt = $applicationDb->prepare("
        SELECT user_meeting_id FROM user_meetings
        WHERE user_event_id = :user_event_id AND meeting_id = :meeting_id AND deleted_at IS NULL
        LIMIT 1
    ");
    $existingStmt->execute(['user_event_id' => $userEventId, 'meeting_id' => $meetingId]);
    if ($existingStmt->fetchColumn()) {
        $reject();
        qr_json(['status' => 'error', 'message' => 'Anda sudah tercatat presensi pada meeting ini'], 409);
    }

    $userStmt = $applicationDb->prepare("
        SELECT full_name, username, email
        FROM users
        WHERE user_id = :id AND deleted_at IS NULL
        LIMIT 1
    ");
    $userStmt->execute(['id' => $userId]);
    $member = $userStmt->fetch(PDO::FETCH_ASSOC);
    if (!$member) {
        $reject();
        qr_json(['status' => 'error', 'message' => 'Data pengguna tidak ditemukan'], 404);
    }

    $recipientEmail = trim((string) ($member['email'] ?? ''));
    if ($recipientEmail === '') {
        $recipientEmail = $member['username'] . '@giat.test';
    }

    $meetingInfoStmt = $applicationDb->prepare("SELECT title FROM meetings WHERE meeting_id = :id LIMIT 1");
    $meetingInfoStmt->execute(['id' => $meetingId]);
    $meetingTitle = (string) ($meetingInfoStmt->fetchColumn() ?: 'Sub Event GIAT');

    // Generate kode random 5 angka (00000 - 99999)
    $otpCode = str_pad((string) random_int(0, 99999), 5, '0', STR_PAD_LEFT);
    $otpPath = qr_otp_path($meetingId, $userId);
    $otpPayload = [
        'otp'        => $otpCode,
        'qr_code'    => $rawCode,
        'user_id'    => $userId,
        'meeting_id' => $meetingId,
        'event_id'   => $eventId,
        'created_at' => time(),
        'expires_at' => time() + 120,
    ];

    if (file_put_contents($otpPath, json_encode($otpPayload), LOCK_EX) === false) {
        $reject();
        qr_json(['status' => 'error', 'message' => 'Gagal menyimpan kode verifikasi sementara'], 500);
    }

    $safeName    = htmlspecialchars((string) ($member['full_name'] ?? $member['username']), ENT_QUOTES, 'UTF-8');
    $safeMeeting = htmlspecialchars($meetingTitle, ENT_QUOTES, 'UTF-8');
    $emailSubject = "Kode Verifikasi Presensi GIAT - {$meetingTitle}";
    $emailHtml = "
        <div style='font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;'>
            <h2 style='color:#0f172a;margin-top:0;'>Verifikasi Presensi GIAT</h2>
            <p style='color:#334155;'>Halo <b>{$safeName}</b>,</p>
            <p style='color:#334155;'>Masukkan kode 5 angka berikut pada perangkat Anda untuk menyelesaikan presensi <b>{$safeMeeting}</b>:</p>
            <div style='background:#f1f5f9;border-radius:8px;padding:16px;text-align:center;font-size:28px;font-weight:700;letter-spacing:8px;color:#1d4ed8;margin:20px 0;'>
                {$otpCode}
            </div>
            <p style='color:#64748b;font-size:12px;'>Kode ini berlaku selama 2 menit dan hanya dapat digunakan satu kali.</p>
        </div>
    ";

    try {
        kirimEmailMailpit(
            to: $recipientEmail,
            subject: $emailSubject,
            htmlBody: $emailHtml
        );
    } catch (Throwable $e) {
        @unlink($otpPath);
        $reject();
        write_log('Gagal mengirim email OTP presensi: ' . $e->getMessage(), 'ERROR', [
            'user_id'    => $userId,
            'meeting_id' => $meetingId,
            'email'      => $recipientEmail,
        ]);
        qr_json(['status' => 'error', 'message' => 'Gagal mengirim kode verifikasi ke email: ' . $e->getMessage()], 500);
    }

    // Kode QR TIDAK dikonsumsi di sini — baru dikonsumsi setelah OTP terverifikasi,
    // agar anggota lain masih bisa scan QR yang sama sebelum presensi tercatat.
    qr_json([
        'status'  => 'pending_verification',
        'step'    => 'verify_otp',
        'message' => 'Kode verifikasi 5 angka telah dikirim ke email Anda',
        'data'    => [
            'email'      => $recipientEmail,
            'user_id'    => $userId,
            'meeting_id' => $meetingId,
            'event_id'   => $eventId,
            'expires_in' => 120,
        ],
    ], 200);
}

qr_json(['status' => 'error', 'message' => 'Method tidak didukung'], 405);