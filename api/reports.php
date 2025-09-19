<?php
require_once '../init.php';

header('Content-Type: application/json');

// Handle different request methods
$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'GET') {
    sendJsonResponse(false, null, 'Method not allowed');
}

$action = $_GET['action'] ?? '';

switch ($action) {
    case 'student_summary':
        getStudentAttendanceSummary();
        break;
    case 'class_summary':
        getClassAttendanceSummary();
        break;
    case 'overall_statistics':
        getOverallStatistics();
        break;
    default:
        sendJsonResponse(false, null, 'Invalid action');
}

function getStudentAttendanceSummary() {
    global $pdo;
    
    $studentId = $_GET['student_id'] ?? '';
    $classId = $_GET['class_id'] ?? '';
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';
    
    if (empty($studentId)) {
        sendJsonResponse(false, null, 'Student ID is required');
    }
    
    $studentDbId = getStudentId($studentId);
    if (!$studentDbId) {
        sendJsonResponse(false, null, 'Student not found');
    }
    
    $sql = "
        SELECT 
            s.id,
            s.student_id,
            s.first_name,
            s.last_name,
            COUNT(a.id) as total_classes,
            SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
            SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
            SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
            SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) as excused_count,
            CASE 
                WHEN COUNT(a.id) > 0 
                THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                ELSE 0 
            END as attendance_percentage
        FROM students s
        LEFT JOIN attendance a ON s.id = a.student_id
    ";
    
    $whereClauses = ["s.id = ?"];
    $params = [$studentDbId];
    
    if (!empty($classId)) {
        $classDbId = getClassId($classId);
        if (!$classDbId) {
            sendJsonResponse(false, null, 'Class not found');
        }
        $whereClauses[] = "a.class_id = ?";
        $params[] = $classDbId;
    }
    
    if (!empty($dateFrom)) {
        $whereClauses[] = "a.attendance_date >= ?";
        $params[] = $dateFrom;
    }
    
    if (!empty($dateTo)) {
        $whereClauses[] = "a.attendance_date <= ?";
        $params[] = $dateTo;
    }
    
    $sql .= " WHERE " . implode(" AND ", $whereClauses);
    $sql .= " GROUP BY s.id, s.student_id, s.first_name, s.last_name";
    
    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $summary = $stmt->fetch();
        
        if (!$summary) {
            sendJsonResponse(false, null, 'No attendance data found for this student');
        }
        
        // Get detailed attendance records for the period
        $detailSql = "
            SELECT 
                a.attendance_date,
                a.status,
                a.notes,
                c.class_name,
                c.class_code
            FROM attendance a
            JOIN classes c ON a.class_id = c.id
            WHERE a.student_id = ?
        ";
        
        $detailParams = [$studentDbId];
        
        if (!empty($classId)) {
            $detailSql .= " AND a.class_id = ?";
            $detailParams[] = $classDbId;
        }
        
        if (!empty($dateFrom)) {
            $detailSql .= " AND a.attendance_date >= ?";
            $detailParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $detailSql .= " AND a.attendance_date <= ?";
            $detailParams[] = $dateTo;
        }
        
        $detailSql .= " ORDER BY a.attendance_date DESC";
        
        $detailStmt = $pdo->prepare($detailSql);
        $detailStmt->execute($detailParams);
        $detailedRecords = $detailStmt->fetchAll();
        
        sendJsonResponse(true, [
            'summary' => $summary,
            'detailed_records' => $detailedRecords
        ]);
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function getClassAttendanceSummary() {
    global $pdo;
    
    $classId = $_GET['class_id'] ?? '';
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';
    
    if (empty($classId)) {
        sendJsonResponse(false, null, 'Class ID is required');
    }
    
    $classDbId = getClassId($classId);
    if (!$classDbId) {
        sendJsonResponse(false, null, 'Class not found');
    }
    
    $sql = "
        SELECT 
            c.id,
            c.class_name,
            c.class_code,
            c.teacher_name,
            COUNT(a.id) as total_records,
            SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
            SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
            SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
            SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) as excused_count,
            CASE 
                WHEN COUNT(a.id) > 0 
                THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                ELSE 0 
            END as attendance_percentage,
            COUNT(DISTINCT a.student_id) as total_students
        FROM classes c
        LEFT JOIN attendance a ON c.id = a.class_id
        WHERE c.id = ?
    ";
    
    $params = [$classDbId];
    
    if (!empty($dateFrom)) {
        $sql .= " AND a.attendance_date >= ?";
        $params[] = $dateFrom;
    }
    
    if (!empty($dateTo)) {
        $sql .= " AND a.attendance_date <= ?";
        $params[] = $dateTo;
    }
    
    $sql .= " GROUP BY c.id, c.class_name, c.class_code, c.teacher_name";
    
    try {
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $summary = $stmt->fetch();
        
        if (!$summary) {
            sendJsonResponse(false, null, 'No attendance data found for this class');
        }
        
        // Get attendance by student for this class
        $studentSql = "
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                COUNT(a.id) as total_classes,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
                SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) as excused_count,
                CASE 
                    WHEN COUNT(a.id) > 0 
                    THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                    ELSE 0 
                END as attendance_percentage
            FROM students s
            JOIN attendance a ON s.id = a.student_id
            WHERE a.class_id = ?
        ";
        
        $studentParams = [$classDbId];
        
        if (!empty($dateFrom)) {
            $studentSql .= " AND a.attendance_date >= ?";
            $studentParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $studentSql .= " AND a.attendance_date <= ?";
            $studentParams[] = $dateTo;
        }
        
        $studentSql .= " GROUP BY s.id, s.student_id, s.first_name, s.last_name ORDER BY attendance_percentage DESC, s.last_name, s.first_name";
        
        $studentStmt = $pdo->prepare($studentSql);
        $studentStmt->execute($studentParams);
        $studentRecords = $studentStmt->fetchAll();
        
        sendJsonResponse(true, [
            'summary' => $summary,
            'student_records' => $studentRecords
        ]);
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}

