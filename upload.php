<?php
error_reporting(E_ALL);
ini_set('display_errors', 1);

// --- HEADERS ---
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST");
header("Access-Control-Allow-Headers: Content-Type");
header('Content-Type: application/json');

// --- DB ---
$mysqli = new mysqli('localhost', 'root', '', 'test1');
if ($mysqli->connect_error) {
    echo json_encode(["success" => false, "message" => "Connection failed: " . $mysqli->connect_error]);
    exit;
}

function upload_error_message($code)
{
    switch ($code) {
        case UPLOAD_ERR_INI_SIZE:
            return "The uploaded file exceeds upload_max_filesize.";
        case UPLOAD_ERR_FORM_SIZE:
            return "The uploaded file exceeds MAX_FILE_SIZE in the form.";
        case UPLOAD_ERR_PARTIAL:
            return "The file was only partially uploaded.";
        case UPLOAD_ERR_NO_FILE:
            return "No file was uploaded.";
        case UPLOAD_ERR_NO_TMP_DIR:
            return "Missing a temporary folder.";
        case UPLOAD_ERR_CANT_WRITE:
            return "Failed to write file to disk.";
        case UPLOAD_ERR_EXTENSION:
            return "A PHP extension stopped the upload.";
        default:
            return "Unknown upload error.";
    }
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    echo json_encode(["success" => false, "message" => "Invalid request method"]);
    exit;
}

$name = isset($_POST['name']) ? trim($_POST['name']) : '';
if ($name === '') {
    echo json_encode(["success" => false, "message" => "Invalid input: 'name' (person) is required."]);
    exit;
}

if (!isset($_FILES['file'])) {
    echo json_encode(["success" => false, "message" => "No file(s) uploaded. Use field name 'file' or 'file[]'."]);
    exit;
}

// Normalize to arrays so both single and multiple work
$files = $_FILES['file'];
$isMultiple = is_array($files['name']);

$names = $isMultiple ? $files['name'] : [$files['name']];
$tmp_names = $isMultiple ? $files['tmp_name'] : [$files['tmp_name']];
$errors = $isMultiple ? $files['error'] : [$files['error']];

$uploadDir = __DIR__ . '/uploads/';
if (!is_dir($uploadDir) && !mkdir($uploadDir, 0777, true)) {
    echo json_encode(["success" => false, "message" => "Failed to create uploads directory."]);
    exit;
}

// Get or create the person
$mysqli->begin_transaction();
try {
    // Try to find existing person
    $personId = null;
    $find = $mysqli->prepare("SELECT id FROM persons WHERE name = ?");
    $find->bind_param('s', $name);
    $find->execute();
    $find->bind_result($personId);
    if (!$find->fetch()) {
        // Not found, create
        $find->close();
        $ins = $mysqli->prepare("INSERT INTO persons (name) VALUES (?)");
        $ins->bind_param('s', $name);
        if (!$ins->execute()) {
            throw new Exception("Failed to create person: " . $ins->error);
        }
        $personId = $ins->insert_id;
        $ins->close();
    } else {
        $find->close();
    }

    $stmtFile = $mysqli->prepare("INSERT INTO files (person_id, path) VALUES (?, ?)");
    if (!$stmtFile) {
        throw new Exception("Prepare failed for files insert: " . $mysqli->error);
    }

    $results = [];
    for ($i = 0; $i < count($names); $i++) {
        if ($errors[$i] !== UPLOAD_ERR_OK) {
            $results[] = [
                "success" => false,
                "file" => $names[$i],
                "message" => "Upload error: " . upload_error_message($errors[$i])
            ];
            continue;
        }

        $originalName = basename($names[$i]);
        $safeName = time() . '_' . preg_replace("/[^a-zA-Z0-9.\-_]/", "_", $originalName);
        $targetPath = $uploadDir . $safeName;

        if (!move_uploaded_file($tmp_names[$i], $targetPath)) {
            $results[] = [
                "success" => false,
                "file" => $originalName,
                "message" => "Failed to move uploaded file."
            ];
            continue;
        }

        $relativePath = 'uploads/' . $safeName;

        $stmtFile->bind_param('is', $personId, $relativePath);
        if (!$stmtFile->execute()) {
            // cleanup file if DB insert fails
            if (file_exists($targetPath)) {
                unlink($targetPath);
            }
            $results[] = [
                "success" => false,
                "file" => $originalName,
                "message" => "Database insert failed: " . $stmtFile->error
            ];
            continue;
        }

        $results[] = [
            "success" => true,
            "file" => $originalName,
            "person_id" => $personId,
            "path" => $relativePath
        ];
    }

    $stmtFile->close();
    $mysqli->commit();

    echo json_encode([
        "success" => true,
        "person" => ["id" => $personId, "name" => $name],
        "results" => $results
    ]);
} catch (Exception $e) {
    $mysqli->rollback();
    echo json_encode(["success" => false, "message" => $e->getMessage()]);
}
