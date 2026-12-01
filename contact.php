<?php
/**
 * Traitement du formulaire de contact – Digital Lighting Company
 * Répond toujours en JSON : {"ok": bool, "message": string}
 */
define('DLC_APP', true);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store, max-age=0');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');

$config = require __DIR__ . '/config.php';

function respond(bool $ok, string $message, int $code = 200): void {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

$lang = (($_POST['lang'] ?? 'fr') === 'en') ? 'en' : 'fr';
$T = [
    'fr' => [
        'method'  => 'Méthode non autorisée.',
        'ok'      => 'Merci ! Votre demande a bien été envoyée. Nous vous répondrons très vite.',
        'error'   => "Une erreur est survenue lors de l'envoi. Réessayez ou appelez-nous au +216 51 111 101.",
        'invalid' => 'Certains champs sont invalides : ',
        'fast'    => 'Envoi trop rapide, veuillez réessayer.',
        'rate'    => 'Trop de demandes envoyées. Réessayez dans une heure.',
        'consent' => 'Veuillez accepter la politique de confidentialité.',
        'origin'  => 'Requête refusée.',
        'f' => ['name' => 'nom', 'email' => 'email', 'phone' => 'téléphone', 'event_type' => "type d'événement", 'event_date' => 'date', 'message' => 'message'],
        'csub'  => 'Nous avons bien reçu votre demande – Digital Lighting Company',
        'cbody' => "<p>Bonjour %s,</p><p>Merci d'avoir contacté <strong>Digital Lighting Company</strong>. Nous avons bien reçu votre demande et notre équipe vous répondra dans les plus brefs délais.</p><p>Pour toute urgence : <strong>+216 51 111 101</strong></p><p>Cordialement,<br>L'équipe DLC – <em>The Capital of light and magic</em></p>",
    ],
    'en' => [
        'method'  => 'Method not allowed.',
        'ok'      => 'Thank you! Your request has been sent. We will get back to you shortly.',
        'error'   => 'An error occurred while sending. Please try again or call us at +216 51 111 101.',
        'invalid' => 'Some fields are invalid: ',
        'fast'    => 'Sent too quickly, please try again.',
        'rate'    => 'Too many requests. Please try again in an hour.',
        'consent' => 'Please accept the privacy policy.',
        'origin'  => 'Request refused.',
        'f' => ['name' => 'name', 'email' => 'email', 'phone' => 'phone', 'event_type' => 'event type', 'event_date' => 'date', 'message' => 'message'],
        'csub'  => 'We received your request – Digital Lighting Company',
        'cbody' => "<p>Hello %s,</p><p>Thank you for contacting <strong>Digital Lighting Company</strong>. We have received your request and our team will reply as soon as possible.</p><p>For urgent matters: <strong>+216 51 111 101</strong></p><p>Best regards,<br>The DLC team – <em>The Capital of light and magic</em></p>",
    ],
][$lang];

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(false, $T['method'], 405);
}

// --- Sécurité : taille maximale de la requête (20 Ko) ---
if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 20000) {
    respond(false, $T['origin'], 413);
}

// --- Sécurité : la requête doit venir de ce site (protection CSRF) ---
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$host   = $_SERVER['HTTP_HOST'] ?? '';
if ($origin !== '' && strcasecmp((string)parse_url($origin, PHP_URL_HOST), preg_replace('/:\d+$/', '', $host)) !== 0) {
    respond(false, $T['origin'], 403);
}

// --- Anti-spam 1 : champ piège (invisible pour les humains) ---
if (!empty($_POST['website'])) {
    respond(true, $T['ok']);
}

// --- Anti-spam 2 : délai minimal de 3 s entre affichage et envoi ---
$ts = (int)($_POST['ts'] ?? 0);
if ($ts <= 0 || (microtime(true) * 1000 - $ts) < 3000) {
    respond(false, $T['fast'], 400);
}

