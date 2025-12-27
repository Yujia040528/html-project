const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : false
});

// 解析 cookie 并验证管理员身份
function getSession(req) {
  const cookies = req.headers.cookie || '';
  const sessionCookie = cookies.split(';').find(c => c.trim().startsWith('session='));
  
  if (!sessionCookie) {
    return null;
  }

  try {
    const cookieValue = decodeURIComponent(sessionCookie.split('=')[1]);
    const session = JSON.parse(cookieValue);
    return session;
  } catch (error) {
    return null;
  }
}

async function verifyAdmin(req) {
  const session = getSession(req);
  if (!session || session.role !== 'admin') {
    return null;
  }
  return session;
}

module.exports = async (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // 验证管理员身份
  const admin = await verifyAdmin(req);
  if (!admin) {
    return res.status(401).json({ error: '未授权：需要管理员权限' });
  }

  const client = await pool.connect();

  try {
    // GET: 获取所有学生列表
    if (req.method === 'GET') {
      const result = await client.query(
        'SELECT student_id, name, gender, age, class, major, username FROM students ORDER BY student_id'
      );
      
      res.status(200).json({
        success: true,
        students: result.rows
      });
      return;
    }

    // POST: 创建新学生
    if (req.method === 'POST') {
      const { name, gender, age, class: className, major, username, password } = req.body;

      if (!username || !password) {
        return res.status(400).json({ error: '用户名和密码是必填项' });
      }

      // 检查用户名是否已存在
      const existingUser = await client.query(
        'SELECT student_id FROM students WHERE username = $1',
        [username]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({ error: '用户名已存在' });
      }

      const bcrypt = require('bcryptjs');
      const hashedPassword = await bcrypt.hash(password, 10);

      const result = await client.query(
        'INSERT INTO students (name, gender, age, class, major, username, password) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING student_id, name, gender, age, class, major, username',
        [name || null, gender || null, age || null, className || null, major || null, username, hashedPassword]
      );

      res.status(201).json({
        success: true,
        message: '学生创建成功',
        student: result.rows[0]
      });
      return;
    }

    // PUT: 更新学生信息
    if (req.method === 'PUT') {
      const { student_id, name, gender, age, class: className, major, username, password } = req.body;

      if (!student_id) {
        return res.status(400).json({ error: '缺少 student_id' });
      }

      // 如果提供了新用户名，检查是否与其他学生冲突
      if (username) {
        const existingUser = await client.query(
          'SELECT student_id FROM students WHERE username = $1 AND student_id != $2',
          [username, student_id]
        );

        if (existingUser.rows.length > 0) {
          return res.status(409).json({ error: '用户名已被其他学生使用' });
        }
      }

      // 构建更新语句
      const updates = [];
      const values = [];
      let paramIndex = 1;

      if (name !== undefined) {
        updates.push(`name = $${paramIndex++}`);
        values.push(name);
      }
      if (gender !== undefined) {
        updates.push(`gender = $${paramIndex++}`);
        values.push(gender);
      }
      if (age !== undefined) {
        updates.push(`age = $${paramIndex++}`);
        values.push(age);
      }
      if (className !== undefined) {
        updates.push(`class = $${paramIndex++}`);
        values.push(className);
      }
      if (major !== undefined) {
        updates.push(`major = $${paramIndex++}`);
        values.push(major);
      }
      if (username !== undefined) {
        updates.push(`username = $${paramIndex++}`);
        values.push(username);
      }
      if (password !== undefined) {
        const bcrypt = require('bcryptjs');
        const hashedPassword = await bcrypt.hash(password, 10);
        updates.push(`password = $${paramIndex++}`);
        values.push(hashedPassword);
      }

      if (updates.length === 0) {
        return res.status(400).json({ error: '没有提供要更新的字段' });
      }

      values.push(student_id);
      const query = `UPDATE students SET ${updates.join(', ')} WHERE student_id = $${paramIndex} RETURNING student_id, name, gender, age, class, major, username`;

      const result = await client.query(query, values);

      if (result.rows.length === 0) {
        return res.status(404).json({ error: '学生不存在' });
      }

      res.status(200).json({
        success: true,
        message: '学生信息更新成功',
        student: result.rows[0]
      });
      return;
    }

    // DELETE: 删除学生
    if (req.method === 'DELETE') {
      const { student_id } = req.query;

      if (!student_id) {
        return res.status(400).json({ error: '缺少 student_id' });
      }

      const result = await client.query(
        'DELETE FROM students WHERE student_id = $1 RETURNING student_id',
        [student_id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ error: '学生不存在' });
      }

      res.status(200).json({
        success: true,
        message: '学生删除成功'
      });
      return;
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (error) {
    console.error('管理员操作错误:', error);
    res.status(500).json({
      error: '操作失败',
      details: error.message
    });
  } finally {
    client.release();
  }
};

