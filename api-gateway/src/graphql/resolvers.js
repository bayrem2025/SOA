const patientClient = require('../grpc/patientClient');
const appointmentClient = require('../grpc/appointmentClient');
const notificationClient = require('../grpc/notificationClient');

function snakeToCamel(obj) {
  if (!obj) return null;
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
    result[camelKey] = value;
  }
  return result;
}

function grpcCall(client, method, args) {
  return new Promise((resolve, reject) => {
    client[method](args, (err, response) => {
      if (err) {
        reject(new Error(err.details || err.message));
        return;
      }
      resolve(response);
    });
  });
}

const resolvers = {
  patient: async ({ id }) => {
    const patient = await grpcCall(patientClient, 'GetPatient', { id });
    return snakeToCamel(patient);
  },

  patients: async ({ limit, offset }) => {
    const response = await grpcCall(patientClient, 'ListPatients', { limit: limit || 50, offset: offset || 0 });
    return response.patients.map(p => snakeToCamel(p));
  },

  appointment: async ({ id }) => {
    const apt = await grpcCall(appointmentClient, 'GetAppointment', { id });
    return snakeToCamel(apt);
  },

  appointments: async ({ status }) => {
    const response = await grpcCall(appointmentClient, 'ListAllAppointments', { status: status || '' });
    return response.appointments.map(a => snakeToCamel(a));
  },

  patientAppointments: async ({ patientId }) => {
    const response = await grpcCall(appointmentClient, 'ListAppointmentsByPatient', { patient_id: patientId });
    return response.appointments.map(a => snakeToCamel(a));
  },

  patientNotifications: async ({ patientId }) => {
    const response = await grpcCall(notificationClient, 'GetNotificationsByPatient', { patient_id: patientId });
    return response.notifications.map(n => snakeToCamel(n));
  },

  createPatient: async ({ firstName, lastName, email, phone, dateOfBirth }) => {
    const patient = await grpcCall(patientClient, 'CreatePatient', {
      first_name: firstName,
      last_name: lastName,
      email,
      phone: phone || '',
      date_of_birth: dateOfBirth || ''
    });
    return snakeToCamel(patient);
  },

  updatePatient: async ({ id, firstName, lastName, phone }) => {
    const patient = await grpcCall(patientClient, 'UpdatePatient', {
      id,
      first_name: firstName,
      last_name: lastName,
      phone: phone !== undefined ? phone : ''
    });
    return snakeToCamel(patient);
  },

  deletePatient: async ({ id }) => {
    const response = await grpcCall(patientClient, 'DeletePatient', { id });
    return response.success;
  },

  createAppointment: async ({ patientId, doctorName, appointmentDate, reason }) => {
    const apt = await grpcCall(appointmentClient, 'CreateAppointment', {
      patient_id: patientId,
      doctor_name: doctorName,
      appointment_date: appointmentDate,
      reason: reason || ''
    });
    return snakeToCamel(apt);
  },

  cancelAppointment: async ({ id }) => {
    const apt = await grpcCall(appointmentClient, 'CancelAppointment', { id });
    return snakeToCamel(apt);
  },

  markNotificationAsRead: async ({ id }) => {
    const notification = await grpcCall(notificationClient, 'MarkAsRead', { id });
    return snakeToCamel(notification);
  },

  Patient: {
    appointments: async (parent) => {
      const response = await grpcCall(appointmentClient, 'ListAppointmentsByPatient', { patient_id: parent.id });
      return response.appointments.map(a => snakeToCamel(a));
    },
    notifications: async (parent) => {
      const response = await grpcCall(notificationClient, 'GetNotificationsByPatient', { patient_id: parent.id });
      return response.notifications.map(n => snakeToCamel(n));
    }
  }
};

module.exports = resolvers;
