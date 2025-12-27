// 全局状态
let currentView = 'loginView';
let currentUser = null;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
    // 初始化数据库
    initDatabase();
    
    // 绑定表单事件
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('registerForm').addEventListener('submit', handleRegister);
    document.getElementById('studentForm').addEventListener('submit', handleStudentSubmit);
    
    // 检查是否已登录
    checkAuth();
});

// 初始化数据库
async function initDatabase() {
    try {
        await fetch('/api/init-db', {
            method: 'GET',
            credentials: 'include'
        });
    } catch (error) {
        console.error('数据库初始化失败:', error);
    }
}

// 显示视图
function showView(viewName) {
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });
    document.getElementById(viewName).classList.add('active');
    currentView = viewName;
    
    // 清除错误消息
    document.querySelectorAll('.error-message').forEach(el => {
        el.classList.remove('show');
        el.textContent = '';
    });
    
    // 根据视图加载数据
    if (viewName === 'adminView') {
        loadStudents();
    } else if (viewName === 'studentView') {
        loadStudentInfo();
    }
}

// 检查认证状态
async function checkAuth() {
    // 尝试获取当前用户信息
    // 这里可以通过调用一个验证接口来检查，但为了简化，我们直接显示登录页
    // 实际应用中，可以调用 /api/auth/check 来验证 cookie
    showView('loginView');
}

// 处理登录
async function handleLogin(e) {
    e.preventDefault();
    const errorEl = document.getElementById('loginError');
    errorEl.classList.remove('show');
    
    const formData = {
        role: document.getElementById('loginRole').value,
        username: document.getElementById('loginUsername').value,
        password: document.getElementById('loginPassword').value
    };
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            currentUser = data;
            if (data.role === 'admin') {
                showView('adminView');
            } else {
                showView('studentView');
            }
        } else {
            errorEl.textContent = data.error || '登录失败';
            errorEl.classList.add('show');
        }
    } catch (error) {
        errorEl.textContent = '网络错误，请重试';
        errorEl.classList.add('show');
    }
}

// 处理注册
async function handleRegister(e) {
    e.preventDefault();
    const errorEl = document.getElementById('registerError');
    errorEl.classList.remove('show');
    
    const formData = {
        username: document.getElementById('registerUsername').value,
        password: document.getElementById('registerPassword').value
    };
    
    try {
        const response = await fetch('/api/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            alert('注册成功！请登录');
            showView('loginView');
        } else {
            errorEl.textContent = data.error || '注册失败';
            errorEl.classList.add('show');
        }
    } catch (error) {
        errorEl.textContent = '网络错误，请重试';
        errorEl.classList.add('show');
    }
}

// 退出登录
async function logout() {
    // 清除 cookie（通过设置过期时间）
    document.cookie = 'session=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    currentUser = null;
    showView('loginView');
}

// 加载学生列表（管理员）
async function loadStudents() {
    const listEl = document.getElementById('studentsList');
    listEl.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const response = await fetch('/api/admin/students', {
            method: 'GET',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            displayStudents(data.students);
        } else {
            if (response.status === 401) {
                alert('未授权，请重新登录');
                logout();
            } else {
                listEl.innerHTML = `<div class="error-message show">${data.error || '加载失败'}</div>`;
            }
        }
    } catch (error) {
        listEl.innerHTML = '<div class="error-message show">网络错误，请重试</div>';
    }
}

// 显示学生列表
function displayStudents(students) {
    const listEl = document.getElementById('studentsList');
    
    if (students.length === 0) {
        listEl.innerHTML = '<div class="empty-state">暂无学生数据</div>';
        return;
    }
    
    let html = '<table class="students-table"><thead><tr>';
    html += '<th>学号</th><th>姓名</th><th>性别</th><th>年龄</th><th>班级</th><th>专业</th><th>用户名</th><th>操作</th>';
    html += '</tr></thead><tbody>';
    
    students.forEach(student => {
        // 检查信息是否完整
        const isIncomplete = !student.name || !student.gender || !student.age || !student.class || !student.major;
        const rowClass = isIncomplete ? 'incomplete-row' : '';
        
        html += `<tr class="${rowClass}">`;
        html += `<td>${student.student_id || ''}</td>`;
        html += `<td>${student.name || '<span class="empty">未填写</span>'}</td>`;
        html += `<td>${student.gender || '<span class="empty">未填写</span>'}</td>`;
        html += `<td>${student.age || '<span class="empty">未填写</span>'}</td>`;
        html += `<td>${student.class || '<span class="empty">未填写</span>'}</td>`;
        html += `<td>${student.major || '<span class="empty">未填写</span>'}</td>`;
        html += `<td>${student.username || ''}</td>`;
        html += `<td class="actions">
            <button class="btn btn-edit" onclick="editStudent(${student.student_id})">${isIncomplete ? '补充信息' : '编辑'}</button>
            <button class="btn btn-danger" onclick="deleteStudent(${student.student_id})">删除</button>
        </td>`;
        html += '</tr>';
    });
    
    html += '</tbody></table>';
    listEl.innerHTML = html;
}

