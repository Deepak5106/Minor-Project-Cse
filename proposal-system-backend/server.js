import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import pg from 'pg';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';

dotenv.config();

const fastify = Fastify({ logger: true });
const { Pool } = pg;

// Enforce required production environment variables
if (!process.env.DATABASE_URL) {
  console.error('FATAL: DATABASE_URL is missing in environment variables.');
  process.exit(1);
}
if (!process.env.JWT_SECRET) {
  console.error('FATAL: JWT_SECRET is missing in environment variables.');
  process.exit(1);
}

// PostgreSQL Connection Pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

// Configure CORS for local development + production frontend domain
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:3000'
].filter(Boolean);

fastify.register(cors, {
  origin: (origin, cb) => {
    // Allow requests with no origin (e.g., mobile apps, Postman, server-to-server)
    if (!origin || allowedOrigins.includes(origin)) {
      cb(null, true);
      return;
    }
    cb(new Error("Not allowed by CORS policy"), false);
  },
  credentials: true
});

fastify.register(jwt, { secret: process.env.JWT_SECRET });

// Middleware: Authenticate JWT Token
fastify.decorate("authenticate", async function (request, reply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    reply.status(401).send({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
});

// Health Check
fastify.get('/api/health', async (request, reply) => {
  try {
    const result = await pool.query('SELECT NOW()');
    return { status: 'ok', dbTimestamp: result.rows[0].now };
  } catch (err) {
    reply.status(500).send({ status: 'error', message: err.message });
  }
});

// --- AUTHENTICATION ROUTES ---

fastify.post('/api/auth/register', async (request, reply) => {
  const { email, password, full_name, role, student_id } = request.body;
  if (!email || !password || !full_name) return reply.status(400).send({ error: 'Missing required fields' });

  const assignedRole = role || 'student';

  if (assignedRole === 'level_1' && email !== 'arun@pec.edu.in') {
    return reply.status(403).send({ error: 'Unauthorized: Only arun@pec.edu.in can register as Department Head.' });
  }
  if (assignedRole === 'level_2' || assignedRole === 'level_3') {
    return reply.status(403).send({ error: 'Faculty accounts must be created by the Department Head.' });
  }

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) return reply.status(400).send({ error: 'User already exists' });

    const password_hash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role, student_id)
       VALUES ($1, $2, $3, $4, $5) RETURNING id, email, full_name, role, student_id`,
      [email, password_hash, full_name, assignedRole, student_id || null]
    );

    const newUser = result.rows[0];
    const token = fastify.jwt.sign({ id: newUser.id, email: newUser.email, role: newUser.role });

    return reply.status(201).send({ message: 'User registered successfully', token, user: newUser });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.post('/api/auth/login', async (request, reply) => {
  const { email, password } = request.body;
  if (!email || !password) return reply.status(400).send({ error: 'Email and password required' });

  try {
    const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (result.rows.length === 0) return reply.status(401).send({ error: 'Invalid email or password' });

    const user = result.rows[0];
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) return reply.status(401).send({ error: 'Invalid email or password' });

    const token = fastify.jwt.sign({ id: user.id, email: user.email, role: user.role });
    return reply.send({
      message: 'Login successful',
      token,
      user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, student_id: user.student_id }
    });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.post('/api/admin/faculty', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  if (request.user.role !== 'level_1') return reply.status(403).send({ error: 'Only Level 1 can create faculty.' });

  const { email, password, full_name, role } = request.body;
  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) return reply.status(400).send({ error: 'User already exists' });

    const password_hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES ($1, $2, $3, $4)`,
      [email, password_hash, full_name, role]
    );
    return reply.status(201).send({ message: 'Faculty account created successfully' });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.get('/api/faculty', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  try {
    const result = await pool.query(`SELECT id, full_name, email, role FROM users WHERE role IN ('level_2', 'level_3')`);
    return reply.send({ faculty: result.rows });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

// --- PROPOSAL MANAGEMENT ROUTES ---

fastify.post('/api/proposals', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const { title, domain, abstract, methodology, expected_outcomes, references_text, type, group_members } = request.body;
  if (request.user.role !== 'student') return reply.status(403).send({ error: 'Only students can submit proposals' });

  try {
    const result = await pool.query(
      `INSERT INTO proposals (title, domain, abstract, methodology, expected_outcomes, references_text, type, primary_student_id, status, current_stage)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'submitted', 'Pending Level 1 Allocation') RETURNING *`,
      [title, domain, abstract, methodology, expected_outcomes, references_text, type || 'individual', request.user.id]
    );
    const newProposal = result.rows[0];

    if (type === 'group' && Array.isArray(group_members) && group_members.length > 0) {
      for (const member of group_members) {
        await pool.query(
          `INSERT INTO proposal_members (proposal_id, student_name, student_id, email) VALUES ($1, $2, $3, $4)`,
          [newProposal.id, member.name, member.studentId, member.email]
        );
      }
    }
    return reply.status(201).send({ message: 'Proposal submitted successfully', proposal: newProposal });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.get('/api/proposals', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const { id: userId, role } = request.user;
  try {
    let query = '';
    let params = [];
    if (role === 'student') {
      query = `SELECT p.*, u.full_name as student_name FROM proposals p JOIN users u ON p.primary_student_id = u.id WHERE p.primary_student_id = $1 ORDER BY p.created_at DESC`;
      params = [userId];
    } else if (role === 'level_1') {
      query = `SELECT p.*, u.full_name as student_name FROM proposals p JOIN users u ON p.primary_student_id = u.id ORDER BY p.created_at DESC`;
    } else if (role === 'level_2' || role === 'level_3') {
      query = `SELECT DISTINCT p.*, u.full_name as student_name FROM proposals p JOIN users u ON p.primary_student_id = u.id JOIN assignments a ON p.id = a.proposal_id WHERE a.assigned_to = $1 ORDER BY p.created_at DESC`;
      params = [userId];
    }
    const result = await pool.query(query, params);
    return reply.send({ proposals: result.rows });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.post('/api/proposals/:id/assign', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const proposalId = request.params.id;
  const { assigned_to_email } = request.body;

  if (request.user.role === 'student' || request.user.role === 'level_3') {
    return reply.status(403).send({ error: 'Forbidden privileges' });
  }

  try {
    const userRes = await pool.query('SELECT id, full_name, role FROM users WHERE email = $1', [assigned_to_email]);
    if (userRes.rows.length === 0) return reply.status(404).send({ error: 'Assignee not found' });
    
    const assignee = userRes.rows[0];
    const target_role = assignee.role;

    await pool.query(
      `INSERT INTO assignments (proposal_id, assigned_by, assigned_to, assigned_level) VALUES ($1, $2, $3, $4)`,
      [proposalId, request.user.id, assignee.id, target_role]
    );

    const stageName = target_role === 'level_2' ? `Assigned to Level 2 (${assignee.full_name})` : `Under Level 3 Review (${assignee.full_name})`;
    await pool.query(`UPDATE proposals SET status = 'under_review', current_stage = $1 WHERE id = $2`, [stageName, proposalId]);

    return reply.send({ message: `Proposal successfully assigned as ${target_role.replace('_', ' ').toUpperCase()} task.` });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.post('/api/proposals/:id/comments', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const { comment, visibility } = request.body;
  if (request.user.role === 'student') return reply.status(403).send({ error: 'Unauthorized' });

  try {
    await pool.query(
      `INSERT INTO comments (proposal_id, author_id, author_role, comment, visibility) VALUES ($1, $2, $3, $4, $5)`,
      [request.params.id, request.user.id, request.user.role, comment, visibility || 'l3_and_above']
    );
    return reply.status(201).send({ message: 'Comment saved' });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.get('/api/proposals/:id/comments', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const userRole = request.user.role;
  if (userRole === 'student') return reply.status(403).send({ error: 'Denied' });

  try {
    let vis = [];
    if (userRole === 'level_1') vis = ['l1_only', 'l2_and_above', 'l3_and_above'];
    if (userRole === 'level_2') vis = ['l2_and_above', 'l3_and_above'];
    if (userRole === 'level_3') vis = ['l3_and_above'];

    const result = await pool.query(
      `SELECT c.*, u.full_name as author_name FROM comments c JOIN users u ON c.author_id = u.id WHERE c.proposal_id = $1 AND c.visibility = ANY($2::comment_visibility[]) ORDER BY c.created_at ASC`,
      [request.params.id, vis]
    );
    return reply.send({ comments: result.rows });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

fastify.patch('/api/proposals/:id/status', { preHandler: [fastify.authenticate] }, async (request, reply) => {
  const { status, remarks } = request.body;
  if (request.user.role !== 'level_1') return reply.status(403).send({ error: 'Only Level 1 can approve/reject' });

  try {
    const stageText = status === 'approved' ? 'Approved by Department Head' : 'Rejected by Department Head';
    await pool.query(`UPDATE proposals SET status = $1, current_stage = $2 WHERE id = $3`, [status, stageText, request.params.id]);

    if (remarks) {
      await pool.query(
        `INSERT INTO comments (proposal_id, author_id, author_role, comment, visibility) VALUES ($1, $2, 'level_1', $3, 'l3_and_above')`,
        [request.params.id, request.user.id, `[FINAL DECISION]: ${remarks}`]
      );
    }
    return reply.send({ message: `Proposal updated to ${status}` });
  } catch (err) {
    return reply.status(500).send({ error: err.message });
  }
});

const start = async () => {
  try {
    await fastify.listen({ port: Number(process.env.PORT || 5000), host: '0.0.0.0' });
    console.log(`🚀 Fastify backend running on port ${process.env.PORT || 5000}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};
start();