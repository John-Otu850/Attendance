-- Create database
CREATE DATABASE IF NOT EXISTS student_attendance CHARACTER SET utf8 COLLATE utf8_general_ci;
USE student_attendance;

-- Create students table
CREATE TABLE IF NOT EXISTS students (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id VARCHAR(20) UNIQUE NOT NULL,
    first_name VARCHAR(50) NOT NULL,
    last_name VARCHAR(50) NOT NULL,
    email VARCHAR(100),
    phone VARCHAR(20),
    date_of_birth DATE,
    profile_picture VARCHAR(255),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Create classes table
CREATE TABLE IF NOT EXISTS classes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    class_name VARCHAR(100) NOT NULL,
    class_code VARCHAR(20) UNIQUE NOT NULL,
    description TEXT,
    schedule VARCHAR(100),
    teacher_name VARCHAR(100),
    status ENUM('active', 'inactive') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create attendance table
CREATE TABLE IF NOT EXISTS attendance (
    id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    class_id INT NOT NULL,
    attendance_date DATE NOT NULL,
    status ENUM('present', 'absent', 'late', 'excused') DEFAULT 'present',
    notes TEXT,
    recorded_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
    UNIQUE KEY unique_attendance (student_id, class_id, attendance_date)
);

-- Create indexes for better performance
CREATE INDEX idx_student_id ON students(student_id);
CREATE INDEX idx_class_code ON classes(class_code);
CREATE INDEX idx_attendance_date ON attendance(attendance_date);
CREATE INDEX idx_student_class_date ON attendance(student_id, class_id, attendance_date);

-- Insert sample data
INSERT INTO students (student_id, first_name, last_name, email, phone, date_of_birth, status) VALUES
('STU001', 'John', 'Doe', 'john.doe@example.com', '123-456-7890', '2002-05-15', 'active'),
('STU002', 'Jane', 'Smith', 'jane.smith@example.com', '123-456-7891', '2001-08-22', 'active'),
('STU003', 'Mike', 'Johnson', 'mike.johnson@example.com', '123-456-7892', '2003-03-10', 'active'),
('STU004', 'Sarah', 'Williams', 'sarah.williams@example.com', '123-456-7893', '2002-11-05', 'active');

INSERT INTO classes (class_name, class_code, description, schedule, teacher_name, status) VALUES
('Mathematics 101', 'MATH101', 'Basic Mathematics Course', 'Mon/Wed/Fri 9:00-10:30', 'Dr. Alan Mathews', 'active'),
('English Literature', 'ENG201', 'Classic English Literature', 'Tue/Thu 10:00-11:30', 'Prof. Emily Watson', 'active'),
('Computer Science', 'CS101', 'Introduction to Programming', 'Mon/Wed 14:00-15:30', 'Dr. Robert Chen', 'active');

INSERT INTO attendance (student_id, class_id, attendance_date, status, recorded_by) VALUES
(1, 1, CURDATE(), 'present', 'System'),
(2, 1, CURDATE(), 'present', 'System'),
(3, 1, CURDATE(), 'absent', 'System'),
(4, 1, CURDATE(), 'late', 'System'),
(1, 2, CURDATE(), 'present', 'System'),
(2, 2, CURDATE(), 'absent', 'System'),
(3, 2, CURDATE(), 'present', 'System'),
(4, 2, CURDATE(), 'present', 'System');