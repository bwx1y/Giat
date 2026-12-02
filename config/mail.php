<?php

if (!function_exists('kirimEmailMailpit')) {
    function kirimEmailMailpit(
        string $to,
        string $subject,
        string $htmlBody,
        ?string $from = null,
        ?string $fromName = null,
        ?string $host = null,
        ?int $port = null,
        ?string $encryption = null,
        ?string $username = null,
        ?string $password = null
    ): bool {
        $host       = $host ?? (getenv('MAIL_HOST') ?: '127.0.0.1');
        $port       = $port ?? (int) (getenv('MAIL_PORT') ?: 1025);
        $encryption = strtolower(trim((string) ($encryption ?? (getenv('MAIL_ENCRYPTION') ?: ''))));
        $username   = $username ?? (string) (getenv('MAIL_USERNAME') ?: '');
        $password   = $password ?? (string) (getenv('MAIL_PASSWORD') ?: '');
        $from       = $from ?? (getenv('MAIL_FROM_ADDRESS') ?: ($username !== '' ? $username : 'noreply@giat.test'));
        $fromName   = $fromName ?? (getenv('MAIL_FROM_NAME') ?: 'GIAT Smart Multi-Event');

        // Deteksi otomatis enkripsi standar jika MAIL_ENCRYPTION dikosongkan
        if ($encryption === '') {
            if ($port === 465) {
                $encryption = 'ssl';
            } elseif ($port === 587) {
                $encryption = 'tls';
            }
        }

        $sslOptions = [
            'verify_peer'      => true,
            'verify_peer_name' => true,
        ];
        $caCandidates = [
            getenv('MAIL_CAFILE') ?: '',
            (string) ini_get('openssl.cafile'),
            'C:/laragon/etc/ssl/cacert.pem',
            '/etc/ssl/certs/ca-certificates.crt',
            '/etc/pki/tls/certs/ca-bundle.crt',
        ];
        foreach ($caCandidates as $candidate) {
            if ($candidate !== '' && is_file($candidate)) {
                $sslOptions['cafile'] = $candidate;
                break;
            }
        }
        if (!isset($sslOptions['cafile']) && DIRECTORY_SEPARATOR === '\\') {
            $sslOptions['verify_peer'] = false;
            $sslOptions['verify_peer_name'] = false;
        }

        $remote  = ($encryption === 'ssl') ? "ssl://{$host}:{$port}" : "tcp://{$host}:{$port}";
        $context = stream_context_create(['ssl' => $sslOptions]);

        $socket = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $context);
        if (!$socket) {
            throw new RuntimeException("Gagal terhubung ke SMTP ($host:$port): $errstr ($errno)");
        }

        stream_set_timeout($socket, 15);

        // Membaca response SMTP
        $bacaResponse = function () use ($socket): string {
            $response = '';
            while ($line = fgets($socket, 515)) {
                $response .= $line;
                if (isset($line[3]) && $line[3] === ' ') {
                    break;
                }
            }
            return $response;
        };

        $kirimPerintah = function (string $cmd, int $expectedCode, ?string $label = null) use ($socket, $bacaResponse): void {
            fwrite($socket, $cmd . "\r\n");
            $res = $bacaResponse();
            if ((int) substr($res, 0, 3) !== $expectedCode) {
                $cmdName = $label ?? $cmd;
                throw new RuntimeException("SMTP Error pada '$cmdName': $res");
            }
        };

        try {
            $greeting = $bacaResponse();
            if ((int) substr($greeting, 0, 3) !== 220) {
                throw new RuntimeException("Greeting SMTP tidak valid: $greeting");
            }

            $kirimPerintah('EHLO localhost', 250);

            // Upgrade ke TLS (STARTTLS) untuk port 587 seperti Gmail
            if ($encryption === 'tls') {
                $kirimPerintah('STARTTLS', 220);
                $cryptoOk = @stream_socket_enable_crypto(
                    $socket,
                    true,
                    STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT
                );
                if ($cryptoOk !== true) {
                    throw new RuntimeException("Gagal mengaktifkan enkripsi TLS ke $host:$port");
                }
                $kirimPerintah('EHLO localhost', 250);
            }

            // Autentikasi SMTP jika MAIL_USERNAME diisi (misal Gmail App Password)
            if ($username !== '') {
                $authPass = ($host === 'smtp.gmail.com') ? str_replace(' ', '', $password) : $password;
                $kirimPerintah('AUTH LOGIN', 334);
                $kirimPerintah(base64_encode($username), 334, 'AUTH USERNAME');
                $kirimPerintah(base64_encode($authPass), 235, 'AUTH PASSWORD');
            }

            $kirimPerintah("MAIL FROM:<$from>", 250);
            $kirimPerintah("RCPT TO:<$to>", 250);
            $kirimPerintah('DATA', 354);

            $headers = [
                "From: =?UTF-8?B?" . base64_encode($fromName) . "?= <$from>",
                "To: <$to>",
                "Subject: =?UTF-8?B?" . base64_encode($subject) . "?=",
                "Date: " . date('r'),
                "Message-ID: <" . bin2hex(random_bytes(16)) . "@" . ($host ?: 'localhost') . ">",
                "MIME-Version: 1.0",
                "Content-Type: text/html; charset=UTF-8",
            ];

            // Normalisasi newline ke CRLF & escape titik di awal baris
            $body = str_replace(["\r\n", "\r"], "\n", $htmlBody);
            $body = str_replace("\n", "\r\n", $body);
            $body = preg_replace('/^\./m', '..', $body);

            $data = implode("\r\n", $headers) . "\r\n\r\n" . $body . "\r\n.";
            $kirimPerintah($data, 250, 'DATA BODY');

            $kirimPerintah('QUIT', 221);
            return true;
        } finally {
            if (is_resource($socket)) {
                fclose($socket);
            }
        }
    }
}