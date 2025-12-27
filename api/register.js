const { Pool } = require('pg');
const bcrypt = require('bcryptjs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes('sslmode=require') ? { rejectUnauthorized: false } : false
});

module.exports = async (req, res) => {
  // 设置 CORS 头
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ error: '缺少用户名或密码' });
    }

    if (username.length < 3 || password.length < 3) {
      return res.status(400).json({ error: '用户名和密码至少需要3个字符' });
    }

    const client = await pool.connect();
    
    try {
      // 检查用户名是否已存在
      const existingUser = await client.query(
        'SELECT student_id FROM students WHERE username = $1',
        [username]
      );

      if (existingUser.rows.length > 0) {
        return res.status(409).json({ error: '用户名已存在' });
      }

      // 加密密码
      const hashedPassword = await bcrypt.hash(password, 10);

      // 创建学生记录（其他字段为 NULL）
      const result = await client.query(
        'INSERT INTO students (username, password, name, gender, age, class, major) VALUES ($1, $2, NULL, NULL, NULL, NULL, NULL) RETURNING student_id, username',
        [username, hashedPassword]
      );

      res.status(201).json({ 
        success: true, 
        message: '注册成功',
        student: {
          student_id: result.rows[0].student_id,
          username: result.rows[0].username
        }
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('注册错误:', error);
    res.status(500).json({ 
      error: '注册失败', 
      details: error.message 
    });
  }
};

