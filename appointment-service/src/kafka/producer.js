const { Kafka } = require('kafkajs');

const kafka = new Kafka({
  clientId: 'appointment-service',
  brokers: ['localhost:9092']
});

const producer = kafka.producer();

async function connectProducer() {
  await producer.connect();
  console.log('Kafka producer connected');
}

async function publishEvent(topic, message) {
  try {
    await producer.send({
      topic,
      messages: [
        {
          key: message.appointmentId,
          value: JSON.stringify(message)
        }
      ]
    });
    console.log(`Event published to ${topic}:`, message);
  } catch (err) {
    console.error(`Failed to publish event to ${topic}:`, err.message);
  }
}

module.exports = { connectProducer, publishEvent };
