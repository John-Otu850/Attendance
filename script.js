// Global variables
let currentStudentAttendance = {};

// Wait for DOM to load
document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in
    if (!localStorage.getItem('isLoggedIn')) {
        window.location.href = 'index.html';
        return;
    }
    
    // Set current user
    document.getElementById('currentUser').textContent = localStorage.getItem('username') || 'User';
    
    // Initialize date inputs with today's date
    const today = new Date().toISOString().split('T')[0];
    const dateInputs = document.querySelectorAll('input[type="date"]');
    dateInputs.forEach(input => {
        if (input.id === 'attendanceDate' || input.id === 'reportDateTo') {
            input.value = today;
        }
    });
    
    // Set default date from (30 days ago)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    document.getElementById('reportDateFrom').value = thirtyDaysAgo.toISOString().split('T')[0];
    
    // Initialize the application
    initApp();
    
    // Load initial data
    loadDashboardData();
    loadClassesForAttendance();
    loadStudentsForReports();
    loadClassesForReports();
});

// Initialize application
function initApp() {
    // Sidebar navigation
    const navItems = document.querySelectorAll('.sidebar-menu li');
    navItems.forEach(item => {
        item.addEventListener('click', function() {
            // Remove active class from all items
            navItems.forEach(navItem => navItem.classList.remove('active'));
            
            // Add active class to clicked item
            this.classList.add('active');
            
            // Show corresponding page
            const pageId = this.getAttribute('data-page');
            showPage(pageId);
        });
    });
    
    // Menu toggle for mobile
    document.getElementById('menuToggle').addEventListener('click', function() {
        document.querySelector('.sidebar').classList.toggle('sidebar-expanded');
        document.querySelector('.main-content').classList.toggle('main-content-expanded');
    });
    
    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', function() {
        localStorage.removeItem('isLoggedIn');
        localStorage.removeItem('username');
        window.location.href = 'index.html';
    });
    
    // Initialize modals
    initModals();
    
    // Initialize forms
    initForms();
    
    // Initialize search functionality
    initSearch();
}

// Show specific page
function showPage(pageId) {
    // Update page title
    const pageTitle = document.getElementById('pageTitle');
    const titleMap = {
        'dashboard': 'Dashboard',
        'take-attendance': 'Take Attendance',
        'students': 'Students Management',
        'classes': 'Classes Management',
        'reports': 'Reports'
    };
    pageTitle.textContent = titleMap[pageId] || pageId;
    
    // Hide all pages
    const pages = document.querySelectorAll('.page');
    pages.forEach(page => page.classList.remove('active'));
    
    // Show selected page
    const selectedPage = document.getElementById(pageId + 'Page');
    if (selectedPage) {
        selectedPage.classList.add('active');
    }
    
    // Load data for the page if needed
    switch(pageId) {
        case 'dashboard':
            loadDashboardData();
            break;
        case 'students':
            loadStudents();
            break;
        case 'classes':
            loadClasses();
            break;
        case 'take-attendance':
            loadClassesForAttendance();
            break;
    }
}

// Initialize modals
function initModals() {
    // Get all modal elements
    const modals = document.querySelectorAll('.modal');
    const closeButtons = document.querySelectorAll('.close, .close-modal');
    
    // Close modal when clicking on close button
    closeButtons.forEach(button => {
        button.addEventListener('click', function() {
            const modal = this.closest('.modal');
            modal.style.display = 'none';
        });
    });
    
    // Close modal when clicking outside of modal content
    modals.forEach(modal => {
        modal.addEventListener('click', function(e) {
            if (e.target === modal) {
                modal.style.display = 'none';
            }
        });
    });
    
    // Add event listeners for opening modals
    document.getElementById('addStudentBtn')?.addEventListener('click', function() {
        document.getElementById('addStudentModal').style.display = 'block';
    });
    
    document.getElementById('addClassBtn')?.addEventListener('click', function() {
        document.getElementById('addClassModal').style.display = 'block';
    });
}

// Initialize forms
function initForms() {
    // Add Student Form
    document.getElementById('addStudentForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        addStudent();
    });
    
    // Add Class Form
    document.getElementById('addClassForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        addClass();
    });
    
    // Edit Student Form
    document.getElementById('editStudentForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        updateStudent();
    });
    
    // Edit Class Form
    document.getElementById('editClassForm')?.addEventListener('submit', function(e) {
        e.preventDefault();
        updateClass();
    });
    
    // Delete Student Button
    document.getElementById('deleteStudentBtn')?.addEventListener('click', function() {
        deleteStudent();
    });
    
    // Delete Class Button
    document.getElementById('deleteClassBtn')?.addEventListener('click', function() {
        deleteClass();
    });
    
    // Take Attendance Form
    document.getElementById('attendanceClass')?.addEventListener('change', function() {
        if (this.value) {
            loadStudentsForClass(this.value);
        } else {
            document.getElementById('studentList').innerHTML = '<p>Please select a class to view students</p>';
        }
    });
    
    document.getElementById('saveAttendanceBtn')?.addEventListener('click', function() {
        saveAttendance();
    });
    
    document.getElementById('resetAttendanceBtn')?.addEventListener('click', function() {
        resetAttendance();
    });
    
    // Reports Form
    document.getElementById('reportType')?.addEventListener('change', function() {
        const reportType = this.value;
        document.getElementById('studentReportField').style.display = reportType === 'student_summary' ? 'block' : 'none';
        document.getElementById('classReportField').style.display = reportType === 'class_summary' ? 'block' : 'none';
    });
    
    document.getElementById('generateReportBtn')?.addEventListener('click', function() {
        generateReport();
    });
}

