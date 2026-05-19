const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const handlers = require('./handlers/appointmentHandlers');
const { connectProducer } = require('./kafka/producer');

const PROTO_PATH = path.join(__dirname, '..', '..', 'proto', 'appointment.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const appointmentProto = grpc.loadPackageDefinition(packageDefinition).appointment;

async function startServer() {
  await connectProducer();

  const server = new grpc.Server();

  server.addService(appointmentProto.AppointmentService.service, {
    CreateAppointment: handlers.CreateAppointment,
    GetAppointment: handlers.GetAppointment,
    CancelAppointment: handlers.CancelAppointment,
    ListAppointmentsByPatient: handlers.ListAppointmentsByPatient,
    ListAllAppointments: handlers.ListAllAppointments
  });

  const address = '0.0.0.0:50052';
  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to start Appointment Service:', err);
      process.exit(1);
    }
    console.log(`Appointment Service listening on ${address}`);
  });
}

module.exports = { startServer };
