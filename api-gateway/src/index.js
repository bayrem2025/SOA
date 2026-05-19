const express = require('express');
const { graphqlHTTP } = require('express-graphql');
const schema = require('./graphql/schema');
const resolvers = require('./graphql/resolvers');
const patientRoutes = require('./routes/patients');
const appointmentRoutes = require('./routes/appointments');
const appointmentClient = require('./grpc/appointmentClient');
const notificationClient = require('./grpc/notificationClient');

const app = express();
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());

app.use('/api/patients', patientRoutes);

app.get('/api/patients/:id/appointments', (req, res) => {
  appointmentClient.ListAppointmentsByPatient({ patient_id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

app.get('/api/patients/:id/notifications', (req, res) => {
  notificationClient.GetNotificationsByPatient({ patient_id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

app.use('/api/appointments', appointmentRoutes);

app.put('/api/notifications/:id/read', (req, res) => {
  notificationClient.MarkAsRead({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

app.use('/graphql', graphqlHTTP({
  schema,
  rootValue: resolvers,
  graphiql: true
}));

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`API Gateway listening on http://localhost:${PORT}`);
  console.log(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
});
