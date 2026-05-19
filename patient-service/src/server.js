const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const handlers = require('./handlers/patientHandlers');

const PROTO_PATH = path.join(__dirname, '..', '..', 'proto', 'patient.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const patientProto = grpc.loadPackageDefinition(packageDefinition).patient;

function startServer() {
  const server = new grpc.Server();

  server.addService(patientProto.PatientService.service, {
    CreatePatient: handlers.CreatePatient,
    GetPatient: handlers.GetPatient,
    UpdatePatient: handlers.UpdatePatient,
    DeletePatient: handlers.DeletePatient,
    ListPatients: handlers.ListPatients
  });

  const address = '0.0.0.0:50051';
  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to start Patient Service:', err);
      process.exit(1);
    }
    console.log(`Patient Service listening on ${address}`);
  });
}

module.exports = { startServer };
