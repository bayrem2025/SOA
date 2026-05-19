const { buildSchema } = require('graphql');

const schema = buildSchema(`
  type Patient {
    id: ID!
    firstName: String!
    lastName: String!
    email: String!
    phone: String
    dateOfBirth: String
    createdAt: String
    appointments: [Appointment]
    notifications: [Notification]
  }

  type Appointment {
    id: ID!
    patientId: String!
    doctorName: String!
    appointmentDate: String!
    reason: String
    status: String!
    createdAt: String
  }

  type Notification {
    id: ID!
    patientId: String!
    type: String!
    message: String!
    appointmentId: String!
    read: Boolean!
    createdAt: String
  }

  type Query {
    patient(id: ID!): Patient
    patients(limit: Int, offset: Int): [Patient]
    appointment(id: ID!): Appointment
    appointments(status: String): [Appointment]
    patientAppointments(patientId: ID!): [Appointment]
    patientNotifications(patientId: ID!): [Notification]
  }

  type Mutation {
    createPatient(
      firstName: String!
      lastName: String!
      email: String!
      phone: String
      dateOfBirth: String
    ): Patient

    updatePatient(
      id: ID!
      firstName: String
      lastName: String
      phone: String
    ): Patient

    deletePatient(id: ID!): Boolean

    createAppointment(
      patientId: ID!
      doctorName: String!
      appointmentDate: String!
      reason: String
    ): Appointment

    cancelAppointment(id: ID!): Appointment

    markNotificationAsRead(id: ID!): Notification
  }
`);

module.exports = schema;
