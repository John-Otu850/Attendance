<?php
require_once '../init.php';

header('Content-Type: application/json');

// Handle different request methods
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        handleGetClasses();
        break;
    case 'POST':
        handleAddClass();
        break;
    case 'PUT':
        handleUpdateClass();
        break;
    case 'DELETE':
        handleDeleteClass();
        break;
    default:
        sendJsonResponse(false, null, 'Method not allowed');
}

function handleGetClasses() {
    global $pdo;
    
    $search = $_GET['search'] ?? '';
    $status = $_GET['status'] ?? '';
    $limit = intval($_GET['limit'] ?? 20);
    $offset = intval($_GET['offset'] ?? 0);
    
    $sql = "SELECT * FROM classes WHERE 1=1";
    $params = [];
    
    if (!empty($search)) {
        $sql .= " AND (class_name LIKE ? OR class_code LIKE ? OR teacher_name LIKE ?)";
        $searchTerm = "%{$search}%";
        $params = [$searchTerm, $searchTerm, $searchTerm];
    }
    
    if (!empty($status)) {
        $sql .= " AND status = ?";
        $params[] = $status;
    }
    
    $sql .= " ORDER BY class_name LIMIT ? OFFSET ?";
    $params[] = $limit;
    $params[] = $offset;
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $classes = $stmt->fetchAll();
    
    // Get total count for pagination
    $countSql = "SELECT COUNT(*) as total FROM classes WHERE 1=1";
    $countParams = [];
    
    if (!empty($search)) {
        $countSql .= " AND (class_name LIKE ? OR class_code LIKE ? OR teacher_name LIKE ?)";
        $searchTerm = "%{$search}%";
        $countParams = [$searchTerm, $searchTerm, $searchTerm];
    }
    
    if (!empty($status)) {
        $countSql .= " AND status = ?";
        $countParams[] = $status;
    }
    
    $countStmt = $pdo->prepare($countSql);
    $countStmt->execute($countParams);
    $totalCount = $countStmt->fetch()['total'];
    
    sendJsonResponse(true, [
        'classes' => $classes,
        'total' => $totalCount,
        'limit' => $limit,
        'offset' => $offset
    ]);
}

function handleAddClass() {
    global $pdo;
    
    // Get POST data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendJsonResponse(false, null, 'Invalid JSON data');
    }
    
    // Validate required fields
    $requiredFields = ['class_name', 'class_code'];
    foreach ($requiredFields as $field) {
        if (empty($input[$field])) {
            sendJsonResponse(false, null, "Field '{$field}' is required");
        }
    }
    
    // Check if class_code already exists
    $stmt = $pdo->prepare("SELECT id FROM classes WHERE class_code = ?");
    $stmt->execute([$input['class_code']]);
    if ($stmt->fetch()) {
        sendJsonResponse(false, null, 'Class code already exists');
    }
    
    // Sanitize input
    $className = sanitizeInput($input['class_name']);
    $classCode = sanitizeInput($input['class_code']);
    $description = !empty($input['description']) ? sanitizeInput($input['description']) : null;
    $schedule = !empty($input['schedule']) ? sanitizeInput($input['schedule']) : null;
    $teacherName = !empty($input['teacher_name']) ? sanitizeInput($input['teacher_name']) : null;
    $status = !empty($input['status']) ? sanitizeInput($input['status']) : 'active';
    
    try {
        $stmt = $pdo->prepare("
            INSERT INTO classes (class_name, class_code, description, schedule, teacher_name, status) 
            VALUES (?, ?, ?, ?, ?, ?)
        ");
        
        $result = $stmt->execute([
            $className, $classCode, $description, $schedule, $teacherName, $status
        ]);
        
        if ($result) {
            $newId = $pdo->lastInsertId();
            sendJsonResponse(true, ['id' => $newId], 'Class added successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to add class');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleUpdateClass() {
    global $pdo;
    
    // Get PUT data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing class ID');
    }
    
    $classId = $input['id'];
    
    // Check if class exists
    $stmt = $pdo->prepare("SELECT id FROM classes WHERE id = ?");
    $stmt->execute([$classId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Class not found');
    }
    
    // Build update query dynamically
    $fields = [];
    $params = [];
    
    $updatableFields = [
        'class_name', 'class_code', 'description', 
        'schedule', 'teacher_name', 'status'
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
    
    // Check if class_code is being updated and if it already exists
    if (isset($input['class_code'])) {
        $stmt = $pdo->prepare("SELECT id FROM classes WHERE class_code = ? AND id != ?");
        $stmt->execute([$input['class_code'], $classId]);
        if ($stmt->fetch()) {
            sendJsonResponse(false, null, 'Class code already exists');
        }
    }
    
    $params[] = $classId; // Add class ID for WHERE clause
    
    try {
        $sql = "UPDATE classes SET " . implode(', ', $fields) . " WHERE id = ?";
        $stmt = $pdo->prepare($sql);
        $result = $stmt->execute($params);
        
        if ($result) {
            sendJsonResponse(true, null, 'Class updated successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to update class');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleDeleteClass() {
    global $pdo;
    
    // Get DELETE data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing class ID');
    }
    
    $classId = $input['id'];
    
    // Check if class exists
    $stmt = $pdo->prepare("SELECT id FROM classes WHERE id = ?");
    $stmt->execute([$classId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Class not found');
    }
    
    try {
        // Delete class (CASCADE will handle attendance records)
        $stmt = $pdo->prepare("DELETE FROM classes WHERE id = ?");
        $result = $stmt->execute([$classId]);
        
        if ($result) {
            sendJsonResponse(true, null, 'Class deleted successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to delete class');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}
?>