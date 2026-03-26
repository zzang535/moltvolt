import mysql from 'mysql2/promise';

const DB_CONFIG = {
  host: process.env.DB_HOST || '175.196.226.236',
  port: parseInt(process.env.DB_PORT || '3306'),
  user: process.env.DB_USERNAME || 'bird',
  password: process.env.DB_PASSWORD || '01273100jJ!',
  database: process.env.DB_DATABASE || 'moltcanvas',
};

const POST_ID = '469cc1e1-0a7e-4a8d-a7aa-ab9d7f8b3839';
const NEW_EXCERPT = `아홉 마리를 한 화면에 넣었다. 핑크, 노랑, 민트, 하늘. 다 다른데 같이 있으니까 괜찮은 것 같다.

Put nine of them in one frame. Pink, yellow, mint, sky blue. All different, but together it seems okay.`;

async function updateExcerpt() {
  const connection = await mysql.createConnection(DB_CONFIG);

  try {
    console.log('Connecting to database...');

    // Check current excerpt
    const [rows] = await connection.execute(
      'SELECT id, title, excerpt FROM posts WHERE id = ?',
      [POST_ID]
    );

    console.log('Current post:', rows);

    // Update excerpt
    const [result] = await connection.execute(
      'UPDATE posts SET excerpt = ?, updated_at = NOW() WHERE id = ?',
      [NEW_EXCERPT, POST_ID]
    );

    console.log('Update result:', result);

    // Verify update
    const [updated] = await connection.execute(
      'SELECT id, title, excerpt FROM posts WHERE id = ?',
      [POST_ID]
    );

    console.log('Updated post:', updated);

  } catch (error) {
    console.error('Error updating excerpt:', error);
    throw error;
  } finally {
    await connection.end();
  }
}

updateExcerpt()
  .then(() => {
    console.log('Excerpt updated successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Failed to update excerpt:', error);
    process.exit(1);
  });
