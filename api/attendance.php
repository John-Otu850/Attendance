<?php
require_once '../init.php';

header('Content-Type: application/json');

// Handle different request methods
$method = $_SERVER['REQUEST_METHOD'];

switch ($method) {
    case 'GET':
        handleGetAttendance();
        break;
    case 'POST':
        handleRecordAttendance();
        break;
    case 'PUT':
        handleUpdateAttendance();
        break;
    case 'DELETE':
        handleDeleteAttendance();
        break;
    default:
        sendJsonResponse(false, null, 'Method not allowed');
}

function handleGetAttendance() {
    global $pdo;
    
    $studentId = $_GET['student_id'] ?? '';
    $classId = $_GET['class_id'] ?? '';
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';
    $status = $_GET['status'] ?? '';
    $limit = intval($_GET['limit'] ?? 50);
    $offset = intval($_GET['offset'] ?? 0);
    
    $sql = "
        SELECT a.*, 
               s.student_id as student_code, 
               s.first_name, 
               s.last_name, 
               c.class_name, 
               c.class_code
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        JOIN classes c ON a.class_id = c.id
        WHERE 1=1
    ";
    $params = [];
    
    if (!empty($studentId)) {
        $studentDbId = getStudentId($studentId);
        if (!$studentDbId) {
            sendJsonResponse(false, null, 'Student not found');
        }
        $sql .= " AND a.student_id = ?";
        $params[] = $studentDbId;
    }
    
    if (!empty($classId)) {
        $classDbId = getClassId($classId);
        if (!$classDbId) {
            sendJsonResponse(false, null, 'Class not found');
        }
        $sql .= " AND a.class_id = ?";
        $params[] = $classDbId;
    }
    
    if (!empty($dateFrom)) {
        $sql .= " AND a.attendance_date >= ?";
        $params[] = $dateFrom;
    }
    
    if (!empty($dateTo)) {
        $sql .= " AND a.attendance_date <= ?";
        $params[] = $dateTo;
    }
    
    if (!empty($status)) {
        $sql .= " AND a.status = ?";
        $params[] = $status;
    }
    
    $sql .= " ORDER BY a.attendance_date DESC, s.last_name, s.first_name LIMIT ? OFFSET ?";
    $params[] = $limit;
    $params[] = $offset;
    
    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $attendanceRecords = $stmt->fetchAll();
        
        // Get total count for pagination
        $countSql = "
            SELECT COUNT(*) as total
            FROM attendance a
            JOIN students s ON a.student_id = s.id
            JOIN classes c ON a.class_id = c.id
            WHERE 1=1
        ";
        $countParams = [];
        
        if (!empty($studentId)) {
            $studentDbId = getStudentId($studentId);
            $countSql .= " AND a.student_id = ?";
            $countParams[] = $studentDbId;
        }
        
        if (!empty($classId)) {
            $classDbId = getClassId($classId);
            $countSql .= " AND a.class_id = ?";
            $countParams[] = $classDbId;
        }
        
        if (!empty($dateFrom)) {
            $countSql .= " AND a.attendance_date >= ?";
            $countParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $countSql .= " AND a.attendance_date <= ?";
            $countParams[] = $dateTo;
        }
        
        if (!empty($status)) {
            $countSql .= " AND a.status = ?";
            $countParams[] = $status;
        }
        
        $countStmt = $pdo->prepare($countSql);
        $countStmt->execute($countParams);
        $totalCount = $countStmt->fetch()['total'];
        
        sendJsonResponse(true, [
            'attendance' => $attendanceRecords,
            'total' => $totalCount,
            'limit' => $limit,
            'offset' => $offset
        ]);
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleRecordAttendance() {
    global $pdo;
    
    // Get POST data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input) {
        sendJsonResponse(false, null, 'Invalid JSON data');
    }
    
    // Validate required fields
    if (empty($input['student_id'])) {
        sendJsonResponse(false, null, 'Student ID is required');
    }
    
    if (empty($input['class_id'])) {
        sendJsonResponse(false, null, 'Class ID is required');
    }
    
    // Get actual database IDs
    $studentDbId = getStudentId($input['student_id']);
    if (!$studentDbId) {
        sendJsonResponse(false, null, 'Student not found');
    }
    
    $classDbId = getClassId($input['class_id']);
    if (!$classDbId) {
        sendJsonResponse(false, null, 'Class not found');
    }
    
    // Set attendance date (default to today)
    $attendanceDate = !empty($input['attendance_date']) ? $input['attendance_date'] : date('Y-m-d');
    
    // Validate attendance date
    if (!strtotime($attendanceDate)) {
        sendJsonResponse(false, null, 'Invalid attendance date');
    }
    
    // Validate status
    $validStatuses = ['present', 'absent', 'late', 'excused'];
    $status = !empty($input['status']) && in_array($input['status'], $validStatuses) ? $input['status'] : 'present';
    
    // Get notes and recorded_by
    $notes = !empty($input['notes']) ? sanitizeInput($input['notes']) : null;
    $recordedBy = !empty($input['recorded_by']) ? sanitizeInput($input['recorded_by']) : 'System';
    
    try {
        // Check if attendance record already exists for this student, class, and date
        $stmt = $pdo->prepare("
            SELECT id FROM attendance 
            WHERE student_id = ? AND class_id = ? AND attendance_date = ?
        ");
        $stmt->execute([$studentDbId, $classDbId, $attendanceDate]);
        $existingRecord = $stmt->fetch();
        
        if ($existingRecord) {
            // Update existing record
            $stmt = $pdo->prepare("
                UPDATE attendance 
                SET status = ?, notes = ?, recorded_by = ? 
                WHERE id = ?
            ");
            $result = $stmt->execute([$status, $notes, $recordedBy, $existingRecord['id']]);
            $message = 'Attendance record updated successfully';
        } else {
            // Insert new record
            $stmt = $pdo->prepare("
                INSERT INTO attendance (student_id, class_id, attendance_date, status, notes, recorded_by) 
                VALUES (?, ?, ?, ?, ?, ?)
            ");
            $result = $stmt->execute([$studentDbId, $classDbId, $attendanceDate, $status, $notes, $recordedBy]);
            $message = 'Attendance recorded successfully';
        }
        
        if ($result) {
            sendJsonResponse(true, null, $message);
        } else {
            sendJsonResponse(false, null, 'Failed to record attendance');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleUpdateAttendance() {
    global $pdo;
    
    // Get PUT data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing attendance ID');
    }
    
    $attendanceId = $input['id'];
    
    // Check if attendance record exists
    $stmt = $pdo->prepare("SELECT id FROM attendance WHERE id = ?");
    $stmt->execute([$attendanceId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Attendance record not found');
    }
    
    // Build update query dynamically
    $fields = [];
    $params = [];
    
    $updatableFields = ['status', 'notes', 'recorded_by', 'attendance_date'];
    
    foreach ($updatableFields as $field) {
        if (isset($input[$field])) {
            if ($field === 'status') {
                $validStatuses = ['present', 'absent', 'late', 'excused'];
                if (!in_array($input[$field], $validStatuses)) {
                    sendJsonResponse(false, null, 'Invalid status value');
                }
            }
            
            if ($field === 'attendance_date' && !strtotime($input[$field])) {
                sendJsonResponse(false, null, 'Invalid attendance date');
            }
            
            $fields[] = "{$field} = ?";
            $params[] = $field === 'notes' || $field === 'recorded_by' ? sanitizeInput($input[$field]) : $input[$field];
        }
    }
    
    if (empty($fields)) {
        sendJsonResponse(false, null, 'No fields to update');
    }
    
    $params[] = $attendanceId; // Add attendance ID for WHERE clause
    
    try {
        $sql = "UPDATE attendance SET " . implode(', ', $fields) . " WHERE id = ?";
        $stmt = $pdo->prepare($sql);
        $result = $stmt->execute($params);
        
        if ($result) {
            sendJsonResponse(true, null, 'Attendance record updated successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to update attendance record');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function handleDeleteAttendance() {
    global $pdo;
    
    // Get DELETE data
    $input = json_decode(file_get_contents('php://input'), true);
    
    if (!$input || empty($input['id'])) {
        sendJsonResponse(false, null, 'Invalid data or missing attendance ID');
    }
    
    $attendanceId = $input['id'];
    
    // Check if attendance record exists
    $stmt = $pdo->prepare("SELECT id FROM attendance WHERE id = ?");
    $stmt->execute([$attendanceId]);
    if (!$stmt->fetch()) {
        sendJsonResponse(false, null, 'Attendance record not found');
    }
    
    try {
        $stmt = $pdo->prepare("DELETE FROM attendance WHERE id = ?");
        $result = $stmt->execute([$attendanceId]);
        
        if ($result) {
            sendJsonResponse(true, null, 'Attendance record deleted successfully');
        } else {
            sendJsonResponse(false, null, 'Failed to delete attendance record');
        }
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}
?>