// --- Nettoyage ---
$clean = fn($v) => trim(str_replace(["\r", "\n", "\0"], ' ', (string)$v));
$name      = $clean($_POST['name'] ?? '');
$email     = $clean($_POST['email'] ?? '');
$phone     = $clean($_POST['phone'] ?? '');
$eventType = $clean($_POST['event_type'] ?? '');
$eventDate = $clean($_POST['event_date'] ?? '');
$message   = trim(str_replace("\0", '', (string)($_POST['message'] ?? '')));

// --- Validation ---
$errors = [];
$len = fn($s) => mb_strlen($s, 'UTF-8');
if ($len($name) < 2 || $len($name) > 100) $errors[] = 'name';
if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $len($email) > 150) $errors[] = 'email';
if ($phone !== '' && ($len($phone) > 30 || !preg_match('/^[0-9+\s\-().]+$/', $phone))) $errors[] = 'phone';
$types = ['concert', 'corporate', 'wedding', 'launch', 'festival', 'other'];
if ($eventType !== '' && !in_array($eventType, $types, true)) $errors[] = 'event_type';
if ($eventDate !== '') {
    $d = DateTime::createFromFormat('Y-m-d', $eventDate);
    if (!$d || $d->format('Y-m-d') !== $eventDate) $errors[] = 'event_date';
}
if ($len($message) < 10 || $len($message) > 5000) $errors[] = 'message';

if (($_POST['consent'] ?? '') !== '1') {
    respond(false, $T['consent'], 422);
}

if ($errors) {
    respond(false, $T['invalid'] . implode(', ', array_map(fn($e) => $T['f'][$e], $errors)), 422);
}

// --- Limite : 5 envois / heure / IP ---
// Confidentialité : l'IP n'est jamais stockée en clair, seulement une empreinte (hash) temporaire
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$rateFile = sys_get_temp_dir() . '/dlc_rate_' . hash('sha256', $ip . '|' . __DIR__ . '|' . date('Y-m-d')) . '.json';
$fp = @fopen($rateFile, 'c+');
if ($fp && flock($fp, LOCK_EX)) {
    $hits = json_decode(stream_get_contents($fp) ?: '[]', true) ?: [];
    $hits = array_values(array_filter($hits, fn($t) => is_int($t) && $t > time() - 3600));
    if (count($hits) >= 5) {
        flock($fp, LOCK_UN); fclose($fp);
        respond(false, $T['rate'], 429);
    }
    $hits[] = time();
    ftruncate($fp, 0); rewind($fp);
    fwrite($fp, json_encode($hits));
    flock($fp, LOCK_UN); fclose($fp);
}

// --- Construction de l'email interne ---
$e = fn($s) => htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
$typeLabels = ['concert' => 'Concert / Spectacle', 'corporate' => 'Événement corporate / Conférence', 'wedding' => 'Mariage / Soirée privée', 'launch' => 'Lancement de produit', 'festival' => 'Festival', 'other' => 'Autre'];
$rows = [
    'Nom'        => $e($name),
    'Email'      => '<a href="mailto:' . $e($email) . '">' . $e($email) . '</a>',
    'Téléphone'  => $phone !== '' ? $e($phone) : '—',
    "Type d'événement" => $eventType !== '' ? $e($typeLabels[$eventType]) : '—',
    'Date'       => $eventDate !== '' ? $e($eventDate) : '—',
    'Langue'     => strtoupper($lang),
    'Message'    => nl2br($e($message)),
];
$html = '<div style="font-family:Arial,sans-serif;color:#111"><h2 style="color:#2f6bff">Nouvelle demande depuis le site web</h2>'
      . '<table cellpadding="8" cellspacing="0" style="border-collapse:collapse;max-width:640px;width:100%">';
foreach ($rows as $k => $v) {
    $html .= '<tr><th align="left" valign="top" style="background:#f2f5ff;border:1px solid #dde3f5;width:170px">' . $k . '</th>'
           . '<td style="border:1px solid #dde3f5">' . $v . '</td></tr>';
}
$html .= '</table><p style="color:#888;font-size:12px">Reçu le ' . date('d/m/Y H:i') . ' – le visiteur a accepté la politique de confidentialité.</p></div>';

