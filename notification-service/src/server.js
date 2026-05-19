const grpc = require('@grpc/grpc-js');
const protoLoader = require('@grpc/proto-loader');
const path = require('path');
const handlers = require('./handlers/notificationHandlers');
const { initDatabase } = require('./db/database');
const { connectConsumer } = require('./kafka/consumer');

const PROTO_PATH = path.join(__dirname, '..', '..', 'proto', 'notification.proto');

const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
  keepCase: true,
  longs: String,
  enums: String,
  defaults: true,
  oneofs: true
});

const notificationProto = grpc.loadPackageDefinition(packageDefinition).notification;

async function startServer() {
  await initDatabase();
  await connectConsumer();

  const server = new grpc.Server();

  server.addService(notificationProto.NotificationService.service, {
    GetNotificationsByPatient: handlers.GetNotificationsByPatient,
    MarkAsRead: handlers.MarkAsRead
  });

  const address = '0.0.0.0:50053';
  server.bindAsync(address, grpc.ServerCredentials.createInsecure(), (err, port) => {
    if (err) {
      console.error('Failed to start Notification Service:', err);
      process.exit(1);
    }
    console.log(`Notification Service listening on ${address}`);
  });
}

module.exports = { startServer };
