<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json");

$mysqli = new mysqli('localhost', 'root', '', 'try');

if ($mysqli->connect_error) {
    echo json_encode(["success" => false, "message" => "Connection failed: " . $mysqli->connect_error]);
    exit;
}

$sql = "SELECT id, name, created_at FROM persons ORDER BY id DESC";
$result = $mysqli->query($sql);

$persons = [];
if ($result) {
    while ($row = $result->fetch_assoc()) {
        $persons[] = $row;
    }
    echo json_encode([
        "success" => true,
        "data" => $persons
    ]);
} else {
    echo json_encode([
        "success" => false,
        "message" => "Database query failed"
    ]);
}

$mysqli->close();
