const grpc = require('@grpc/grpc-js');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/database');
const { publishEvent } = require('../kafka/producer');

function CreateAppointment(call, callback) {
  const { patient_id, doctor_name, appointment_date, reason } = call.request;

  if (!patient_id || !doctor_name || !appointment_date) {
    callback({
      code: grpc.status.INVALID_ARGUMENT,
      message: 'patient_id, doctor_name, and appointment_date are required'
    });
    return;
  }

  const id = uuidv4();
  const created_at = new Date().toISOString();

  try {
    db.prepare(`
      INSERT INTO appointments (id, patient_id, doctor_name, appointment_date, reason, status, created_at)
      VALUES (?, ?, ?, ?, ?, 'scheduled', ?)
    `).run(id, patient_id, doctor_name, appointment_date, reason || null, created_at);

    const event = {
      appointmentId: id,
      patientId: patient_id,
      doctorName: doctor_name,
      appointmentDate: appointment_date,
      reason: reason || '',
      timestamp: new Date().toISOString()
    };

    publishEvent('appointment.created', event);

    callback(null, {
      id,
      patient_id,
      doctor_name,
      appointment_date,
      reason: reason || '',
      status: 'scheduled',
      created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to create appointment: ${err.message}`
    });
  }
}

function GetAppointment(call, callback) {
  const { id } = call.request;

  try {
    const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!appointment) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Appointment with id ${id} not found`
      });
      return;
    }

    callback(null, {
      id: appointment.id,
      patient_id: appointment.patient_id,
      doctor_name: appointment.doctor_name,
      appointment_date: appointment.appointment_date,
      reason: appointment.reason || '',
      status: appointment.status,
      created_at: appointment.created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to get appointment: ${err.message}`
    });
  }
}

function CancelAppointment(call, callback) {
  const { id } = call.request;

  try {
    const appointment = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    if (!appointment) {
      callback({
        code: grpc.status.NOT_FOUND,
        message: `Appointment with id ${id} not found`
      });
      return;
    }

    db.prepare("UPDATE appointments SET status = 'cancelled' WHERE id = ?").run(id);

    const event = {
      appointmentId: id,
      patientId: appointment.patient_id,
      doctorName: appointment.doctor_name,
      appointmentDate: appointment.appointment_date,
      timestamp: new Date().toISOString()
    };

    publishEvent('appointment.cancelled', event);

    const updated = db.prepare('SELECT * FROM appointments WHERE id = ?').get(id);
    callback(null, {
      id: updated.id,
      patient_id: updated.patient_id,
      doctor_name: updated.doctor_name,
      appointment_date: updated.appointment_date,
      reason: updated.reason || '',
      status: updated.status,
      created_at: updated.created_at
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to cancel appointment: ${err.message}`
    });
  }
}

function ListAppointmentsByPatient(call, callback) {
  const { patient_id } = call.request;

  try {
    const appointments = db.prepare('SELECT * FROM appointments WHERE patient_id = ?').all(patient_id);

    callback(null, {
      appointments: appointments.map(a => ({
        id: a.id,
        patient_id: a.patient_id,
        doctor_name: a.doctor_name,
        appointment_date: a.appointment_date,
        reason: a.reason || '',
        status: a.status,
        created_at: a.created_at
      }))
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to list appointments: ${err.message}`
    });
  }
}

function ListAllAppointments(call, callback) {
  const { status } = call.request;

  try {
    let appointments;
    if (status) {
      appointments = db.prepare('SELECT * FROM appointments WHERE status = ?').all(status);
    } else {
      appointments = db.prepare('SELECT * FROM appointments ORDER BY created_at DESC').all();
    }

    callback(null, {
      appointments: appointments.map(a => ({
        id: a.id,
        patient_id: a.patient_id,
        doctor_name: a.doctor_name,
        appointment_date: a.appointment_date,
        reason: a.reason || '',
        status: a.status,
        created_at: a.created_at
      }))
    });
  } catch (err) {
    callback({
      code: grpc.status.INTERNAL,
      message: `Failed to list appointments: ${err.message}`
    });
  }
}

module.exports = { CreateAppointment, GetAppointment, CancelAppointment, ListAppointmentsByPatient, ListAllAppointments };
