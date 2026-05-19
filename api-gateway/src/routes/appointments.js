const express = require('express');
const router = express.Router();
const appointmentClient = require('../grpc/appointmentClient');

router.post('/', (req, res) => {
  appointmentClient.CreateAppointment(req.body, (err, response) => {
    if (err) {
      return res.status(err.code === 3 ? 400 : 500).json({ error: err.details || err.message });
    }
    res.status(201).json(response);
  });
});

router.get('/', (req, res) => {
  const { status } = req.query;
  appointmentClient.ListAllAppointments({ status: status || '' }, (err, response) => {
    if (err) {
      return res.status(500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.get('/:id', (req, res) => {
  appointmentClient.GetAppointment({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

router.put('/:id/cancel', (req, res) => {
  appointmentClient.CancelAppointment({ id: req.params.id }, (err, response) => {
    if (err) {
      return res.status(err.code === 5 ? 404 : 500).json({ error: err.details || err.message });
    }
    res.json(response);
  });
});

module.exports = router;
