import pkg from 'pg';
const { Pool } = pkg;
import { nanoid } from 'nanoid';
import collaborationRepositories from '../../collaborations/repositories/collaboration-repositories.js';

const noteColumns = 'id, title, body, tags, created_at AS "createdAt", updated_at AS "updatedAt"';
const joinedNoteColumns = 'notes.id, notes.title, notes.body, notes.tags, notes.created_at AS "createdAt", notes.updated_at AS "updatedAt"';

class NoteRepositories {
  constructor() {
    this.pool = new Pool();
    this.collaborationRepositories = collaborationRepositories;
  }

  async createNote({ title, body, tags, owner }) {
    const id = nanoid(16);
    const createdAt = new Date().toISOString();
    const updatedAt = createdAt;

    const query = {
      text: `INSERT INTO notes(id, title, body, tags, created_at, updated_at, owner) VALUES($1, $2, $3, $4, $5, $6, $7) RETURNING ${noteColumns}`,
      values: [id, title, body, tags, createdAt, updatedAt, owner],
    };

    const result = await this.pool.query(query);

    return result.rows[0];
  }

  async getNotes(owner, title = '') {
    if (title !== '') {
      const query = {
        text: `SELECT ${joinedNoteColumns} FROM notes
          LEFT JOIN collaborations ON collaborations.note_id = notes.id
          WHERE (notes.owner = $1 OR collaborations.user_id = $1) AND notes.title = $2
          GROUP BY notes.id`,
        values: [owner, title],
      };

      const result = await this.pool.query(query);
      return result.rows;
    }

    const query = {
      text: `SELECT ${joinedNoteColumns} FROM notes
        LEFT JOIN collaborations ON collaborations.note_id = notes.id
        WHERE notes.owner = $1 OR collaborations.user_id = $1
        GROUP BY notes.id`,
      values: [owner],
    };

    const result = await this.pool.query(query);
    return result.rows;
  }

  async getNoteById(id) {
    const query = {
      text: `SELECT notes.*, users.username
        FROM notes
        LEFT JOIN users ON users.id = notes.owner
        WHERE notes.id = $1`,
      values: [id],
    };

    const result = await this.pool.query(query);

    return result.rows[0];
  }

  async editNote({ id, title, body, tags }) {
    const updatedAt = new Date().toISOString();

    const query = {
      text: `UPDATE notes SET title = $1, body = $2, tags = $3, updated_at = $4 WHERE id = $5 RETURNING ${noteColumns}`,
      values: [title, body, tags, updatedAt, id],
    };

    const result = await this.pool.query(query);

    return result.rows[0];
  }

  async deleteNote(id) {
    const query = {
      text: 'DELETE FROM notes WHERE id = $1 RETURNING id',
      values: [id],
    };

    const result = await this.pool.query(query);

    return result.rows[0]?.id;
  }

  async verifyNoteOwner(id, owner) {
    const query = {
      text: 'SELECT * FROM notes WHERE id = $1',
      values: [id],
    };

    const result = await this.pool.query(query);

    if (!result.rows.length) {
      return null;
    }

    const note = result.rows[0];

    if (note.owner !== owner) {
      return null;
    }

    return note;
  }

  async verifyNoteAccess(noteId, userId) {
    const ownerResult = await this.verifyNoteOwner(noteId, userId);

    if (ownerResult) {
      return ownerResult;
    }

    const result = await this.collaborationRepositories.verifyCollaborator(noteId, userId);

    return result;
  }
}

export default new NoteRepositories();