function getOverallStatistics() {
    global $pdo;
    
    $dateFrom = $_GET['date_from'] ?? '';
    $dateTo = $_GET['date_to'] ?? '';
    
    try {
        // Get overall attendance statistics
        $sql = "
            SELECT 
                COUNT(a.id) as total_records,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
                SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
                SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) as excused_count,
                COUNT(DISTINCT a.student_id) as total_students,
                COUNT(DISTINCT a.class_id) as total_classes,
                CASE 
                    WHEN COUNT(a.id) > 0 
                    THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                    ELSE 0 
                END as overall_attendance_percentage
            FROM attendance a
            WHERE 1=1
        ";
        
        $params = [];
        
        if (!empty($dateFrom)) {
            $sql .= " AND a.attendance_date >= ?";
            $params[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $sql .= " AND a.attendance_date <= ?";
            $params[] = $dateTo;
        }
        
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $overallStats = $stmt->fetch();
        
        // Get top 5 most attended students
        $topStudentsSql = "
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                COUNT(a.id) as total_classes,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                CASE 
                    WHEN COUNT(a.id) > 0 
                    THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                    ELSE 0 
                END as attendance_percentage
            FROM students s
            JOIN attendance a ON s.id = a.student_id
            WHERE s.status = 'active'
        ";
        
        $topStudentsParams = [];
        
        if (!empty($dateFrom)) {
            $topStudentsSql .= " AND a.attendance_date >= ?";
            $topStudentsParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $topStudentsSql .= " AND a.attendance_date <= ?";
            $topStudentsParams[] = $dateTo;
        }
        
        $topStudentsSql .= " GROUP BY s.id, s.student_id, s.first_name, s.last_name HAVING total_classes > 0 ORDER BY attendance_percentage DESC, present_count DESC LIMIT 5";
        
        $topStudentsStmt = $pdo->prepare($topStudentsSql);
        $topStudentsStmt->execute($topStudentsParams);
        $topStudents = $topStudentsStmt->fetchAll();
        
        // Get bottom 5 least attended students
        $bottomStudentsSql = "
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                COUNT(a.id) as total_classes,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                CASE 
                    WHEN COUNT(a.id) > 0 
                    THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                    ELSE 0 
                END as attendance_percentage
            FROM students s
            JOIN attendance a ON s.id = a.student_id
            WHERE s.status = 'active'
        ";
        
        $bottomStudentsParams = [];
        
        if (!empty($dateFrom)) {
            $bottomStudentsSql .= " AND a.attendance_date >= ?";
            $bottomStudentsParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $bottomStudentsSql .= " AND a.attendance_date <= ?";
            $bottomStudentsParams[] = $dateTo;
        }
        
        $bottomStudentsSql .= " GROUP BY s.id, s.student_id, s.first_name, s.last_name HAVING total_classes > 0 ORDER BY attendance_percentage ASC, present_count ASC LIMIT 5";
        
        $bottomStudentsStmt = $pdo->prepare($bottomStudentsSql);
        $bottomStudentsStmt->execute($bottomStudentsParams);
        $bottomStudents = $bottomStudentsStmt->fetchAll();
        
        // Get class-wise statistics
        $classStatsSql = "
            SELECT 
                c.class_name,
                c.class_code,
                COUNT(a.id) as total_records,
                SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
                CASE 
                    WHEN COUNT(a.id) > 0 
                    THEN ROUND((SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) * 100.0 / COUNT(a.id)), 2)
                    ELSE 0 
                END as attendance_percentage,
                COUNT(DISTINCT a.student_id) as enrolled_students
            FROM classes c
            JOIN attendance a ON c.id = a.class_id
            WHERE c.status = 'active'
        ";
        
        $classStatsParams = [];
        
        if (!empty($dateFrom)) {
            $classStatsSql .= " AND a.attendance_date >= ?";
            $classStatsParams[] = $dateFrom;
        }
        
        if (!empty($dateTo)) {
            $classStatsSql .= " AND a.attendance_date <= ?";
            $classStatsParams[] = $dateTo;
        }
        
        $classStatsSql .= " GROUP BY c.id, c.class_name, c.class_code ORDER BY attendance_percentage DESC";
        
        $classStatsStmt = $pdo->prepare($classStatsSql);
        $classStatsStmt->execute($classStatsParams);
        $classStats = $classStatsStmt->fetchAll();
        
        sendJsonResponse(true, [
            'overall_statistics' => $overallStats,
            'top_students' => $topStudents,
            'bottom_students' => $bottomStudents,
            'class_statistics' => $classStats
        ]);
    } catch (Exception $e) {
        sendJsonResponse(false, null, 'Database error: ' . $e->getMessage());
    }
}
?>