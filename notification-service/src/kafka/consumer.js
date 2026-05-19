const { Kafka } = require('kafkajs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db/database');

const kafka = new Kafka({
  clientId: 'notification-service',
  brokers: ['localhost:9092']
});

const consumer = kafka.consumer({ groupId: 'notification-group' });

async function connectConsumer() {
  await consumer.connect();
  console.log('Kafka consumer connected');

  await consumer.subscribe({ topic: 'appointment.created', fromBeginning: true });
  await consumer.subscribe({ topic: 'appointment.cancelled', fromBeginning: true });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      const data = JSON.parse(message.value.toString());
      console.log(`Received event on ${topic}:`, data);

      const db = getDb();
      const id = uuidv4();
      const created_at = new Date().toISOString();

      let type, messageText;

      if (topic === 'appointment.created') {
        type = 'appointment_created';
        messageText = `Votre rendez-vous avec Dr. ${data.doctorName} est confirmé pour le ${data.appointmentDate}.`;
      } else if (topic === 'appointment.cancelled') {
        type = 'appointment_cancelled';
        messageText = `Votre rendez-vous avec Dr. ${data.doctorName} prévu le ${data.appointmentDate} a été annulé.`;
      }

      try {
        await db.notifications.insert({
          id,
          patient_id: data.patientId,
          type,
          message: messageText,
          appointment_id: data.appointmentId,
          read: false,
          created_at
        });
        console.log(`Notification ${id} created from ${topic} event`);
      } catch (err) {
        console.error('Failed to create notification:', err.message);
      }
    }
  });
}

module.exports = { connectConsumer };
