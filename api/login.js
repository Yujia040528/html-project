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
    const { role, username, password } = req.body;

    if (!role || !username || !password) {
      return res.status(400).json({ error: '缺少必要参数' });
    }

    if (role !== 'admin' && role !== 'student') {
      return res.status(400).json({ error: '无效的身份类型' });
    }

    const client = await pool.connect();
    
    try {
      let user;
      
      if (role === 'admin') {
        const result = await client.query(
          'SELECT id, username, password FROM admins WHERE username = $1',
          [username]
        );
        user = result.rows[0];
      } else {
        const result = await client.query(
          'SELECT student_id, username, password FROM students WHERE username = $1',
          [username]
        );
        user = result.rows[0];
      }

      if (!user) {
        return res.status(401).json({ error: '用户名或密码错误' });
      }

      // 验证密码
      const isValidPassword = await bcrypt.compare(password, user.password);
      
      if (!isValidPassword) {
        return res.status(401).json({ error: '用户名或密码错误' });
      }

      // 设置 HTTP-only cookie
      const cookieValue = JSON.stringify({ 
        role, 
        username,
        id: role === 'admin' ? user.id : user.student_id
      });
      
      const isProduction = process.env.VERCEL_ENV === 'production';
      const cookieOptions = [
        `session=${encodeURIComponent(cookieValue)}`,
        'HttpOnly',
        'SameSite=Strict',
        'Path=/',
        ...(isProduction ? ['Secure'] : [])
      ].join('; ');

      res.setHeader('Set-Cookie', cookieOptions);

      res.status(200).json({ 
        success: true, 
        message: '登录成功',
        role,
        username
      });
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({ 
      error: '登录失败', 
      details: error.message 
    });
  }
};

