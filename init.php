<?php
require_once 'config.php';

// Helper function to send JSON response
function sendJsonResponse($success, $data = null, $message = '') {
    header('Content-Type: application/json');
    echo json_encode([
        'success' => $success,
        'data' => $data,
        'message' => $message
    ]);
    exit;
}

// Helper function to validate and sanitize input
function sanitizeInput($data) {
    if (is_array($data)) {
        return array_map('sanitizeInput', $data);
    }
    return htmlspecialchars(trim($data), ENT_QUOTES, 'UTF-8');
}

// Helper function to check if student exists
function studentExists($studentId) {
    global $pdo;
    $stmt = $pdo->prepare("SELECT id FROM students WHERE student_id = ? OR id = ?");
    $stmt->execute([$studentId, $studentId]);
    return $stmt->fetch() !== false;
}

// Helper function to check if class exists
function classExists($classId) {
    global $pdo;
    $stmt = $pdo->prepare("SELECT id FROM classes WHERE class_code = ? OR id = ?");
    $stmt->execute([$classId, $classId]);
    return $stmt->fetch() !== false;
}

// Helper function to get student ID by student_id or ID
function getStudentId($identifier) {
    global $pdo;
    $stmt = $pdo->prepare("SELECT id FROM students WHERE student_id = ? OR id = ?");
    $stmt->execute([$identifier, $identifier]);
    $result = $stmt->fetch();
    return $result ? $result['id'] : null;
}

// Helper function to get class ID by class_code or ID
function getClassId($identifier) {
    global $pdo;
    $stmt = $pdo->prepare("SELECT id FROM classes WHERE class_code = ? OR id = ?");
    $stmt->execute([$identifier, $identifier]);
    $result = $stmt->fetch();
    return $result ? $result['id'] : null;
}
?>