<?php
require_once '../init.php';

header('Content-Type: application/json');

// Handle different request methods
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        handleGetStudents();
        break;
    case 'POST':
        handleAddStudent();
        break;
    case 'PUT':
        handleUpdateStudent();
        break;
    case 'DELETE':
        handleDeleteStudent();
        break;
    default:
        sendJsonResponse(false, null, 'Method not allowed');
}

function handleGetStudents() {
    global $pdo;
    
    $search = $_GET['search'] ?? '';
    $status = $_GET['status'] ?? '';
    $limit = intval($_GET['limit'] ?? 20);
    $offset = intval($_GET['offset'] ?? 0);
    
    $sql = "SELECT * FROM students WHERE 1=1";
    $params = [];
    
    if (!empty($search)) {
        $sql .= " AND (student_id LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)";
        $searchTerm = "%{$search}%";
        $params = [$searchTerm, $searchTerm, $searchTerm, $searchTerm];
    }
    
    if (!empty($status)) {
        $sql .= " AND status = ?";
        $params[] = $status;
    }
    
    $sql .= " ORDER BY last_name, first_name LIMIT ? OFFSET ?";
    $params[] = $limit;
    $params[] = $offset;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $students = $stmt->fetchAll();
    
    // Get total count for pagination
    $countSql = "SELECT COUNT(*) as total FROM students WHERE 1=1";
    $countParams = [];
    
    if (!empty($search)) {
        $countSql .= " AND (student_id LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)";
        $searchTerm = "%{$search}%";
        $countParams = [$searchTerm, $searchTerm, $searchTerm, $searchTerm];
    }
    
    if (!empty($status)) {
        $countSql .= " AND status = ?";
        $countParams[] = $status;
    }
    
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($countParams);
    $totalCount = $countStmt->fetch()['total'];
    
    sendJsonResponse(true, [
        'students' => $students,
        'total' => $totalCount,
        'limit' => $limit,
        'offset' => $offset
    ]);
}

function handleAddStudent() {
    global $pdo;
    
    // Get POST data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendJsonResponse(false, null, 'Invalid JSON data');
    }
    
    // Validate required fields
    $requiredFields = ['student_id', 'first_name', 'last_name'];
    foreach ($requiredFields as $field) {
        if (empty($input[$field])) {
            sendJsonResponse(false, null, "Field '{$field}' is required");
        }
    }
    
    // Check if student_id already exists
    $stmt = $pdo->prepare("SELECT id FROM students WHERE student_id = ?");
    $stmt->execute([$input['student_id']]);
    if ($stmt->fetch()) {
        sendJsonResponse(false, null, 'Student ID already exists');
    }
    
    // Sanitize input
    $studentId = sanitizeInput($input['student_id']);
    $firstName = sanitizeInput($input['first_name']);
    $lastName = sanitizeInput($input['last_name']);
    $email = !empty($input['email']) ? sanitizeInput($input['email']) : null;
    $phone = !empty($input['phone']) ? sanitizeInput($input['phone']) : null;
    $dob = !empty($input['date_of_birth']) ? $input['date_of_birth'] : null;
    $status = !empty($input['status']) ? sanitizeInput($input['status']) : 'active';
    
    // Validate email if provided
    if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJsonResponse(false, null, 'Invalid email format');
    }
    
    // Handle profile picture if exists
    $profilePicture = null;
    if (!empty($input['profile_picture'])) {
        $profilePicture = $input['profile_picture'];
    }
    
    try {
        $stmt = $pdo->prepare("
            INSERT INTO students (student_id, first_name, last_name, email, phone, date_of_birth, profile_picture, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ");
        
        $result = $stmt->execute([
            $studentId, $firstName, $lastName, $email, $phone, $dob, $profilePicture, $status
        ]);
        
        if ($result) {
            $newId = $pdo->lastInsertId();
            sendJsonResponse(true, ['id' => $newId], 'Student added successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to add student');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleUpdateStudent() {
    global $pdo;
    
    // Get PUT data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing student ID');
    }
    
    $studentId = $input['id'];
    
    // Check if student exists
    $stmt = $pdo->prepare("SELECT id FROM students WHERE id = ?");
    $stmt->execute([$studentId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Student not found');
    }
    
    // Build update query dynamically
    $fields = [];
    $params = [];
    
    $updatableFields = [
        'student_id', 'first_name', 'last_name', 'email', 
        'phone', 'date_of_birth', 'profile_picture', 'status'
    ];
    
    foreach ($updatableFields as $field) {
        if (isset($input[$field])) {
            $fields[] = "{$field} = ?";
            $params[] = sanitizeInput($input[$field]);
        }
    }
    
    if (empty($fields)) {
        sendJsonResponse(false, null, 'No fields to update');
    }
    
    // Validate email if being updated
    if (isset($input['email']) && !filter_var($input['email'], FILTER_VALIDATE_EMAIL)) {
        sendJsonResponse(false, null, 'Invalid email format');
    }
    
    // Check if student_id is being updated and if it already exists
    if (isset($input['student_id'])) {
        $stmt = $pdo->prepare("SELECT id FROM students WHERE student_id = ? AND id != ?");
        $stmt->execute([$input['student_id'], $studentId]);
        if ($stmt->fetch()) {
            sendJsonResponse(false, null, 'Student ID already exists');
        }
    }
    
    $params[] = $studentId; // Add student ID for WHERE clause
    
    try {
        $sql = "UPDATE students SET " . implode(', ', $fields) . " WHERE id = ?";
        $stmt = $pdo->prepare($sql);
        $result = $stmt->execute($params);
        
        if ($result) {
            sendJsonResponse(true, null, 'Student updated successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to update student');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleDeleteStudent() {
    global $pdo;
    
    // Get DELETE data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing student ID');
    }
    
    $studentId = $input['id'];
    
    // Check if student exists
    $stmt = $pdo->prepare("SELECT id FROM students WHERE id = ?");
    $stmt->execute([$studentId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Student not found');
    }
    
    try {
        // Delete student (CASCADE will handle attendance records)
        $stmt = $pdo->prepare("DELETE FROM students WHERE id = ?");
        $result = $stmt->execute([$studentId]);
        
        if ($result) {
            sendJsonResponse(true, null, 'Student deleted successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to delete student');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}
?>