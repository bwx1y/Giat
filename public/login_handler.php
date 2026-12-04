<?php

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header("Location: /");
    exit;
}

$redirectTo = $_SERVER['HTTP_REFERER'] ?? '/';

try {
$data = validate([
    'username' => 'required|string',
    'password' => 'required|string',
], $redirectTo);

$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rlKey = hash('sha256', $ip . '|' . strtolower((string) $data['username']));
$rlFile = sys_get_temp_dir() . '/giat_rl_' . $rlKey . '.json';
$now = time();
$rlWindow = 60;
$rlMax = 5;

$rlData = ['attempts' => []];
if (is_file($rlFile)) {
    $raw = @file_get_contents($rlFile);
    $decoded = $raw ? json_decode($raw, true) : null;
    if (is_array($decoded['attempts'] ?? null)) {
        $rlData['attempts'] = array_values(array_filter(
            $decoded['attempts'],
            static fn($t): bool => is_int($t) && ($now - $t) < $rlWindow
        ));
    }
}

if (count($rlData['attempts']) >= $rlMax) {
    http_response_code(429);
    header('Retry-After: ' . $rlWindow);
    exit('Too many login attempts. Please try again later.');
}

global $applicationDb;
if (!$applicationDb instanceof PDO) {
    $applicationDb = require __DIR__ . "/../config/database.php";
}

$stmt = $applicationDb->prepare("SELECT * FROM users WHERE username = :username LIMIT 1");
$stmt->bindParam(':username', $data['username']);
$stmt->execute();

$entity = $stmt->fetch();

if ($entity && password_verify($data['password'], $entity['password'])) {
    if (isset($entity['active']) && !$entity['active']) {
        $_SESSION['field_errors']['username'][] = 'Akun dinonaktifkan.';
        $_SESSION['old_input'] = ['username' => $data['username']];
        header("Location: " . $redirectTo);
        exit;
    }

    // Login berhasil: buang penghitung percobaan dan sisa flash error lama.
    @unlink($rlFile);
    unset($_SESSION['field_errors'], $_SESSION['old_input']);
    set_user_session($entity);
    header("Location: /");
    exit;
}

$rlData['attempts'][] = $now;
@file_put_contents($rlFile, json_encode($rlData), LOCK_EX);

$_SESSION['field_errors']['username'][] = 'Username atau password salah.';
$_SESSION['old_input'] = ['username' => $data['username']];
header("Location: " . $redirectTo);
exit;
} catch (\Throwable $e) {
    http_response_code(400);
    exit('Bad Request');
}