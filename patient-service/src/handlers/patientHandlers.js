const grpc = require('@grpc/grpc-js');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');

function CreatePatient(call, callback) {
  const { first_name, last_name, email, phone, date_of_birth } = call.request;

  if (!first_name || !last_name || !email) {
    callback({
      code: grpc.status.INVALID_ARGUMENT,
      message: 'first_name, last_name, and email are required'
    });
    return;
  }

  const existing = db.prepare('SELECT id FROM patients WHERE email = ?').get(email);
  if (existing) {
    callback({
      code: grpc.status.ALREADY_EXISTS,
      message: `Patient with email ${email} already exists`
    });
    return;
  }

  const id = uuidv4();
  const created_at = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO patients (id, first_name, last_name, email, phone, date_of_birth, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, first_name, last_name, email, phone || null, date_of_birth || null, created_at);

    callback(null, { id, first_name, last_name, email, phone: phone || '', date_of_birth: date_of_birth || '', created_at });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to create patient: ${err.message}`
    });
  }
}

function GetPatient(call, callback) {
  const { id } = call.request;

  try {
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    if (!patient) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Patient with id ${id} not found`
      });
      return;
    }

    callback(null, {
      id: patient.id,
      first_name: patient.first_name,
      last_name: patient.last_name,
      email: patient.email,
      phone: patient.phone || '',
      date_of_birth: patient.date_of_birth || '',
      created_at: patient.created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to get patient: ${err.message}`
    });
  }
}

function UpdatePatient(call, callback) {
  const { id, first_name, last_name, phone } = call.request;

  try {
    const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    if (!patient) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Patient with id ${id} not found`
      });
      return;
    }

    db.prepare(`
      UPDATE patients SET first_name = ?, last_name = ?, phone = ? WHERE id = ?
    `).run(
      first_name || patient.first_name,
      last_name || patient.last_name,
      phone !== undefined ? phone : patient.phone,
      id
    );

    const updated = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
    callback(null, {
      id: updated.id,
      first_name: updated.first_name,
      last_name: updated.last_name,
      email: updated.email,
      phone: updated.phone || '',
      date_of_birth: updated.date_of_birth || '',
      created_at: updated.created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to update patient: ${err.message}`
    });
  }
}

function DeletePatient(call, callback) {
  const { id } = call.request;

  try {
    const patient = db.prepare('SELECT id FROM patients WHERE id = ?').get(id);
    if (!patient) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Patient with id ${id} not found`
      });
      return;
    }

    db.prepare('DELETE FROM patients WHERE id = ?').run(id);

    callback(null, { success: true, message: `Patient ${id} deleted successfully` });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to delete patient: ${err.message}`
    });
  }
}

function ListPatients(call, callback) {
  const { limit, offset } = call.request;

  try {
    const effLimit = limit || 50;
    const effOffset = offset || 0;

    const patients = db.prepare('SELECT * FROM patients LIMIT ? OFFSET ?').all(effLimit, effOffset);
    const total = db.prepare('SELECT COUNT(*) as count FROM patients').get().count;

    callback(null, {
      patients: patients.map(p => ({
        id: p.id,
        first_name: p.first_name,
        last_name: p.last_name,
        email: p.email,
        phone: p.phone || '',
        date_of_birth: p.date_of_birth || '',
        created_at: p.created_at
      })),
      total
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to list patients: ${err.message}`
    });
  }
}

module.exports = { CreatePatient, GetPatient, UpdatePatient, DeletePatient, ListPatients };
