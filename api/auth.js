const { getPool, ensureTables } = require('./_db');
const {
  hashPassword,
  verifyPassword,
  getSessionUser,
  setSessionCookie,
  clearSessionCookie,
} = require('./_auth');

module.exports = async function handler(req, res) {
  try {
    await ensureTables();
    const db = getPool();

    if (req.method === 'GET') {
      const user = getSessionUser(req);
      return res.status(200).json({ user: user || null });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: '不支援的請求方法' });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const { action, username, password } = body;

    if (action === 'logout') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    const cleanUser = (username || '').trim();
    if (!cleanUser || !password || password.length < 4) {
      return res.status(400).json({ error: '請輸入帳號與至少 4 碼的密碼' });
    }

    if (action === 'register') {
      const existing = await db.query('SELECT id FROM users WHERE username = $1', [cleanUser]);
      if (existing.rows.length > 0) {
        return res.status(409).json({ error: '這個帳號已經被註冊過了' });
      }
      const passwordHash = hashPassword(password);
      const inserted = await db.query(
        'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id, username',
        [cleanUser, passwordHash]
      );
      const user = inserted.rows[0];
      setSessionCookie(res, user);
      return res.status(201).json({ user });
    }

    if (action === 'login') {
      const found = await db.query(
        'SELECT id, username, password_hash FROM users WHERE username = $1',
        [cleanUser]
      );
      if (found.rows.length === 0) {
        return res.status(401).json({ error: '帳號或密碼不正確' });
      }
      const row = found.rows[0];
      if (!verifyPassword(password, row.password_hash)) {
        return res.status(401).json({ error: '帳號或密碼不正確' });
      }
      const user = { id: row.id, username: row.username };
      setSessionCookie(res, user);
      return res.status(200).json({ user });
    }

    return res.status(400).json({ error: '無效的操作類型' });
  } catch (err) {
    console.error('auth error:', err.message);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