// Initialize search functionality
function initSearch() {
    // Student search
    document.getElementById('searchStudentBtn')?.addEventListener('click', function() {
        loadStudents();
    });
    
    // Class search
    document.getElementById('searchClassBtn')?.addEventListener('click', function() {
        loadClasses();
    });
    
    // Allow Enter key to trigger search
    document.getElementById('studentSearch')?.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            loadStudents();
        }
    });
    
    document.getElementById('classSearch')?.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            loadClasses();
        }
    });
}

// API Functions
async function apiCall(url, options = {}) {
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
        },
        ...options
    };
    
    try {
        const response = await fetch(url, defaultOptions);
        const data = await response.json();
        return data;
    } catch (error) {
        console.error('API Error:', error);
        return {
            success: false,
            message: 'Network error: ' + error.message
        };
    }
}

// Dashboard Functions
async function loadDashboardData() {
    try {
        // Load statistics
        const statsResponse = await apiCall('api/reports.php?action=overall_statistics');
        if (statsResponse.success) {
            const stats = statsResponse.data.overall_statistics;
            document.getElementById('totalStudents').textContent = stats.total_students || 0;
            document.getElementById('totalClasses').textContent = stats.total_classes || 0;
            document.getElementById('todayAttendance').textContent = stats.total_records || 0;
            document.getElementById('overallPercentage').textContent = stats.overall_attendance_percentage + '%' || '0%';
        }
        
        // Load recent activity
        const activityResponse = await apiCall('api/attendance.php?limit=10&offset=0');
        if (activityResponse.success) {
            displayRecentActivity(activityResponse.data.attendance);
        }
        
        // Load chart data
        loadAttendanceChart();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

function displayRecentActivity(activities) {
    const activityContainer = document.getElementById('recentActivity');
    
    if (!activities || activities.length === 0) {
        activityContainer.innerHTML = '<p>No recent attendance records found.</p>';
        return;
    }
    
    let html = '';
    activities.forEach(activity => {
        html += `
            <div class="activity-item">
                <div class="student-info">
                    <div class="student-student">${activity.first_name} ${activity.last_name}</div>
                    <div class="activity-info">${activity.class_name} - ${formatDate(activity.attendance_date)}</div>
                </div>
                <div class="activity-status status-${activity.status}">${activity.status}</div>
            </div>
        `;
    });
    
    activityContainer.innerHTML = html;
}

function formatDate(dateString) {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
    });
}

function loadAttendanceChart() {
    // In a real application, you would use Chart.js or similar library
    // For this demo, we'll create a simple visual representation
    
    const chartContainer = document.getElementById('attendanceChart');
    chartContainer.innerHTML = `
        <div style="display: flex; align-items: flex-end; height: 250px; gap: 10px; padding: 20px;">
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center;">
                <div style="background-color: #28a745; width: 100%; height: 180px; border-radius: 5px 5px 0 0; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">Present</div>
                <div style="width: 100%; text-align: center; padding: 5px; background-color: #f8f9fa; border-radius: 0 0 5px 5px;">85%</div>
            </div>
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center;">
                <div style="background-color: #dc3545; width: 100%; height: 30px; border-radius: 5px 5px 0 0; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">Absent</div>
                <div style="width: 100%; text-align: center; padding: 5px; background-color: #f8f9fa; border-radius: 0 0 5px 5px;">5%</div>
            </div>
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center;">
                <div style="background-color: #ffc107; width: 100%; height: 60px; border-radius: 5px 5px 0 0; display: flex; align-items: center; justify-content: center; color: #212529; font-weight: bold;">Late</div>
                <div style="width: 100%; text-align: center; padding: 5px; background-color: #f8f9fa; border-radius: 0 0 5px 5px;">7%</div>
            </div>
            <div style="flex: 1; display: flex; flex-direction: column; align-items: center;">
                <div style="background-color: #17a2b8; width: 100%; height: 40px; border-radius: 5px 5px 0 0; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold;">Excused</div>
                <div style="width: 100%; text-align: center; padding: 5px; background-color: #f8f9fa; border-radius: 0 0 5px 5px;">3%</div>
            </div>
        </div>
    `;
}