// 显示添加学生表单
function showAddStudentForm() {
    document.getElementById('formTitle').textContent = '添加学生';
    document.getElementById('studentForm').reset();
    document.getElementById('editStudentId').value = '';
    document.getElementById('studentPassword').required = true;
    document.getElementById('studentFormContainer').style.display = 'block';
    document.getElementById('studentFormError').classList.remove('show');
}

// 隐藏学生表单
function hideStudentForm() {
    document.getElementById('studentFormContainer').style.display = 'none';
    document.getElementById('studentForm').reset();
    document.getElementById('studentFormError').classList.remove('show');
}

// 编辑学生
async function editStudent(studentId) {
    try {
        const response = await fetch('/api/admin/students', {
            method: 'GET',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            const student = data.students.find(s => s.student_id === studentId);
            if (student) {
                document.getElementById('formTitle').textContent = '编辑学生';
                document.getElementById('editStudentId').value = student.student_id;
                document.getElementById('studentName').value = student.name || '';
                document.getElementById('studentGender').value = student.gender || '';
                document.getElementById('studentAge').value = student.age || '';
                document.getElementById('studentClass').value = student.class || '';
                document.getElementById('studentMajor').value = student.major || '';
                document.getElementById('studentUsername').value = student.username || '';
                document.getElementById('studentPassword').value = '';
                document.getElementById('studentPassword').required = false;
                document.getElementById('studentFormContainer').style.display = 'block';
                document.getElementById('studentFormError').classList.remove('show');
            }
        }
    } catch (error) {
        alert('加载学生信息失败');
    }
}

// 删除学生
async function deleteStudent(studentId) {
    if (!confirm('确定要删除这名学生吗？')) {
        return;
    }
    
    try {
        const response = await fetch(`/api/admin/students?student_id=${studentId}`, {
            method: 'DELETE',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            loadStudents();
        } else {
            alert(data.error || '删除失败');
        }
    } catch (error) {
        alert('网络错误，请重试');
    }
}

// 处理学生表单提交
async function handleStudentSubmit(e) {
    e.preventDefault();
    const errorEl = document.getElementById('studentFormError');
    errorEl.classList.remove('show');
    
    const studentId = document.getElementById('editStudentId').value;
    const formData = {
        name: document.getElementById('studentName').value || null,
        gender: document.getElementById('studentGender').value || null,
        age: document.getElementById('studentAge').value ? parseInt(document.getElementById('studentAge').value) : null,
        class: document.getElementById('studentClass').value || null,
        major: document.getElementById('studentMajor').value || null,
        username: document.getElementById('studentUsername').value,
        password: document.getElementById('studentPassword').value || undefined
    };
    
    try {
        let response;
        if (studentId) {
            // 更新
            formData.student_id = parseInt(studentId);
            response = await fetch('/api/admin/students', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(formData)
            });
        } else {
            // 创建
            if (!formData.password) {
                errorEl.textContent = '创建学生时必须设置密码';
                errorEl.classList.add('show');
                return;
            }
            response = await fetch('/api/admin/students', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                credentials: 'include',
                body: JSON.stringify(formData)
            });
        }
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            hideStudentForm();
            loadStudents();
        } else {
            errorEl.textContent = data.error || '操作失败';
            errorEl.classList.add('show');
        }
    } catch (error) {
        errorEl.textContent = '网络错误，请重试';
        errorEl.classList.add('show');
    }
}

// 加载学生信息（学生本人）
async function loadStudentInfo() {
    const infoEl = document.getElementById('studentInfo');
    infoEl.innerHTML = '<div class="loading">加载中...</div>';
    
    try {
        const response = await fetch('/api/student/info', {
            method: 'GET',
            credentials: 'include'
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            displayStudentInfo(data.student);
        } else {
            if (response.status === 401) {
                alert('未授权，请重新登录');
                logout();
            } else {
                infoEl.innerHTML = `<div class="error-message show">${data.error || '加载失败'}</div>`;
            }
        }
    } catch (error) {
        infoEl.innerHTML = '<div class="error-message show">网络错误，请重试</div>';
    }
}

// 显示学生信息
function displayStudentInfo(student) {
    const infoEl = document.getElementById('studentInfo');
    
    let html = '<div class="info-item">';
    html += '<div class="info-label">学号：</div>';
    html += `<div class="info-value">${student.student_id || ''}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">姓名：</div>';
    html += `<div class="info-value ${!student.name ? 'empty' : ''}">${student.name || '未填写'}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">性别：</div>';
    html += `<div class="info-value ${!student.gender ? 'empty' : ''}">${student.gender || '未填写'}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">年龄：</div>';
    html += `<div class="info-value ${!student.age ? 'empty' : ''}">${student.age || '未填写'}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">班级：</div>';
    html += `<div class="info-value ${!student.class ? 'empty' : ''}">${student.class || '未填写'}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">专业：</div>';
    html += `<div class="info-value ${!student.major ? 'empty' : ''}">${student.major || '未填写'}</div>`;
    html += '</div>';
    
    html += '<div class="info-item">';
    html += '<div class="info-label">用户名：</div>';
    html += `<div class="info-value">${student.username || ''}</div>`;
    html += '</div>';
    
    infoEl.innerHTML = html;
}

