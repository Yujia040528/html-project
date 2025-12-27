const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : false
});

// 解析 cookie 并验证学生身份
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

async function verifyStudent(req) {
  const session = getSession(req);
  if (!session || session.role !== 'student') {
    return null;
  }
  return session;
}

module.exports = async (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 验证学生身份
  const student = await verifyStudent(req);
  if (!student) {
    return res.status(401).json({ error: '未授权：需要学生权限' });
  }

  const client = await pool.connect();

  try {
    // 获取当前登录学生的信息
    const result = await client.query(
      'SELECT student_id, name, gender, age, class, major, username FROM students WHERE student_id = $1',
      [student.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: '学生信息不存在' });
    }

    res.status(200).json({
      success: true,
      student: result.rows[0]
    });
  } catch (error) {
    console.error('获取学生信息错误:', error);
    res.status(500).json({
      error: '获取信息失败',
      details: error.message
    });
  } finally {
    client.release();
  }
};

