import NoteRepositories from '../repositories/note-repositories.js';
import { InvariantError, NotFoundError, AuthorizationError } from '../../../exceptions/index.js';
import response from '../../../utils/response.js';

const verifyNoteOwner = async (id, owner) => {
  const note = await NoteRepositories.getNoteById(id);

  if (!note) {
    return { error: new NotFoundError('Catatan tidak ditemukan') };
  }

  const isOwner = await NoteRepositories.verifyNoteOwner(id, owner);

  if (!isOwner) {
    return { error: new AuthorizationError('Anda tidak berhak mengakses resource ini') };
  }

  return { note };
};

const verifyNoteAccess = async (id, owner) => {
  const note = await NoteRepositories.getNoteById(id);

  if (!note) {
    return { error: new NotFoundError('Catatan tidak ditemukan') };
  }

  const hasAccess = await NoteRepositories.verifyNoteAccess(id, owner);

  if (!hasAccess) {
    return { error: new AuthorizationError('Anda tidak berhak mengakses resource ini') };
  }

  return { note };
};

export const createNote = async (req, res, next) => {
  const { title, body, tags } = req.validated;
  const { id: owner } = req.user;

  const note = await NoteRepositories.createNote({
    title,
    body,
    tags,
    owner
  });

  if (!note) {
    return next(new InvariantError('Catatan gagal ditambahkan'));
  }

  return response(res, 201, 'Catatan berhasil ditambahkan', { noteId: note.id });
};

export const getNotes = async (req, res) => {
  const { id: owner } = req.user;
  const { title = '' } = req.validated || req.query;
  const notes = await NoteRepositories.getNotes(owner, title);
  return response(res, 200, 'Catatan sukses ditampilkan', { notes });
};

export const getNoteById = async (req, res, next) => {
  const { id } = req.params;
  const { id: owner } = req.user;

  const { note, error } = await verifyNoteAccess(id, owner);

  if (error) {
    return next(error);
  }

  return response(res, 200, 'Catatan sukses ditampilkan', { note });
};

export const editNoteById = async (req, res, next) => {
  const { id } = req.params;
  const {
    title,
    body,
    tags
  } = req.validated;

  const { id: owner } = req.user;

  const { error } = await verifyNoteAccess(id, owner);

  if (error) {
    return next(error);
  }

  const note = await NoteRepositories.editNote({
    id,
    title,
    body,
    tags
  });

  if (!note) {
    return next(new NotFoundError('Catatan tidak ditemukan'));
  }

  return response(res, 200, 'Catatan berhasil diperbarui', note);
};

export const deleteNoteById = async (req, res, next) => {
  const { id } = req.params;
  const { id: owner } = req.user;

  const { error } = await verifyNoteOwner(id, owner);

  if (error) {
    return next(error);
  }

  const deletedNote = await NoteRepositories.deleteNote(id);

  return response(res, 200, 'Catatan berhasil dihapus', deletedNote);
};