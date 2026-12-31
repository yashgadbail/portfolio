<?php
// How many people ride, and how far. Totals per day and nothing else: no addresses, no names, no cookies.
// POST with words from NAMES adds one to each of them. GET answers with all totals as JSON, for index.html beside this file.

const NAMES = array('open', 'phone', 'ride', 'ocean', 'desert', 'jungle', 'scrap', 'city', 'cinema', 'show', 'write', 'ticket', 'test');
const MOST = 1000000; // of one thing on one day: a joker cannot fill the disk or break the page

ini_set('display_errors', '0');
date_default_timezone_set('Asia/Kolkata');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

/** Beside the public folder, where a new version of the site never touches it. If the host does not allow that: in this folder */
function folder()
{
    $root = isset($_SERVER['DOCUMENT_ROOT']) ? rtrim((string) $_SERVER['DOCUMENT_ROOT'], '/') : '';
    $places = array();
    if ($root !== '') {
        $places[] = dirname($root) . '/rider-totals';
    }
    $places[] = __DIR__ . '/kept';
    foreach ($places as $i => $place) {
        if ((@is_dir($place) || @mkdir($place, 0755)) && @is_writable($place)) {
            header('X-Kept: ' . ($i + 1) . ' of ' . count($places));
            return $place;
        }
    }
    return null;
}

/** Everything counted so far, or null if there is a file that cannot be read: it is then left alone, never written over */
function totals($folder)
{
    $file = $folder . '/totals.json';
    if (!file_exists($file)) {
        return array('since' => date('Y-m-d'), 'days' => array());
    }
    $all = json_decode((string) @file_get_contents($file), true);
    return is_array($all) && isset($all['since'], $all['days']) && is_array($all['days']) ? $all : null;
}

/** One visitor after the other: the lock keeps two from writing at once, the renaming keeps a half written file from ever being read */
function add($folder, $words)
{
    $lock = @fopen($folder . '/lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) {
        return false;
    }
    $all = totals($folder);
    $done = false;
    if ($all !== null) {
        $day = date('Y-m-d');
        foreach ($words as $word) {
            $before = isset($all['days'][$day][$word]) ? (int) $all['days'][$day][$word] : 0;
            $all['days'][$day][$word] = min(MOST, $before + 1);
        }
        $next = $folder . '/totals.new';
        $text = json_encode($all);
        $done = $text !== false && @file_put_contents($next, $text) === strlen($text) && @rename($next, $folder . '/totals.json');
    }
    flock($lock, LOCK_UN);
    fclose($lock);
    return $done;
}

$folder = folder();
$method = isset($_SERVER['REQUEST_METHOD']) ? $_SERVER['REQUEST_METHOD'] : 'GET';

if ($method === 'POST') {
    $from = isset($_SERVER['HTTP_SEC_FETCH_SITE']) ? $_SERVER['HTTP_SEC_FETCH_SITE'] : 'same-origin';
    $who = isset($_SERVER['HTTP_USER_AGENT']) ? $_SERVER['HTTP_USER_AGENT'] : '';
    $said = (string) file_get_contents('php://input', false, null, 0, 120);
    $words = array_values(array_unique(array_intersect(explode(' ', trim($said)), NAMES)));
    if ($from !== 'same-origin') {
        http_response_code(403);
    } elseif (!$words || preg_match('/bot|crawl|spider|headless|lighthouse/i', $who)) {
        http_response_code(204);
    } else {
        http_response_code($folder !== null && add($folder, $words) ? 204 : 500);
    }
    exit;
}

$all = $folder !== null ? totals($folder) : null;
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
if ($all === null) {
    http_response_code(500);
    echo '{"error":"The totals cannot be read."}';
    exit;
}
$all['today'] = date('Y-m-d');
$all['days'] = (object) $all['days'];
echo json_encode($all);