// Student Management Functions
async function loadStudents() {
    const searchQuery = document.getElementById('studentSearch')?.value || '';
    
    try {
        const response = await apiCall(`api/students.php?search=${encodeURIComponent(searchQuery)}`);
        
        if (response.success) {
            displayStudents(response.data.students);
        } else {
            showMessage('studentsTable', response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading students:', error);
        showMessage('studentsTable', 'Error loading students: ' + error.message, 'error');
    }
}

function displayStudents(students) {
    const tableBody = document.getElementById('studentsTableBody');
    
    if (!students || students.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6">No students found</td></tr>';
        return;
    }
    
    let html = '';
    students.forEach(student => {
        html += `
            <tr>
                <td>${student.student_id}</td>
                <td>${student.first_name} ${student.last_name}</td>
                <td>${student.email || '-'}</td>
                <td>${student.phone || '-'}</td>
                <td>
                    <span class="status-badge status-${student.status}">${student.status}</span>
                </td>
                <td class="actions">
                    <button class="action-btn edit" onclick="editStudent(${student.id})">Edit</button>
                    <button class="action-btn delete" onclick="confirmDeleteStudent(${student.id}, '${student.first_name} ${student.last_name}')">Delete</button>
                </td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

async function addStudent() {
    const formData = {
        student_id: document.getElementById('newStudentId').value,
        first_name: document.getElementById('newFirstName').value,
        last_name: document.getElementById('newLastName').value,
        email: document.getElementById('newEmail').value,
        phone: document.getElementById('newPhone').value,
        date_of_birth: document.getElementById('newDob').value,
        status: document.getElementById('newStatus').value
    };
    
    // Basic validation
    if (!formData.student_id || !formData.first_name || !formData.last_name) {
        showMessage('addStudentMessage', 'Please fill in all required fields', 'error');
        return;
    }
    
    try {
        const response = await apiCall('api/students.php', {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        if (response.success) {
            showMessage('addStudentMessage', 'Student added successfully', 'success');
            
            // Reset form
            document.getElementById('addStudentForm').reset();
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('addStudentModal').style.display = 'none';
                loadStudents(); // Refresh students list
            }, 1000);
        } else {
            showMessage('addStudentMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error adding student:', error);
        showMessage('addStudentMessage', 'Error adding student: ' + error.message, 'error');
    }
}

async function editStudent(studentId) {
    try {
        // Get student details
        const response = await apiCall(`api/students.php?search=&limit=1&offset=0`);
        // In a real app, you would get the specific student: `api/students.php?id=${studentId}`
        // For this demo, we'll find the student from the list
        
        // For demo purposes, let's simulate getting the student data
        const studentResponse = await apiCall(`api/students.php`);
        if (studentResponse.success) {
            const students = studentResponse.data.students;
            const student = students.find(s => s.id == studentId);
            
            if (student) {
                // Populate form
                document.getElementById('editStudentId').value = student.id;
                document.getElementById('editStudentIdNum').value = student.student_id;
                document.getElementById('editFirstName').value = student.first_name;
                document.getElementById('editLastName').value = student.last_name;
                document.getElementById('editEmail').value = student.email || '';
                document.getElementById('editPhone').value = student.phone || '';
                document.getElementById('editDob').value = student.date_of_birth || '';
                document.getElementById('editStatus').value = student.status;
                
                // Show modal
                document.getElementById('editStudentModal').style.display = 'block';
            } else {
                showMessage('studentsTable', 'Student not found', 'error');
            }
        }
    } catch (error) {
        console.error('Error loading student:', error);
        showMessage('studentsTable', 'Error loading student: ' + error.message, 'error');
    }
}

async function updateStudent() {
    const formData = {
        id: document.getElementById('editStudentId').value,
        student_id: document.getElementById('editStudentIdNum').value,
        first_name: document.getElementById('editFirstName').value,
        last_name: document.getElementById('editLastName').value,
        email: document.getElementById('editEmail').value,
        phone: document.getElementById('editPhone').value,
        date_of_birth: document.getElementById('editDob').value,
        status: document.getElementById('editStatus').value
    };
    
    // Basic validation
    if (!formData.student_id || !formData.first_name || !formData.last_name) {
        showMessage('editStudentMessage', 'Please fill in all required fields', 'error');
        return;
    }
    
    try {
        const response = await apiCall('api/students.php', {
            method: 'PUT',
            body: JSON.stringify(formData)
        });
        
        if (response.success) {
            showMessage('editStudentMessage', 'Student updated successfully', 'success');
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('editStudentModal').style.display = 'none';
                loadStudents(); // Refresh students list
            }, 1000);
        } else {
            showMessage('editStudentMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error updating student:', error);
        showMessage('editStudentMessage', 'Error updating student: ' + error.message, 'error');
    }
}

async function deleteStudent() {
    const studentId = document.getElementById('editStudentId').value;
    
    if (!confirm('Are you sure you want to delete this student? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await apiCall('api/students.php', {
            method: 'DELETE',
            body: JSON.stringify({ id: studentId })
        });
        
        if (response.success) {
            showMessage('editStudentMessage', 'Student deleted successfully', 'success');
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('editStudentModal').style.display = 'none';
                loadStudents(); // Refresh students list
            }, 1000);
        } else {
            showMessage('editStudentMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error deleting student:', error);
        showMessage('editStudentMessage', 'Error deleting student: ' + error.message, 'error');
    }
}

function confirmDeleteStudent(studentId, studentName) {
    if (confirm(`Are you sure you want to delete student "${studentName}"? This action cannot be undone.`)) {
        // For demo, we'll set the edit modal with this student's data and trigger delete
        editStudent(studentId);
        // In a real app, you might have a separate delete confirmation modal
    }
}

// Class Management Functions
async function loadClasses() {
    const searchQuery = document.getElementById('classSearch')?.value || '';
    
    try {
        const response = await apiCall(`api/classes.php?search=${encodeURIComponent(searchQuery)}`);
        
        if (response.success) {
            displayClasses(response.data.classes);
        } else {
            showMessage('classesTable', response.message, 'error');
        }
    } catch (error) {
        console.error('Error loading classes:', error);
        showMessage('classesTable', 'Error loading classes: ' + error.message, 'error');
    }
}

function displayClasses(classes) {
    const tableBody = document.getElementById('classesTableBody');
    
    if (!classes || classes.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="6">No classes found</td></tr>';
        return;
    }
    
    let html = '';
    classes.forEach(cls => {
        html += `
            <tr>
                <td>${cls.class_code}</td>
                <td>${cls.class_name}</td>
                <td>${cls.schedule || '-'}</td>
                <td>${cls.teacher_name || '-'}</td>
                <td>
                    <span class="status-badge status-${cls.status}">${cls.status}</span>
                </td>
                <td class="actions">
                    <button class="action-btn edit" onclick="editClass(${cls.id})">Edit</button>
                    <button class="action-btn delete" onclick="confirmDeleteClass(${cls.id}, '${cls.class_name}')">Delete</button>
                </td>
            </tr>
        `;
    });
    
    tableBody.innerHTML = html;
}

async function addClass() {
    const formData = {
        class_name: document.getElementById('newClassName').value,
        class_code: document.getElementById('newClassCode').value,
        description: document.getElementById('newClassDescription').value,
        schedule: document.getElementById('newClassSchedule').value,
        teacher_name: document.getElementById('newTeacherName').value,
        status: document.getElementById('newClassStatus').value
    };
    
    // Basic validation
    if (!formData.class_name || !formData.class_code) {
        showMessage('addClassMessage', 'Please fill in all required fields', 'error');
        return;
    }
    
    try {
        const response = await apiCall('api/classes.php', {
            method: 'POST',
            body: JSON.stringify(formData)
        });
        
        if (response.success) {
            showMessage('addClassMessage', 'Class added successfully', 'success');
            
            // Reset form
            document.getElementById('addClassForm').reset();
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('addClassModal').style.display = 'none';
                loadClasses(); // Refresh classes list
            }, 1000);
        } else {
            showMessage('addClassMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error adding class:', error);
        showMessage('addClassMessage', 'Error adding class: ' + error.message, 'error');
    }
}

async function editClass(classId) {
    try {
        // Get class details
        const response = await apiCall(`api/classes.php`);
        if (response.success) {
            const classes = response.data.classes;
            const cls = classes.find(c => c.id == classId);
            
            if (cls) {
                // Populate form
                document.getElementById('editClassId').value = cls.id;
                document.getElementById('editClassName').value = cls.class_name;
                document.getElementById('editClassCode').value = cls.class_code;
                document.getElementById('editClassDescription').value = cls.description || '';
                document.getElementById('editClassSchedule').value = cls.schedule || '';
                document.getElementById('editTeacherName').value = cls.teacher_name || '';
                document.getElementById('editClassStatus').value = cls.status;
                
                // Show modal
                document.getElementById('editClassModal').style.display = 'block';
            } else {
                showMessage('classesTable', 'Class not found', 'error');
            }
        }
    } catch (error) {
        console.error('Error loading class:', error);
        showMessage('classesTable', 'Error loading class: ' + error.message, 'error');
    }
}

async function updateClass() {
    const formData = {
        id: document.getElementById('editClassId').value,
        class_name: document.getElementById('editClassName').value,
        class_code: document.getElementById('editClassCode').value,
        description: document.getElementById('editClassDescription').value,
        schedule: document.getElementById('editClassSchedule').value,
        teacher_name: document.getElementById('editTeacherName').value,
        status: document.getElementById('editClassStatus').value
    };
    
    // Basic validation
    if (!formData.class_name || !formData.class_code) {
        showMessage('editClassMessage', 'Please fill in all required fields', 'error');
        return;
    }
    
    try {
        const response = await apiCall('api/classes.php', {
            method: 'PUT',
            body: JSON.stringify(formData)
        });
        
        if (response.success) {
            showMessage('editClassMessage', 'Class updated successfully', 'success');
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('editClassModal').style.display = 'none';
                loadClasses(); // Refresh classes list
            }, 1000);
        } else {
            showMessage('editClassMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error updating class:', error);
        showMessage('editClassMessage', 'Error updating class: ' + error.message, 'error');
    }
}

async function deleteClass() {
    const classId = document.getElementById('editClassId').value;
    
    if (!confirm('Are you sure you want to delete this class? This action cannot be undone and will delete all associated attendance records.')) {
        return;
    }
    
    try {
        const response = await apiCall('api/classes.php', {
            method: 'DELETE',
            body: JSON.stringify({ id: classId })
        });
        
        if (response.success) {
            showMessage('editClassMessage', 'Class deleted successfully', 'success');
            
            // Close modal after 1 second
            setTimeout(() => {
                document.getElementById('editClassModal').style.display = 'none';
                loadClasses(); // Refresh classes list
            }, 1000);
        } else {
            showMessage('editClassMessage', response.message, 'error');
        }
    } catch (error) {
        console.error('Error deleting class:', error);
        showMessage('editClassMessage', 'Error deleting class: ' + error.message, 'error');
    }
}

function confirmDeleteClass(classId, className) {
    if (confirm(`Are you sure you want to delete class "${className}"? This action cannot be undone and will delete all associated attendance records.`)) {
        editClass(classId);
    }
}

// Attendance Functions
async function loadClassesForAttendance() {
    try {
        const response = await apiCall('api/classes.php?status=active');
        
        if (response.success) {
            const select = document.getElementById('attendanceClass');
            select.innerHTML = '<option value="">-- Select Class --</option>';
            
            response.data.classes.forEach(cls => {
                const option = document.createElement('option');
                option.value = cls.id;
                option.textContent = `${cls.class_name} (${cls.class_code})`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading classes for attendance:', error);
    }
}

async function loadStudentsForClass(classId) {
    try {
        const response = await apiCall(`api/students.php?status=active`);
        
        if (response.success) {
            const students = response.data.students;
            const studentList = document.getElementById('studentList');
            
            if (students.length === 0) {
                studentList.innerHTML = '<p>No active students found</p>';
                return;
            }
            
            let html = '';
            students.forEach(student => {
                // Generate initials for profile picture placeholder
                const initials = student.first_name.charAt(0) + student.last_name.charAt(0);
                
                html += `
                    <div class="student-attendance-item" data-student-id="${student.id}">
                        <div class="student-photo">${initials}</div>
                        <div class="student-info">
                            <div class="student-name">${student.first_name} ${student.last_name}</div>
                            <div class="student-id">${student.student_id}</div>
                        </div>
                        <div class="attendance-status">
                            <button class="attendance-btn present" onclick="setAttendanceStatus(${student.id}, 'present', this)">Present</button>
                            <button class="attendance-btn absent" onclick="setAttendanceStatus(${student.id}, 'absent', this)">Absent</button>
                            <button class="attendance-btn late" onclick="setAttendanceStatus(${student.id}, 'late', this)">Late</button>
                            <button class="attendance-btn excused" onclick="setAttendanceStatus(${student.id}, 'excused', this)">Excused</button>
                        </div>
                    </div>
                `;
            });
            
            studentList.innerHTML = html;
            
            // Initialize currentStudentAttendance object
            currentStudentAttendance = {};
            students.forEach(student => {
                currentStudentAttendance[student.id] = 'present'; // Default to present
            });
        }
    } catch (error) {
        console.error('Error loading students for class:', error);
        document.getElementById('studentList').innerHTML = '<p>Error loading students</p>';
    }
}

function setAttendanceStatus(studentId, status, button) {
    // Remove active class from all buttons for this student
    const studentItem = document.querySelector(`.student-attendance-item[data-student-id="${studentId}"]`);
    if (studentItem) {
        const buttons = studentItem.querySelectorAll('.attendance-btn');
        buttons.forEach(btn => btn.classList.remove('active'));
    }
    
    // Add active class to clicked button
    button.classList.add('active');
    
    // Store the status
    currentStudentAttendance[studentId] = status;
}

async function saveAttendance() {
    const classId = document.getElementById('attendanceClass').value;
    const attendanceDate = document.getElementById('attendanceDate').value;
    
    if (!classId) {
        showMessage('attendanceMessage', 'Please select a class', 'error');
        return;
    }
    
    if (!attendanceDate) {
        showMessage('attendanceMessage', 'Please select a date', 'error');
        return;
    }
    
    if (Object.keys(currentStudentAttendance).length === 0) {
        showMessage('attendanceMessage', 'No student attendance records to save', 'error');
        return;
    }
    
    // Show loading state
    const saveBtn = document.getElementById('saveAttendanceBtn');
    const originalText = saveBtn.textContent;
    saveBtn.textContent = 'Saving...';
    saveBtn.disabled = true;
    
    try {
        // Save each student's attendance
        let successCount = 0;
        let errorCount = 0;
        
        for (const studentId in currentStudentAttendance) {
            const formData = {
                student_id: studentId,
                class_id: classId,
                attendance_date: attendanceDate,
                status: currentStudentAttendance[studentId],
                recorded_by: localStorage.getItem('username') || 'System'
            };
            
            const response = await apiCall('api/attendance.php', {
                method: 'POST',
                body: JSON.stringify(formData)
            });
            
            if (response.success) {
                successCount++;
            } else {
                console.error(`Error saving attendance for student ${studentId}:`, response.message);
                errorCount++;
            }
        }
        
        if (errorCount === 0) {
            showMessage('attendanceMessage', `Successfully recorded attendance for ${successCount} students`, 'success');
        } else {
            showMessage('attendanceMessage', `Recorded attendance for ${successCount} students, failed for ${errorCount} students`, 'error');
        }
    } catch (error) {
        console.error('Error saving attendance:', error);
        showMessage('attendanceMessage', 'Error saving attendance: ' + error.message, 'error');
    } finally {
        // Restore button state
        saveBtn.textContent = originalText;
        saveBtn.disabled = false;
    }
}

function resetAttendance() {
    // Reset all buttons
    const buttons = document.querySelectorAll('.attendance-btn');
    buttons.forEach(btn => btn.classList.remove('active'));
    
    // Reset first button of each student to active (present)
    const studentItems = document.querySelectorAll('.student-attendance-item');
    studentItems.forEach(item => {
        const firstButton = item.querySelector('.attendance-btn');
        if (firstButton) {
            firstButton.classList.add('active');
        }
    });
    
    // Reset currentStudentAttendance object
    const studentIds = Object.keys(currentStudentAttendance);
    studentIds.forEach(id => {
        currentStudentAttendance[id] = 'present';
    });
    
    showMessage('attendanceMessage', 'Attendance reset successfully', 'success');
}

// Reports Functions
async function loadStudentsForReports() {
    try {
        const response = await apiCall('api/students.php?status=active&limit=1000');
        
        if (response.success) {
            const select = document.getElementById('reportStudent');
            select.innerHTML = '<option value="">-- Select Student --</option>';
            
            response.data.students.forEach(student => {
                const option = document.createElement('option');
                option.value = student.id;
                option.textContent = `${student.first_name} ${student.last_name} (${student.student_id})`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading students for reports:', error);
    }
}

async function loadClassesForReports() {
    try {
        const response = await apiCall('api/classes.php?status=active&limit=1000');
        
        if (response.success) {
            const select = document.getElementById('reportClass');
            select.innerHTML = '<option value="">-- Select Class --</option>';
            
            response.data.classes.forEach(cls => {
                const option = document.createElement('option');
                option.value = cls.id;
                option.textContent = `${cls.class_name} (${cls.class_code})`;
                select.appendChild(option);
            });
        }
    } catch (error) {
        console.error('Error loading classes for reports:', error);
    }
}

async function generateReport() {
    const reportType = document.getElementById('reportType').value;
    const studentId = document.getElementById('reportStudent').value;
    const classId = document.getElementById('reportClass').value;
    const dateFrom = document.getElementById('reportDateFrom').value;
    const dateTo = document.getElementById('reportDateTo').value;
    
    if (!reportType) {
        alert('Please select a report type');
        return;
    }
    
    if (reportType === 'student_summary' && !studentId) {
        alert('Please select a student');
        return;
    }
    
    if (reportType === 'class_summary' && !classId) {
        alert('Please select a class');
        return;
    }
    
    // Show loading state
    const generateBtn = document.getElementById('generateReportBtn');
    const originalText = generateBtn.textContent;
    generateBtn.textContent = 'Generating...';
    generateBtn.disabled = true;
    
    try {
        let url = `api/reports.php?action=${reportType}`;
        
        if (reportType === 'student_summary') {
            url += `&student_id=${studentId}`;
        }
        
        if (reportType === 'class_summary') {
            url += `&class_id=${classId}`;
        }
        
        if (dateFrom) {
            url += `&date_from=${dateFrom}`;
        }
        
        if (dateTo) {
            url += `&date_to=${dateTo}`;
        }
        
        const response = await apiCall(url);
        
        if (response.success) {
            displayReport(reportType, response.data);
        } else {
            document.getElementById('reportResults').innerHTML = `<p class="error-message">${response.message}</p>`;
        }
    } catch (error) {
        console.error('Error generating report:', error);
        document.getElementById('reportResults').innerHTML = `<p class="error-message">Error generating report: ${error.message}</p>`;
    } finally {
        // Restore button state
        generateBtn.textContent = originalText;
        generateBtn.disabled = false;
    }
}

function displayReport(reportType, data) {
    const reportContainer = document.getElementById('reportResults');
    
    switch(reportType) {
        case 'student_summary':
            displayStudentSummaryReport(data);
            break;
        case 'class_summary':
            displayClassSummaryReport(data);
            break;
        case 'overall_statistics':
            displayOverallStatisticsReport(data);
            break;
        default:
            reportContainer.innerHTML = '<p>Unknown report type</p>';
    }
}

function displayStudentSummaryReport(data) {
    const summary = data.summary;
    const records = data.detailed_records;
    
    let html = `
        <div class="report-section">
            <h3>Student Attendance Summary</h3>
            <div class="report-grid">
                <div class="report-card">
                    <h5>Student Name</h5>
                    <p>${summary.first_name} ${summary.last_name}</p>
                </div>
                <div class="report-card">
                    <h5>Student ID</h5>
                    <p>${summary.student_id}</p>
                </div>
                <div class="report-card">
                    <h5>Total Classes</h5>
                    <p>${summary.total_classes}</p>
                </div>
                <div class="report-card">
                    <h5>Attendance Rate</h5>
                    <p>${summary.attendance_percentage}%</p>
                </div>
                <div class="report-card">
                    <h5>Present</h5>
                    <p>${summary.present_count}</p>
                </div>
                <div class="report-card">
                    <h5>Absent</h5>
                    <p>${summary.absent_count}</p>
                </div>
                <div class="report-card">
                    <h5>Late</h5>
                    <p>${summary.late_count}</p>
                </div>
                <div class="report-card">
                    <h5>Excused</h5>
                    <p>${summary.excused_count}</p>
                </div>
            </div>
        </div>
    `;
    
    if (records && records.length > 0) {
        html += `
            <div class="report-section">
                <h4>Detailed Attendance Records</h4>
                <div class="data-table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Class</th>
                                <th>Status</th>
                                <th>Notes</th>
                            </tr>
                        </thead>
                        <tbody>
        `;
        
        records.forEach(record => {
            html += `
                <tr>
                    <td>${formatDate(record.attendance_date)}</td>
                    <td>${record.class_name} (${record.class_code})</td>
                    <td>
                        <span class="status-badge status-${record.status}">${record.status}</span>
                    </td>
                    <td>${record.notes || '-'}</td>
                </tr>
            `;
        });
        
        html += `
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    } else {
        html += `
            <div class="report-section">
                <h4>Detailed Attendance Records</h4>
                <p>No attendance records found for the selected period.</p>
            </div>
        `;
    }
    
    document.getElementById('reportResults').innerHTML = html;
}

function displayClassSummaryReport(data) {
    const summary = data.summary;
    const studentRecords = data.student_records;
    
    let html = `
        <div class="report-section">
            <h3>Class Attendance Summary</h3>
            <div class="report-grid">
                <div class="report-card">
                    <h5>Class Name</h5>
                    <p>${summary.class_name}</p>
                </div>
                <div class="report-card">
                    <h5>Class Code</h5>
                    <p>${summary.class_code}</p>
                </div>
                <div class="report-card">
                    <h5>Teacher</h5>
                    <p>${summary.teacher_name || '-'}</p>
                </div>
                <div class="report-card">
                    <h5>Total Records</h5>
                    <p>${summary.total_records}</p>
                </div>
                <div class="report-card">
                    <h5>Attendance Rate</h5>
                    <p>${summary.attendance_percentage}%</p>
                </div>
                <div class="report-card">
                    <h5>Enrolled Students</h5>
                    <p>${summary.total_students}</p>
                </div>
                <div class="report-card">
                    <h5>Present</h5>
                    <p>${summary.present_count}</p>
                </div>
                <div class="report-card">
                    <h5>Absent</h5>
                    <p>${summary.absent_count}</p>
                </div>
                <div class="report-card">
                    <h5>Late</h5>
                    <p>${summary.late_count}</p>
                </div>
                <div class="report-card">
                    <h5>Excused</h5>
                    <p>${summary.excused_count}</p>
                </div>
            </div>
        </div>
    `;
    
    if (studentRecords && studentRecords.length > 0) {
        html += `
            <div class="report-section">
                <h4>Student Attendance Rankings</h4>
                <div class="student-ranking">
        `;
        
        studentRecords.forEach((record, index) => {
            html += `
                <div class="rank-item">
                    <span class="rank-number"> #${index + 1} </span>
                    <span class="student-name">${record.first_name} ${record.last_name} (${record.student_id})</span>
                    <span class="percentage">${record.attendance_percentage}%</span>
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    } else {
        html += `
            <div class="report-section">
                <h4>Student Attendance Rankings</h4>
                <p>No student attendance records found for the selected period.</p>
            </div>
        `;
    }
    
    document.getElementById('reportResults').innerHTML = html;
}

function displayOverallStatisticsReport(data) {
    const overallStats = data.overall_statistics;
    
    let html = `
        <div class="report-section">
            <h3>Overall Attendance Statistics</h3>
            <div class="report-grid">
                <div class="report-card">
                    <h5>Total Records</h5>
                    <p>${overallStats.total_records}</p>
                </div>
                <div class="report-card">
                    <h5>Overall Attendance</h5>
                    <p>${overallStats.overall_attendance_percentage}%</p>
                </div>
                <div class="report-card">
                    <h5>Total Students</h5>
                    <p>${overallStats.total_students}</p>
                </div>
                <div class="report-card">
                    <h5>Total Classes</h5>
                    <p>${overallStats.total_classes}</p>
                </div>
                <div class="report-card">
                    <h5>Present</h5>
                    <p>${overallStats.present_count}</p>
                </div>
                <div class="report-card">
                    <h5>Absent</h5>
                    <p>${overallStats.absent_count}</p>
                </div>
                <div class="report-card">
                    <h5>Late</h5>
                    <p>${overallStats.late_count}</p>
                </div>
                <div class="report-card">
                    <h5>Excused</h5>
                    <p>${overallStats.excused_count}</p>
                </div>
            </div>
        </div>
    `;
    
    // Top Students
    if (data.top_students && data.top_students.length > 0) {
        html += `
            <div class="report-section">
                <h4>Top 5 Students by Attendance</h4>
                <div class="student-ranking">
        `;
        
        data.top_students.forEach((student, index) => {
            html += `
                <div class="rank-item">
                    <span class="rank-number"> #${index + 1} </span>
                    <span class="student-name">${student.first_name} ${student.last_name} (${student.student_id})</span>
                    <span class="percentage">${student.attendance_percentage}% (${student.present_count}/${student.total_classes})</span>
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    }
    
    // Bottom Students
    if (data.bottom_students && data.bottom_students.length > 0) {
        html += `
            <div class="report-section">
                <h4>Bottom 5 Students by Attendance</h4>
                <div class="student-ranking">
        `;
        
        data.bottom_students.forEach((student, index) => {
            html += `
                <div class="rank-item">
                    <span class="rank-number"> #${index + 1} </span>
                    <span class="student-name">${student.first_name} ${student.last_name} (${student.student_id})</span>
                    <span class="percentage">${student.attendance_percentage}% (${student.present_count}/${student.total_classes})</span>
                </div>
            `;
        });
        
        html += `
                </div>
            </div>
        `;
    }
    
    // Class Statistics
    if (data.class_statistics && data.class_statistics.length > 0) {
        html += `
            <div class="report-section">
                <h4>Class-wise Attendance Statistics</h4>
                <div class="data-table-container">
                    <table class="data-table">
                        <thead>
                            <tr>
                                <th>Class Name</th>
                                <th>Code</th>
                                <th>Attendance Rate</th>
                                <th>Enrolled Students</th>
                                <th>Total Records</th>
                            </tr>
                        </thead>
                        <tbody>
        `;
        
        data.class_statistics.forEach(cls => {
            html += `
                <tr>
                    <td>${cls.class_name}</td>
                    <td>${cls.class_code}</td>
                    <td>
                        <span class="status-badge status-${cls.attendance_percentage >= 80 ? 'good' : cls.attendance_percentage >= 60 ? 'warning' : 'bad'}">
                            ${cls.attendance_percentage}%
                        </span>
                    </td>
                    <td>${cls.enrolled_students}</td>
                    <td>${cls.total_records}</td>
                </tr>
            `;
        });
        
        html += `
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }
    
    document.getElementById('reportResults').innerHTML = html;
}

// Utility Functions
function showMessage(containerId, message, type) {
    // If containerId is an element ID
    let messageContainer;
    if (typeof containerId === 'string') {
        messageContainer = document.getElementById(containerId + 'Message') || 
                          document.getElementById(containerId) ||
                          document.querySelector('.message');
    } else {
        messageContainer = containerId;
    }
    
    if (!messageContainer) {
        console.warn('Message container not found:', containerId);
        return;
    }
    
    messageContainer.textContent = message;
    messageContainer.className = 'message ' + type;
    messageContainer.style.display = 'block';
    
    // Auto-hide success messages after 5 seconds
    if (type === 'success') {
        setTimeout(() => {
            messageContainer.style.display = 'none';
        }, 5000);
    }
}

// Add CSS for status badges
const style = document.createElement('style');
style.textContent = `
    .status-badge {
        padding: 5px 10px;
        border-radius: 20px;
        font-size: 0.8rem;
        font-weight: 600;
    }
    
    .status-badge.status-active {
        background-color: #d4edda;
        color: #155724;
    }
    
    .status-badge.status-inactive {
        background-color: #f8d7da;
        color: #721c24;
    }
    
    .status-badge.status-good {
        background-color: #d4edda;
        color: #155724;
    }
    
    .status-badge.status-warning {
        background-color: #fff3cd;
        color: #856404;
    }
    
    .status-badge.status-bad {
        background-color: #f8d7da;
        color: #721c24;
    }
    
    .error-message {
        color: #721c24;
        background-color: #f8d7da;
        padding: 15px;
        border-radius: 5px;
        border: 1px solid #f5c6cb;
    }
    
    .rank-number {
        background-color: #3498db;
        color: white;
        padding: 5px 10px;
        border-radius: 50%;
        margin-right: 10px;
        font-weight: bold;
    }
    
    .data-table-container {
        overflow-x: auto;
    }
`;
document.head.appendChild(style);