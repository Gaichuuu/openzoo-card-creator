<?php

header('Content-Type: application/json; charset=utf-8');

function fail(int $code, string $error): void {
  http_response_code($code);
  echo json_encode(['error' => $error]);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method not allowed');

$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$referer = $_SERVER['HTTP_REFERER'] ?? '';
$allowedOrigin = 'https://openzootcg.com';
$isLocalhost = str_contains($origin, 'localhost') || str_contains($referer, 'localhost');
if (!$isLocalhost && $origin !== $allowedOrigin && !str_starts_with($referer, $allowedOrigin)) fail(403, 'Forbidden');

$raw = file_get_contents('php://input', false, null, 0, 20001);
if ($raw === false || strlen($raw) > 20000) fail(413, 'Report too large');
$input = json_decode($raw, true);
if (!is_array($input)) fail(400, 'Invalid JSON');

// One line of plain text
function clean($value, int $max): string {
  if (!is_scalar($value)) return '';
  $text = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', ' ', (string)$value) ?? '';
  $text = str_replace(['```', '@'], ["'''", "@\u{200B}"], $text);
  return mb_substr(trim($text), 0, $max);
}

$description = clean($input['description'] ?? '', 2000);
if (mb_strlen($description) < 5) fail(400, 'Description required');

// Max 5 reports per 10 minutes per IP 
$rateLimitDir = sys_get_temp_dir() . '/openzoo-report-rate';
@mkdir($rateLimitDir, 0755, true);
$rateLimitFile = $rateLimitDir . '/' . md5($_SERVER['REMOTE_ADDR'] ?? 'unknown');
$now = time();
$timestamps = [];
if (is_file($rateLimitFile)) {
  $timestamps = array_filter(
    explode("\n", file_get_contents($rateLimitFile)),
    fn($ts) => $ts && (int)$ts > $now - 600
  );
}
if (count($timestamps) >= 5) fail(429, 'Too many requests');
$timestamps[] = $now;
file_put_contents($rateLimitFile, implode("\n", $timestamps));

$config = @include __DIR__ . '/config.php';
$token = is_array($config) ? ($config['github_token'] ?? '') : '';
$repo = is_array($config) ? ($config['github_issues_repo'] ?? '') : '';
if (!$token || !preg_match('#^[\w.-]+/[\w.-]+$#', $repo)) fail(503, 'Reports are not configured');
$apiBase = rtrim($config['github_api_base'] ?? 'https://api.github.com', '/');

$context = is_array($input['context'] ?? null) ? $input['context'] : [];
$fields = [
  'Game version' => 'game_version', 'Mode' => 'match_mode', 'Player deck' => 'player_deck',
  'Opponent deck' => 'opponent_deck', 'Round' => 'round', 'Turn' => 'turn', 'Phase' => 'phase',
  'Open prompt' => 'selector', 'Player LP' => 'lp_player', 'Opponent LP' => 'lp_opponent',
];
$lines = [];
foreach ($fields as $label => $key) {
  $value = clean($context[$key] ?? '', 80);
  if ($value !== '') $lines[] = "- **{$label}:** {$value}";
}
$browser = clean($input['browser'] ?? '', 300);
if ($browser !== '') $lines[] = "- **Browser:** {$browser}";
$screen = clean($input['screen'] ?? '', 20);
if ($screen !== '') $lines[] = "- **Window:** {$screen}";

$log = [];
if (is_array($context['log'] ?? null)) {
  foreach (array_slice($context['log'], -20) as $row) {
    $row = clean(is_scalar($row) ? str_replace(["\r", "\n"], ' ', (string)$row) : '', 300);
    if ($row !== '') $log[] = $row;
  }
}

$body = "**Player report from the play page**\n\n" . $description . "\n\n### Match\n\n"
  . ($lines ? implode("\n", $lines) : '- (not in a match)');
if ($log) $body .= "\n\n### Last log lines\n\n```\n" . implode("\n", $log) . "\n```";

$firstLine = trim(strtok($description, "\n"));
$title = '[Player report] ' . mb_substr($firstLine, 0, 70) . (mb_strlen($firstLine) > 70 ? '…' : '');

$issue = ['title' => $title, 'body' => $body];
$labels = $config['github_issue_labels'] ?? [];
if (is_array($labels) && $labels) $issue['labels'] = array_values($labels);

$ch = curl_init("{$apiBase}/repos/{$repo}/issues");
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
curl_setopt($ch, CURLOPT_POST, true);
curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($issue, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE));
curl_setopt($ch, CURLOPT_HTTPHEADER, [
  'Accept: application/vnd.github+json',
  'Authorization: Bearer ' . $token,
  'X-GitHub-Api-Version: 2022-11-28',
  'User-Agent: openzootcg-bug-report',
  'Content-Type: application/json',
]);
curl_setopt($ch, CURLOPT_TIMEOUT, 10);
curl_exec($ch);
$status = curl_getinfo($ch, CURLINFO_HTTP_CODE);

if ($status !== 201) {
  error_log("report-bug: GitHub answered {$status}");
  fail(502, 'Could not file the report');
}

echo json_encode(['ok' => true]);
