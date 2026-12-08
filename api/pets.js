const { getPool, ensureTables } = require('./_db');
const { getSessionUser } = require('./_auth');

module.exports = async function handler(req, res) {
  try {
    const user = getSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: '請先登入會員' });
    }

    await ensureTables();
    const db = getPool();

    if (req.method === 'GET') {
      const result = await db.query(
        'SELECT id, name, species, size, notes, created_at FROM pets WHERE user_id = $1 ORDER BY id DESC',
        [user.id]
      );
      return res.status(200).json({ pets: result.rows });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const name = (body.name || '').trim();
      const species = (body.species || '').trim();
      const size = (body.size || '').trim();
      const notes = (body.notes || '').trim();

      if (!name || !species || !size) {
        return res.status(400).json({ error: '請填寫毛孩名字、種類與體型' });
      }

      const inserted = await db.query(
        'INSERT INTO pets (user_id, name, species, size, notes) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, species, size, notes, created_at',
        [user.id, name, species, size, notes]
      );
      return res.status(201).json({ pet: inserted.rows[0] });
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query.id);
      if (!id) {
        return res.status(400).json({ error: '缺少毛孩編號' });
      }
      const deleted = await db.query(
        'DELETE FROM pets WHERE id = $1 AND user_id = $2 RETURNING id',
        [id, user.id]
      );
      if (deleted.rows.length === 0) {
        return res.status(404).json({ error: '找不到這筆毛孩資料' });
      }
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: '不支援的請求方法' });
  } catch (err) {
    console.error('pets error:', err.message);
    return res.status(500).json({ error: '伺服器發生錯誤，請稍後再試' });
  }
};