$ok = send_mail($config, $config['to'], 'Nouvelle demande – ' . $name, $html, $email, $name);
if (!$ok) {
    error_log('[DLC contact] échec envoi principal pour ' . $email);
    respond(false, $T['error'], 500);
}

// --- Confirmation au visiteur (non bloquante) ---
send_mail($config, $email, $T['csub'], '<div style="font-family:Arial,sans-serif;color:#111">' . sprintf($T['cbody'], $e($name)) . '</div>', $config['to']);

respond(true, $T['ok']);


/* ====================================================================== */

/** Encode un en-tête en UTF-8 (RFC 2047) */
function enc(string $s): string {
    return '=?UTF-8?B?' . base64_encode($s) . '?=';
}

/**
 * Envoie un email HTML via SMTP (si activé) ou via mail().
 * Le From est toujours l'adresse du domaine ; le visiteur est mis en Reply-To.
 */
function send_mail(array $c, string $to, string $subject, string $html, string $replyTo = '', string $replyName = ''): bool {
    $from = $c['from'];
    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/html; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        'From: ' . enc($c['site_name']) . ' <' . $from . '>',
        'Date: ' . date('r'),
        'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . (substr(strrchr($from, '@'), 1) ?: 'localhost') . '>',
    ];
    if ($replyTo !== '') {
        $headers[] = 'Reply-To: ' . ($replyName !== '' ? enc($replyName) . ' ' : '') . '<' . $replyTo . '>';
    }
    $body = chunk_split(base64_encode($html));

    if (!empty($c['smtp']['enabled'])) {
        $all = array_merge(['To: <' . $to . '>', 'Subject: ' . enc($subject)], $headers);
        return smtp_send($c['smtp'], $from, $to, implode("\r\n", $all) . "\r\n\r\n" . $body);
    }
    return @mail($to, enc($subject), $body, implode("\r\n", $headers), '-f' . $from);
}

/** Client SMTP minimal (AUTH LOGIN, SSL ou STARTTLS) */
function smtp_send(array $s, string $from, string $to, string $data): bool {
    $prefix = $s['secure'] === 'ssl' ? 'ssl://' : '';
    $sock = @stream_socket_client($prefix . $s['host'] . ':' . (int)$s['port'], $errno, $errstr, 20);
    if (!$sock) { error_log("[DLC SMTP] connexion : $errstr ($errno)"); return false; }
    stream_set_timeout($sock, 20);

    // Lit une réponse (éventuellement multi-lignes) et vérifie le code attendu
    $expect = function (string $code) use ($sock): bool {
        $resp = '';
        while (($line = fgets($sock, 1024)) !== false) {
            $resp .= $line;
            if (isset($line[3]) && $line[3] === ' ') break;
        }
        if (strncmp($resp, $code, 3) !== 0) { error_log('[DLC SMTP] attendu ' . $code . ', reçu : ' . trim($resp)); return false; }
        return true;
    };
    $cmd = function (string $line, string $code) use ($sock, $expect): bool {
        fwrite($sock, $line . "\r\n");
        return $expect($code);
    };
    $host = $_SERVER['SERVER_NAME'] ?? 'localhost';

    $ok = $expect('220') && $cmd("EHLO $host", '250');
    if ($ok && $s['secure'] === 'tls') {
        $ok = $cmd('STARTTLS', '220')
           && stream_socket_enable_crypto($sock, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)
           && $cmd("EHLO $host", '250');
    }
    $ok = $ok
        && $cmd('AUTH LOGIN', '334')
        && $cmd(base64_encode($s['user']), '334')
        && $cmd(base64_encode($s['pass']), '235')
        && $cmd("MAIL FROM:<$from>", '250')
        && $cmd("RCPT TO:<$to>", '250')
        && $cmd('DATA', '354');
    if ($ok) {
        // Dot-stuffing + terminaison "\r\n.\r\n"
        $data = preg_replace('/^\./m', '..', str_replace(["\r\n", "\n"], ["\n", "\r\n"], $data));
        $ok = $cmd($data . "\r\n.", '250');
    }
    @fwrite($sock, "QUIT\r\n");
    fclose($sock);
    return $ok;
}
