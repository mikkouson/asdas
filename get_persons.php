<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$mysqli = new mysqli('localhost', 'root', '', 'test1');
if ($mysqli->connect_error) {
    echo json_encode(["success" => false, "message" => "Connection failed: " . $mysqli->connect_error]);
    exit;
}

$personId = isset($_GET['person_id']) ? (int) $_GET['person_id'] : null;

$sql = "
    SELECT 
        p.id AS person_id,
        p.name AS person_name,
        p.created_at AS person_created_at,
        f.id AS file_id,
        f.path AS file_path,
        f.uploaded_at AS file_uploaded_at
    FROM persons p
    LEFT JOIN files f ON f.person_id = p.id
";
$params = [];
$types = "";
if ($personId) {
    $sql .= " WHERE p.id = ? ";
    $types = "i";
    $params[] = $personId;
}
$sql .= " ORDER BY p.id DESC, f.id DESC";

$stmt = $mysqli->prepare($sql);
if (!$stmt) {
    echo json_encode(["success" => false, "message" => "Prepare failed: " . $mysqli->error]);
    exit;
}
if ($personId) {
    $stmt->bind_param($types, ...$params);
}
$stmt->execute();
$result = $stmt->get_result();

/** Build a BASE URL like http://localhost/test */
$scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
$host = $_SERVER['HTTP_HOST'] ?? 'localhost';
$dir = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '')), '/'); // e.g. /test
$BASE = $scheme . '://' . $host . ($dir ? $dir : ''); // http://localhost/test

$grouped = [];
while ($row = $result->fetch_assoc()) {
    $pid = (int) $row['person_id'];
    if (!isset($grouped[$pid])) {
        $grouped[$pid] = [
            "id" => $pid,
            "name" => $row['person_name'],
            "created_at" => $row['person_created_at'],
            "files" => []
        ];
    }

    if (!is_null($row['file_id'])) {
        // file_path is something like "uploads/filename.ext"
        $relative = ltrim($row['file_path'], '/'); // uploads/...
        $fileUrl = $BASE . '/' . $relative;       // http://localhost/test/uploads/...

        $grouped[$pid]["files"][] = [
            "id" => (int) $row['file_id'],
            "path" => $row['file_path'],
            "uploaded_at" => $row['file_uploaded_at'],
            "file_url" => $fileUrl
        ];
    }
}

$stmt->close();
$mysqli->close();

echo json_encode([
    "success" => true,
    "data" => array_values($grouped),
    "base_url" => $BASE
]);
